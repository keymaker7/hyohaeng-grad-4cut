// 효행초등학교 졸업네컷 — 고화질 캔버스 합성 엔진
// 순서: 웹폰트 대기 → 프레임 배경 → 4컷 사진(cover 크롭 + 구도 조절 + 둥근 모서리 + 필터) → 헤더/푸터 → 스티커
// iOS Safari 대응:
//  - ctx.filter 미지원 기기는 같은 CSS 필터식을 색상 행렬로 바꿔 픽셀 단위로 직접 보정한다.
//  - ctx.roundRect 대신 자체 경로, toBlob 실패 시 dataURL → Blob 변환으로 대체한다.
import { getStickerById } from '../stickers/graduationStickers';
import {
  drawFrameBackground,
  drawFrameHeaderAndFooter,
  getFrameThemeById,
  getPhotoFilterById,
  getThemeWebFontNames,
  roundRectPath,
} from '../frames/frameThemes';
import { HYOHAENG_SCHOOL_INFO } from '../data/hyohaengContent';
import {
  LAYOUT_GEOMETRIES,
  type CapturedPhoto,
  type ComposeOptions,
  type FrameTheme,
  type PhotoSlotRect,
} from '../types/photobooth';

// ───────────────────────── 이미지 로딩 (캐시) ─────────────────────────
// 스티커(작은 SVG, 종류가 고정)와 사진(수 MB, 계속 바뀜)은 성격이 달라 캐시를 따로 둔다.
// - 스티커: 세션 내내 유지
// - 사진: 최근 사용 8장만 유지(LRU). 새 촬영을 시작할 때는 clearPhotoImageCache() 로 전부 비운다.
const PHOTO_CACHE_LIMIT = 8;
const stickerImageCache = new Map<string, Promise<HTMLImageElement>>();
const photoImageCache = new Map<string, Promise<HTMLImageElement>>();

function decodeImage(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    // data: URL 이 아닌 경우(혹시 모를 원격 이미지)에도 캔버스가 오염되지 않도록
    if (!src.startsWith('data:') && !src.startsWith('blob:')) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 불러오지 못했어요.'));
    img.src = src;
  });
}

/** 스티커 SVG 이미지 (세션 동안 유지) */
export function loadStickerImage(src: string): Promise<HTMLImageElement> {
  let job = stickerImageCache.get(src);
  if (!job) {
    job = decodeImage(src);
    stickerImageCache.set(src, job);
    job.catch(() => stickerImageCache.delete(src));
  }
  return job;
}

/** 촬영·업로드 사진 이미지 (최근 사용 8장만 유지) */
export function loadPhotoImage(src: string): Promise<HTMLImageElement> {
  const cached = photoImageCache.get(src);
  if (cached) {
    // 방금 쓴 항목을 맨 뒤로 옮겨 "가장 오래 안 쓴 것"부터 지워지게 한다
    photoImageCache.delete(src);
    photoImageCache.set(src, cached);
    return cached;
  }
  const job = decodeImage(src);
  photoImageCache.set(src, job);
  job.catch(() => photoImageCache.delete(src));
  while (photoImageCache.size > PHOTO_CACHE_LIMIT) {
    const oldest = photoImageCache.keys().next().value;
    if (oldest === undefined) break;
    photoImageCache.delete(oldest);
  }
  return job;
}

/**
 * 사진 이미지 캐시를 모두 비운다.
 * "새로운 포즈로 한 장 더 찍기"처럼 이전 사진이 더 이상 필요 없을 때 호출하면 휴대폰 메모리가 바로 가벼워진다.
 */
export function clearPhotoImageCache(): void {
  photoImageCache.clear();
}

// ───────────────────────── 웹폰트 대기 ─────────────────────────
const FONT_WAIT_MS = 1900;
const TIMED_OUT = Symbol('timeout');
const settledFontKeys = new Set<string>();
/** 한 번이라도 폰트 대기가 시간 초과되면(학교 와이파이가 느림) 이후에는 기다리지 않고 바로 그린다 */
let fontLoadTimedOut = false;

function raceTimeout<T>(promise: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT | undefined> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(TIMED_OUT), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      () => {
        clearTimeout(timer);
        resolve(undefined);
      }
    );
  });
}

/**
 * 프레임 글꼴이 실제로 로드될 때까지 기다린다 (최대 1.9초, 실패해도 시스템 폰트로 계속 진행).
 * 구글 한글 웹폰트는 글자 묶음(unicode-range)별로 나뉘어 있어, 실제로 쓸 문장을 넘겨 줘야 필요한 조각이 받아진다.
 * - 시간 초과가 한 번 나면 세션 내내 더 기다리지 않는다. (요청은 계속 보내 두므로 늦게 도착한 폰트는 다음 그리기부터 반영)
 */
export async function ensureFonts(options: ComposeOptions): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const { meta } = options;
  const text = [
    HYOHAENG_SCHOOL_INFO.schoolName,
    HYOHAENG_SCHOOL_INFO.schoolNameEn,
    HYOHAENG_SCHOOL_INFO.graduationDate,
    HYOHAENG_SCHOOL_INFO.motto,
    HYOHAENG_SCHOOL_INFO.defaultEdition,
    '2027 중학교 행운 부적 컷 사진을 넣어 주세요 0123456789 /',
    meta.editionLabel,
    meta.className,
    meta.participantNames,
    meta.capsuleMessage,
    meta.fortuneStamp ?? '',
  ].join(' ');

  // 본문(타임캡슐 문구)이 고운바탕을 쓰는 경우가 있어 함께 요청
  const names = Array.from(new Set([...getThemeWebFontNames(options.themeId), 'Gowun Batang']));
  const key = `${names.join('|')}::${text}`;
  if (settledFontKeys.has(key)) return;

  const jobs: Promise<unknown>[] = [];
  for (const name of names) {
    for (const weight of name === 'Jua' ? ['400'] : ['400', '700', '800']) {
      jobs.push(document.fonts.load(`${weight} 40px "${name}"`, text));
    }
  }
  const all = Promise.all(jobs).then(() => document.fonts.ready);

  if (fontLoadTimedOut) {
    // 이미 느린 네트워크로 판정됨: 요청만 걸어 두고 즉시 진행
    all.then(
      () => settledFontKeys.add(key),
      () => settledFontKeys.add(key)
    );
    return;
  }

  const result = await raceTimeout(all, FONT_WAIT_MS);
  if (result === TIMED_OUT) {
    fontLoadTimedOut = true;
    all.then(
      () => settledFontKeys.add(key),
      () => undefined
    );
  } else {
    // 성공이든 즉시 실패(오프라인)든 같은 문장으로 다시 기다릴 필요는 없다
    settledFontKeys.add(key);
  }
}

// ───────────────────────── 사진 필터 ─────────────────────────
let canvasFilterSupport: boolean | null = null;

/**
 * ctx.filter 가 "실제로" 동작하는지 1픽셀로 확인한다.
 * (일부 사파리는 속성은 받지만 아무 효과가 없어서 속성 존재 여부만으로는 판단할 수 없다)
 */
function supportsCanvasFilter(): boolean {
  if (canvasFilterSupport !== null) return canvasFilterSupport;
  try {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    const ctx = c.getContext('2d');
    if (!ctx || !('filter' in ctx)) {
      canvasFilterSupport = false;
      return false;
    }
    ctx.filter = 'grayscale(1)';
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    // 회색이 되었으면(빨강·초록·파랑 값이 거의 같으면) 필터가 진짜로 적용된 것
    canvasFilterSupport = Math.abs(r - g) < 8 && Math.abs(g - b) < 8;
  } catch {
    canvasFilterSupport = false;
  }
  return canvasFilterSupport;
}

/** 3×4 색상 행렬 [R행 4개, G행 4개, B행 4개] (마지막 열은 0~255 기준 오프셋) */
type ColorMatrix = number[];
const IDENTITY: ColorMatrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

/** next 를 base 뒤에 적용하는 합성 행렬 */
function multiplyMatrix(next: ColorMatrix, base: ColorMatrix): ColorMatrix {
  const out = new Array<number>(12);
  for (let row = 0; row < 3; row++) {
    const a0 = next[row * 4];
    const a1 = next[row * 4 + 1];
    const a2 = next[row * 4 + 2];
    for (let col = 0; col < 4; col++) {
      out[row * 4 + col] =
        a0 * base[col] + a1 * base[4 + col] + a2 * base[8 + col] + (col === 3 ? next[row * 4 + 3] : 0);
    }
  }
  return out;
}

function saturateMatrix(s: number): ColorMatrix {
  return [
    0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0,
    0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0,
    0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0,
  ];
}

/** CSS 필터 문자열을 표준 명세의 색상 행렬로 변환 (brightness/contrast/saturate/grayscale/sepia/hue-rotate) */
function cssFilterToMatrix(cssFilter: string): ColorMatrix | null {
  if (!cssFilter || cssFilter === 'none') return null;
  let matrix = IDENTITY;
  const pattern = /([a-z-]+)\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  let found = false;

  while ((match = pattern.exec(cssFilter))) {
    const name = match[1];
    const raw = match[2].trim();
    let value = parseFloat(raw);
    if (Number.isNaN(value)) continue;
    if (raw.endsWith('%')) value /= 100;
    let m: ColorMatrix | null = null;

    switch (name) {
      case 'brightness':
        m = [value, 0, 0, 0, 0, value, 0, 0, 0, 0, value, 0];
        break;
      case 'contrast': {
        const offset = (0.5 - 0.5 * value) * 255;
        m = [value, 0, 0, offset, 0, value, 0, offset, 0, 0, value, offset];
        break;
      }
      case 'saturate':
        m = saturateMatrix(value);
        break;
      case 'grayscale':
        m = saturateMatrix(1 - Math.min(1, Math.max(0, value)));
        break;
      case 'sepia': {
        const k = 1 - Math.min(1, Math.max(0, value));
        m = [
          0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k, 0,
          0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k, 0,
          0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k, 0,
        ];
        break;
      }
      case 'hue-rotate': {
        let rad = (value * Math.PI) / 180;
        if (raw.endsWith('rad')) rad = value;
        else if (raw.endsWith('turn')) rad = value * Math.PI * 2;
        const c = Math.cos(rad);
        const s = Math.sin(rad);
        m = [
          0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0,
          0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0,
          0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0,
        ];
        break;
      }
      default:
        break;
    }
    if (m) {
      matrix = multiplyMatrix(m, matrix);
      found = true;
    }
  }
  return found ? matrix : null;
}

/** 픽셀 직접 보정 (ctx.filter 미지원 기기용). Uint8ClampedArray 가 0~255 범위를 자동으로 잘라 준다 */
function applyMatrixToCanvas(ctx: CanvasRenderingContext2D, w: number, h: number, m: ColorMatrix): void {
  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11] = m;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    d[i] = m0 * r + m1 * g + m2 * b + m3;
    d[i + 1] = m4 * r + m5 * g + m6 * b + m7;
    d[i + 2] = m8 * r + m9 * g + m10 * b + m11;
  }
  ctx.putImageData(imageData, 0, 0);
}

// ───────────────────────── 슬롯(사진 한 컷) 드로잉 ─────────────────────────

/** 컷 안에서의 구도 조절 값 (CapturedPhoto 의 panX / panY / zoom) */
export type PhotoFraming = Pick<CapturedPhoto, 'panX' | 'panY' | 'zoom'>;

/**
 * object-fit: cover 크롭 + 구도 조절(zoom 1~2, pan -1~1) 을 반영한 원본 크롭 영역 계산
 * - zoom: 기본 cover 영역을 1/zoom 로 좁혀 확대
 * - pan : 남는 여백 안에서 -1(왼쪽/위 끝) ~ 0(가운데) ~ +1(오른쪽/아래 끝) 으로 이동
 */
export function coverCrop(srcW: number, srcH: number, dstW: number, dstH: number, framing?: PhotoFraming | null) {
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  let baseSw = srcW;
  let baseSh = srcH;
  if (srcRatio > dstRatio) baseSw = srcH * dstRatio;
  else baseSh = srcW / dstRatio;

  const num = (v: number | undefined, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const z = Math.min(2, Math.max(1, num(framing?.zoom, 1)));
  const px = Math.min(1, Math.max(-1, num(framing?.panX, 0)));
  const py = Math.min(1, Math.max(-1, num(framing?.panY, 0)));
  const sw = baseSw / z;
  const sh = baseSh / z;
  const sx = ((srcW - sw) / 2) * (1 + px);
  const sy = ((srcH - sh) / 2) * (1 + py);
  return { sx, sy, sw, sh };
}

/** 슬롯 뒤에 깔리는 그림자 + 흰 인화지 매트 */
function drawSlotMat(ctx: CanvasRenderingContext2D, slot: PhotoSlotRect, theme: FrameTheme): void {
  const pad = 7;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.32)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = theme.slotBorderColor;
  roundRectPath(ctx, slot.x - pad, slot.y - pad, slot.width + pad * 2, slot.height + pad * 2, slot.borderRadius + pad);
  ctx.fill();
  ctx.restore();
}

/**
 * 사진 한 컷을 슬롯에 그린다 (cover 크롭 + 구도 조절 + 둥근 모서리 + 필터).
 * scale 은 "슬롯 좌표 1 단위가 실제 몇 픽셀인지" — 픽셀 보정 fallback 의 임시 캔버스 해상도에 쓰인다.
 */
export function drawPhotoInSlot(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  slot: PhotoSlotRect,
  cssFilter: string,
  scale: number,
  framing?: PhotoFraming | null
): void {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) return;
  const { sx, sy, sw, sh } = coverCrop(srcW, srcH, slot.width, slot.height, framing);
  const hasFilter = !!cssFilter && cssFilter !== 'none';

  ctx.save();
  roundRectPath(ctx, slot.x, slot.y, slot.width, slot.height, slot.borderRadius);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (!hasFilter) {
    ctx.drawImage(img, sx, sy, sw, sh, slot.x, slot.y, slot.width, slot.height);
  } else if (supportsCanvasFilter()) {
    ctx.filter = cssFilter;
    ctx.drawImage(img, sx, sy, sw, sh, slot.x, slot.y, slot.width, slot.height);
    ctx.filter = 'none';
  } else {
    // 사파리 fallback: 슬롯 크기의 임시 캔버스에 그린 뒤 픽셀을 직접 보정
    const matrix = cssFilterToMatrix(cssFilter);
    const pw = Math.max(1, Math.round(slot.width * scale));
    const ph = Math.max(1, Math.round(slot.height * scale));
    const temp = document.createElement('canvas');
    temp.width = pw;
    temp.height = ph;
    const tctx = temp.getContext('2d', { willReadFrequently: true });
    if (tctx && matrix) {
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(img, sx, sy, sw, sh, 0, 0, pw, ph);
      try {
        applyMatrixToCanvas(tctx, pw, ph, matrix);
      } catch {
        /* 픽셀 접근 실패 시 원본 그대로 사용 */
      }
      ctx.drawImage(temp, 0, 0, pw, ph, slot.x, slot.y, slot.width, slot.height);
    } else {
      ctx.drawImage(img, sx, sy, sw, sh, slot.x, slot.y, slot.width, slot.height);
    }
    // iOS 캔버스 메모리 즉시 반환
    temp.width = 0;
    temp.height = 0;
  }

  // 인화 사진 느낌의 아주 옅은 가장자리 음영
  const vignette = ctx.createRadialGradient(
    slot.x + slot.width / 2,
    slot.y + slot.height / 2,
    Math.min(slot.width, slot.height) * 0.45,
    slot.x + slot.width / 2,
    slot.y + slot.height / 2,
    Math.max(slot.width, slot.height) * 0.78
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = vignette;
  ctx.fillRect(slot.x, slot.y, slot.width, slot.height);
  ctx.restore();
}

/** 사진이 아직 없는 컷의 자리 표시 */
function drawPlaceholder(ctx: CanvasRenderingContext2D, slot: PhotoSlotRect, theme: FrameTheme): void {
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;
  ctx.save();
  roundRectPath(ctx, slot.x, slot.y, slot.width, slot.height, slot.borderRadius);
  ctx.clip();

  // 부드러운 크림색 바탕 + 테마 포인트 색 번짐
  const bg = ctx.createLinearGradient(slot.x, slot.y, slot.x + slot.width, slot.y + slot.height);
  bg.addColorStop(0, '#FBF7EE');
  bg.addColorStop(1, '#EFE9DC');
  ctx.fillStyle = bg;
  ctx.fillRect(slot.x, slot.y, slot.width, slot.height);
  const tint = ctx.createRadialGradient(cx, cy, 0, cx, cy, slot.width * 0.7);
  tint.addColorStop(0, 'rgba(255,255,255,0.9)');
  tint.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = tint;
  ctx.fillRect(slot.x, slot.y, slot.width, slot.height);

  // 사선 무늬
  ctx.strokeStyle = theme.previewAccent;
  ctx.globalAlpha = 0.07;
  ctx.lineWidth = 14;
  ctx.beginPath();
  for (let d = -slot.height; d < slot.width; d += 54) {
    ctx.moveTo(slot.x + d, slot.y + slot.height);
    ctx.lineTo(slot.x + d + slot.height, slot.y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 점선 안내 테두리
  const inset = 26;
  ctx.strokeStyle = 'rgba(27,37,80,0.3)';
  ctx.lineWidth = 4;
  ctx.setLineDash([20, 16]);
  roundRectPath(ctx, slot.x + inset, slot.y + inset, slot.width - inset * 2, slot.height - inset * 2, Math.max(8, slot.borderRadius - 6));
  ctx.stroke();
  ctx.setLineDash([]);

  // 카메라 아이콘
  const s = Math.min(slot.width, slot.height) * 0.2;
  const iy = cy - s * 0.42;
  ctx.fillStyle = 'rgba(27,37,80,0.6)';
  roundRectPath(ctx, cx - s, iy - s * 0.58, s * 2, s * 1.3, s * 0.24);
  ctx.fill();
  roundRectPath(ctx, cx - s * 0.42, iy - s * 0.82, s * 0.84, s * 0.36, s * 0.1);
  ctx.fill();
  ctx.fillStyle = '#FBF7EE';
  ctx.beginPath();
  ctx.arc(cx, iy + s * 0.08, s * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(27,37,80,0.6)';
  ctx.beginPath();
  ctx.arc(cx, iy + s * 0.08, s * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = theme.previewAccent;
  ctx.beginPath();
  ctx.arc(cx + s * 0.72, iy - s * 0.3, s * 0.09, 0, Math.PI * 2);
  ctx.fill();

  // 안내 문구
  const sans = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(27,37,80,0.78)';
  ctx.font = `800 ${Math.round(s * 0.52)}px ${sans}`;
  ctx.fillText(`${slot.index + 1}컷`, cx, iy + s * 1.38);
  ctx.fillStyle = 'rgba(27,37,80,0.5)';
  ctx.font = `600 ${Math.round(s * 0.3)}px ${sans}`;
  ctx.fillText('사진을 넣어 주세요', cx, iy + s * 1.82);
  ctx.restore();
}

/** 사진 위 테두리 (프레임과 사진의 경계를 또렷하게) */
function drawSlotBorder(ctx: CanvasRenderingContext2D, slot: PhotoSlotRect): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, slot.x + 1, slot.y + 1, slot.width - 2, slot.height - 2, Math.max(0, slot.borderRadius - 1));
  ctx.stroke();
  ctx.restore();
}

// ───────────────────────── 공개 API ─────────────────────────

/**
 * 졸업네컷 한 장을 캔버스로 합성한다.
 * - scale 1.0 = 인화용 원본 해상도(세로형 1200×3400 / 2×2형 1600×2120), 0.5 안팎 = 에디터 미리보기
 * - excludeStickers 가 true 면 배경+사진+글자만 그린다 (에디터에서 스티커는 DOM 으로 올리기 때문)
 */
export async function composePhotoboothCanvas(options: ComposeOptions): Promise<HTMLCanvasElement> {
  const geometry = LAYOUT_GEOMETRIES[options.layout];
  const theme = getFrameThemeById(options.themeId);
  const filter = getPhotoFilterById(options.filterId);
  const scale = Math.min(2, Math.max(0.1, options.scale ?? 1));

  // 폰트와 이미지를 동시에 준비 (하나가 실패해도 나머지는 그대로 진행)
  const photoBySlot = new Map<number, CapturedPhoto>();
  options.photos.forEach((photo, index) => {
    if (!photo?.dataUrl) return;
    const slotIndex = Number.isInteger(photo.slotIndex) && photo.slotIndex >= 0 && !photoBySlot.has(photo.slotIndex) ? photo.slotIndex : index;
    photoBySlot.set(slotIndex, photo);
  });

  const photoJobs = geometry.slots.map((slot) => {
    const photo = photoBySlot.get(slot.index);
    return photo ? loadPhotoImage(photo.dataUrl).catch(() => null) : Promise.resolve(null);
  });

  const stickerList = options.excludeStickers ? [] : options.stickers ?? [];
  const stickerJobs = stickerList.map((placed) => {
    const asset = getStickerById(placed.stickerId);
    return asset ? loadStickerImage(asset.dataUrl).catch(() => null) : Promise.resolve(null);
  });

  const [, photoImages, stickerImages] = await Promise.all([
    ensureFonts(options),
    Promise.all(photoJobs),
    Promise.all(stickerJobs),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(geometry.width * scale);
  canvas.height = Math.round(geometry.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('이 브라우저에서는 사진을 합성할 수 없어요. 다른 브라우저로 열어 주세요.');

  // 이후 모든 드로잉은 원본 좌표계 기준
  ctx.setTransform(canvas.width / geometry.width, 0, 0, canvas.height / geometry.height, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1) 프레임 배경
  drawFrameBackground(ctx, options.themeId, options.layout);

  // 2) 4컷 사진
  geometry.slots.forEach((slot, i) => {
    drawSlotMat(ctx, slot, theme);
    const img = photoImages[i];
    if (img) drawPhotoInSlot(ctx, img, slot, filter.cssFilter, scale, photoBySlot.get(slot.index));
    else drawPlaceholder(ctx, slot, theme);
    drawSlotBorder(ctx, slot);
  });

  // 3) 헤더·푸터 글자
  drawFrameHeaderAndFooter(ctx, options.themeId, options.layout, options.meta);

  // 4) 스티커 (정규화 좌표 → 원본 좌표)
  stickerList.forEach((placed, i) => {
    const img = stickerImages[i];
    const asset = getStickerById(placed.stickerId);
    if (!img || !asset) return;
    const w = placed.widthRatio * geometry.width;
    const h = w / (asset.aspectRatio || 1);
    ctx.save();
    ctx.translate(placed.x * geometry.width, placed.y * geometry.height);
    ctx.rotate(((placed.rotation || 0) * Math.PI) / 180);
    // 글자가 들어간 스티커(flippable === false)는 반전 값이 넘어와도 뒤집지 않는다
    if (placed.flipX && asset.flippable !== false) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  });

  return canvas;
}

function pad2(v: number): string {
  return String(v).padStart(2, '0');
}

/** 파일명에 붙는 현재 시각 (HHMMSS) */
export function fileTimeStamp(date = new Date()): string {
  return `${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'image/png';
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** canvas.toBlob 을 우선 쓰고, 없거나 실패하면 dataURL 을 Blob 으로 바꾼다 */
function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number, fallbackDataUrl?: string): Promise<Blob> {
  const viaDataUrl = (): Blob => dataUrlToBlob(fallbackDataUrl ?? canvas.toDataURL(type, quality));
  return new Promise((resolve, reject) => {
    const fallback = () => {
      try {
        resolve(viaDataUrl());
      } catch (err) {
        reject(err);
      }
    };
    if (typeof canvas.toBlob !== 'function') {
      fallback();
      return;
    }
    try {
      canvas.toBlob((blob) => (blob ? resolve(blob) : fallback()), type, quality);
    } catch {
      fallback();
    }
  });
}

/**
 * 저장·공유용 최종 이미지를 만든다.
 * - dataUrl / blob / fileName : 고화질 원본 PNG (사진첩 저장용)   예) 효행초_졸업네컷_20261231_153045.png
 * - shareBlob / shareFileName : 카카오톡 전송이 빠른 JPEG(품질 0.92, 흰 바탕 보장)  예) …_153045.jpg
 */
export async function exportPhotoboothImage(options: ComposeOptions): Promise<{
  dataUrl: string;
  blob: Blob;
  fileName: string;
  shareBlob: Blob;
  shareFileName: string;
}> {
  // 인화본은 항상 스티커 포함 + 원본 해상도 (scale 을 명시한 경우에만 그 값을 따른다)
  const canvas = await composePhotoboothCanvas({ ...options, excludeStickers: false, scale: options.scale ?? 1 });
  try {
    const dataUrl = canvas.toDataURL('image/png');
    const blob = await canvasToBlob(canvas, 'image/png', undefined, dataUrl);

    // JPEG 는 투명을 검게 만들므로, 혹시 남은 투명 픽셀 뒤에 흰 바탕을 깔아 둔다
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
    let shareBlob: Blob;
    try {
      shareBlob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
      // 일부 구형 브라우저는 JPEG 요청을 무시하고 PNG 를 돌려준다 → 그대로 써도 공유는 된다
    } catch {
      shareBlob = blob;
    }

    const base = `효행초_졸업네컷_20261231_${fileTimeStamp()}`;
    const isJpeg = shareBlob.type === 'image/jpeg';
    return {
      dataUrl,
      blob,
      fileName: `${base}.png`,
      shareBlob,
      shareFileName: `${base}.${isJpeg ? 'jpg' : 'png'}`,
    };
  } finally {
    // iOS WebKit 은 캔버스 메모리를 늦게 돌려주므로 추출이 끝나면 바로 비운다
    canvas.width = 0;
    canvas.height = 0;
  }
}

// 움직이는 졸업네컷(GIF) 내보내기 — 구현은 animatedGifExporter.ts
export { exportAnimated4Cut } from './animatedGifExporter';
