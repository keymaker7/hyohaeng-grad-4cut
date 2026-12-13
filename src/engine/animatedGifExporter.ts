// 효행초등학교 졸업네컷 — '움직이는 졸업네컷' 애니메이션 GIF 생성기
// 외부 라이브러리 없이 순수 TypeScript 로 GIF89a 를 만든다.
//  1) 4컷을 각각 미니 폴라로이드 프레임에 그리고
//  2) 프레임마다 256색으로 줄인 뒤(중앙값 분할 양자화 + 오차 확산 디더링)
//  3) LZW 로 압축해 무한 반복(Netscape 확장) GIF 로 묶는다.
// 아이폰은 dataUrl 이미지를 길게 눌러 사진첩에 저장, 갤럭시·카카오톡은 blob(image/gif) 으로 저장·공유한다.
import {
  getFrameThemeById,
  getPhotoFilterById,
  getThemeFontFamily,
  roundRectPath,
} from '../frames/frameThemes';
import {
  LAYOUT_GEOMETRIES,
  type CapturedPhoto,
  type ComposeOptions,
  type FrameTheme,
  type PhotoSlotRect,
} from '../types/photobooth';
import { drawPhotoInSlot, ensureFonts, fileTimeStamp, loadPhotoImage } from './canvasComposer';

// ═════════════════════════ 1. 256색 양자화 ═════════════════════════

interface ColorBox {
  /** 이 상자에 속한 15비트 색(R5 G5 B5) 목록 */
  colors: number[];
  count: number;
  /** 가장 긴 축: 0=R, 1=G, 2=B */
  axis: number;
  range: number;
}

function measureBox(colors: number[], hist: Uint32Array): ColorBox {
  let rMin = 31, rMax = 0, gMin = 31, gMax = 0, bMin = 31, bMax = 0, count = 0;
  for (const c of colors) {
    const r = c >> 10;
    const g = (c >> 5) & 31;
    const b = c & 31;
    if (r < rMin) rMin = r;
    if (r > rMax) rMax = r;
    if (g < gMin) gMin = g;
    if (g > gMax) gMax = g;
    if (b < bMin) bMin = b;
    if (b > bMax) bMax = b;
    count += hist[c];
  }
  const rr = rMax - rMin;
  // 사람 눈은 초록에 민감하므로 초록 축에 가중치를 조금 더 준다
  const gr = (gMax - gMin) * 1.2;
  const br = (bMax - bMin) * 0.9;
  let axis = 0;
  let range = rr;
  if (gr >= range) {
    axis = 1;
    range = gr;
  }
  if (br > range) {
    axis = 2;
    range = br;
  }
  return { colors, count, axis, range };
}

/** 중앙값 분할(median cut)로 최대 256색 팔레트를 만든다. 반환: RGB 3바이트씩 256칸 + 실제 색 수 */
function buildPalette(rgba: Uint8ClampedArray): { palette: Uint8Array; size: number } {
  const hist = new Uint32Array(32768);
  for (let i = 0; i < rgba.length; i += 4) {
    hist[((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3)]++;
  }
  const all: number[] = [];
  for (let c = 0; c < 32768; c++) if (hist[c]) all.push(c);

  const boxes: ColorBox[] = [measureBox(all, hist)];
  while (boxes.length < 256) {
    // 픽셀이 많고 색 범위가 넓은 상자부터 쪼갠다
    let best = -1;
    let bestScore = 0;
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (box.colors.length < 2) continue;
      const score = box.count * (box.range + 0.5);
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    if (best < 0) break;

    const box = boxes[best];
    const shift = box.axis === 0 ? 10 : box.axis === 1 ? 5 : 0;
    box.colors.sort((a, b) => ((a >> shift) & 31) - ((b >> shift) & 31));
    // 픽셀 수 기준 중앙에서 자르되, 양쪽에 최소 한 색은 남긴다
    const half = box.count / 2;
    let acc = 0;
    let cut = 1;
    for (let i = 0; i < box.colors.length - 1; i++) {
      acc += hist[box.colors[i]];
      cut = i + 1;
      if (acc >= half) break;
    }
    const left = box.colors.slice(0, cut);
    const right = box.colors.slice(cut);
    boxes[best] = measureBox(left, hist);
    boxes.push(measureBox(right, hist));
  }

  const palette = new Uint8Array(768);
  boxes.forEach((box, i) => {
    let r = 0, g = 0, b = 0;
    for (const c of box.colors) {
      const n = hist[c];
      r += (c >> 10) * n;
      g += ((c >> 5) & 31) * n;
      b += (c & 31) * n;
    }
    const total = box.count || 1;
    palette[i * 3] = Math.round(((r / total) * 255) / 31);
    palette[i * 3 + 1] = Math.round(((g / total) * 255) / 31);
    palette[i * 3 + 2] = Math.round(((b / total) * 255) / 31);
  });
  return { palette, size: boxes.length };
}

/** 픽셀을 팔레트 번호로 바꾼다 (Floyd–Steinberg 오차 확산으로 하늘·피부의 띠 현상을 줄임) */
function mapToPalette(rgba: Uint8ClampedArray, width: number, height: number, palette: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(width * height);
  // 15비트 색 → 가장 가까운 팔레트 번호 (한 번 찾은 색은 기억)
  const nearest = new Int16Array(32768).fill(-1);
  const find = (r: number, g: number, b: number): number => {
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const hit = nearest[key];
    if (hit >= 0) return hit;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < size; i++) {
      const dr = r - palette[i * 3];
      const dg = g - palette[i * 3 + 1];
      const db = b - palette[i * 3 + 2];
      const dist = dr * dr * 2 + dg * dg * 4 + db * db * 3;
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    nearest[key] = best;
    return best;
  };

  const STRENGTH = 0.82; // 1 이면 정석, 조금 낮추면 입자가 덜 거칠고 파일도 작아진다
  let errCur = new Float32Array((width + 2) * 3);
  let errNext = new Float32Array((width + 2) * 3);
  for (let y = 0; y < height; y++) {
    errNext.fill(0);
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      const e = (x + 1) * 3;
      const r = Math.max(0, Math.min(255, rgba[p] + errCur[e]));
      const g = Math.max(0, Math.min(255, rgba[p + 1] + errCur[e + 1]));
      const b = Math.max(0, Math.min(255, rgba[p + 2] + errCur[e + 2]));
      const index = find(r | 0, g | 0, b | 0);
      out[y * width + x] = index;
      const er = (r - palette[index * 3]) * STRENGTH;
      const eg = (g - palette[index * 3 + 1]) * STRENGTH;
      const eb = (b - palette[index * 3 + 2]) * STRENGTH;
      // 오른쪽 7/16, 왼쪽아래 3/16, 아래 5/16, 오른쪽아래 1/16
      errCur[e + 3] += er * 0.4375;
      errCur[e + 4] += eg * 0.4375;
      errCur[e + 5] += eb * 0.4375;
      errNext[e - 3] += er * 0.1875;
      errNext[e - 2] += eg * 0.1875;
      errNext[e - 1] += eb * 0.1875;
      errNext[e] += er * 0.3125;
      errNext[e + 1] += eg * 0.3125;
      errNext[e + 2] += eb * 0.3125;
      errNext[e + 3] += er * 0.0625;
      errNext[e + 4] += eg * 0.0625;
      errNext[e + 5] += eb * 0.0625;
    }
    const swap = errCur;
    errCur = errNext;
    errNext = swap;
  }
  return out;
}

// ═════════════════════════ 2. GIF89a 바이트 조립 ═════════════════════════

/** 필요할 때마다 두 배로 커지는 바이트 버퍼 */
class ByteWriter {
  private buf = new Uint8Array(1 << 16);
  length = 0;

  private grow(need: number): void {
    if (this.length + need <= this.buf.length) return;
    let size = this.buf.length * 2;
    while (size < this.length + need) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.buf.subarray(0, this.length));
    this.buf = next;
  }
  byte(v: number): void {
    this.grow(1);
    this.buf[this.length++] = v & 0xff;
  }
  u16(v: number): void {
    this.byte(v);
    this.byte(v >> 8);
  }
  bytes(src: ArrayLike<number>): void {
    this.grow(src.length);
    this.buf.set(src, this.length);
    this.length += src.length;
  }
  ascii(text: string): void {
    for (let i = 0; i < text.length; i++) this.byte(text.charCodeAt(i));
  }
  result(): Uint8Array {
    return this.buf.slice(0, this.length);
  }
}

/** GIF 가변 길이 LZW 압축 (최소 코드 8비트, 255바이트 단위 서브블록으로 기록) */
function writeLzw(indices: Uint8Array, minCodeSize: number, out: ByteWriter): void {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let nextCode = endCode + 1;
  let codeSize = minCodeSize + 1;

  // (앞 코드 << 8 | 다음 색) → 코드 번호 를 담는 해시 테이블
  const HASH_BITS = 13;
  const HASH_SIZE = 1 << HASH_BITS;
  const keys = new Int32Array(HASH_SIZE).fill(-1);
  const values = new Int16Array(HASH_SIZE);

  // 비트 단위 출력 + 255바이트 서브블록
  const block = new Uint8Array(255);
  let blockLen = 0;
  let bitBuf = 0;
  let bitCount = 0;
  const pushByte = (v: number) => {
    block[blockLen++] = v;
    if (blockLen === 255) {
      out.byte(255);
      out.bytes(block);
      blockLen = 0;
    }
  };
  const emit = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      pushByte(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitCount -= 8;
    }
  };

  out.byte(minCodeSize);
  emit(clearCode);

  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const color = indices[i];
    const key = (prefix << 8) | color;
    let slot = (Math.imul(key, 0x9e3779b1) >>> (32 - HASH_BITS)) & (HASH_SIZE - 1);
    let found = -1;
    while (keys[slot] !== -1) {
      if (keys[slot] === key) {
        found = values[slot];
        break;
      }
      slot = (slot + 1) & (HASH_SIZE - 1);
    }
    if (found >= 0) {
      prefix = found;
      continue;
    }

    emit(prefix);
    if (nextCode === 4096) {
      // 사전이 가득 참 → 초기화 코드를 보내고 처음부터 다시 쌓는다
      emit(clearCode);
      keys.fill(-1);
      nextCode = endCode + 1;
      codeSize = minCodeSize + 1;
    } else {
      if (nextCode >= 1 << codeSize) codeSize++;
      keys[slot] = key;
      values[slot] = nextCode++;
    }
    prefix = color;
  }
  emit(prefix);
  emit(endCode);
  if (bitCount > 0) pushByte(bitBuf & 0xff);
  if (blockLen > 0) {
    out.byte(blockLen);
    out.bytes(block.subarray(0, blockLen));
  }
  out.byte(0); // 서브블록 끝
}

export interface GifFrame {
  /** 캔버스 getImageData 로 얻은 RGBA 픽셀 (불투명 가정) */
  rgba: Uint8ClampedArray;
  /** 이 프레임을 보여 줄 시간 (밀리초) */
  delayMs: number;
}

/**
 * RGBA 프레임들을 무한 반복 GIF89a 로 인코딩한다.
 * 프레임마다 전용 256색 팔레트를 써서 사진 색을 최대한 살린다.
 * onFrame 은 프레임 하나를 끝낼 때마다 호출되며, 여기서 await 하면 화면이 멈추지 않는다.
 */
export async function encodeAnimatedGif(
  frames: GifFrame[],
  width: number,
  height: number,
  onFrame?: (done: number, total: number) => void | Promise<void>
): Promise<Uint8Array> {
  const out = new ByteWriter();
  out.ascii('GIF89a');
  out.u16(width);
  out.u16(height);
  out.byte(0x70); // 전역 팔레트 없음, 색 해상도 8비트
  out.byte(0); // 배경색 번호
  out.byte(0); // 화소 비율
  // Netscape 반복 확장: 0 = 무한 반복
  out.bytes([0x21, 0xff, 0x0b]);
  out.ascii('NETSCAPE2.0');
  out.bytes([0x03, 0x01, 0x00, 0x00, 0x00]);

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    const { palette, size } = buildPalette(frame.rgba);
    const indices = mapToPalette(frame.rgba, width, height, palette, size);

    // 그래픽 제어 확장: 지연 시간(1/100초), 다음 프레임이 덮어씀
    out.bytes([0x21, 0xf9, 0x04, 0x04]);
    out.u16(Math.max(2, Math.round(frame.delayMs / 10)));
    out.bytes([0x00, 0x00]);
    // 이미지 서술자 + 지역 팔레트(256색)
    out.byte(0x2c);
    out.u16(0);
    out.u16(0);
    out.u16(width);
    out.u16(height);
    out.byte(0x87);
    out.bytes(palette);
    writeLzw(indices, 8, out);

    if (onFrame) await onFrame(i + 1, frames.length);
  }
  out.byte(0x3b); // 끝
  return out.result();
}

// ═════════════════════════ 3. 움직이는 졸업네컷 프레임 그리기 ═════════════════════════

const GIF_WIDTH = 580;
const FRAME_DELAY_MS = 580;
const SANS = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

interface CardLayout {
  width: number;
  height: number;
  photo: PhotoSlotRect;
  headerY: number;
  footerY: number;
}

function getCardLayout(options: ComposeOptions): CardLayout {
  const slot = LAYOUT_GEOMETRIES[options.layout].slots[0];
  const pad = 24;
  const header = 62;
  const footer = 104;
  const photoW = GIF_WIDTH - pad * 2;
  const photoH = Math.round((photoW * slot.height) / slot.width);
  return {
    width: GIF_WIDTH,
    height: header + photoH + footer,
    photo: { index: 0, x: pad, y: header, width: photoW, height: photoH, borderRadius: 14 },
    headerY: header,
    footerY: header + photoH,
  };
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, weight: number, size: number, family: string): void {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (s > 13 && ctx.measureText(text).width > maxWidth) {
    s -= 1;
    ctx.font = `${weight} ${s}px ${family}`;
  }
}

function spacedText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, spacing: number): void {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1)) / 2;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => {
    ctx.fillText(c, x, y);
    x += widths[i] + spacing;
  });
}

function sparkle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath();
  ctx.fill();
}

/** 컷 한 장을 미니 폴라로이드 카드로 그린다 */
function drawCard(
  ctx: CanvasRenderingContext2D,
  layout: CardLayout,
  theme: FrameTheme,
  options: ComposeOptions,
  img: HTMLImageElement,
  source: CapturedPhoto,
  cutIndex: number,
  total: number,
  position: number
): void {
  const { width: W, height: H, photo } = layout;
  const family = getThemeFontFamily(options.themeId);
  const titleWeight = theme.fontStyle === 'sans' ? 800 : theme.fontStyle === 'display' ? 400 : 700;
  const filter = getPhotoFilterById(options.filterId);

  // 바탕: 테마 색 + 위쪽 은은한 빛
  ctx.fillStyle = theme.previewBg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, W * 0.9);
  glow.addColorStop(0, 'rgba(255,255,255,0.2)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 테두리 (포인트 색 이중선)
  ctx.strokeStyle = theme.previewAccent;
  ctx.lineWidth = 3;
  roundRectPath(ctx, 7.5, 7.5, W - 15, H - 15, 16);
  ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  roundRectPath(ctx, 13.5, 13.5, W - 27, H - 27, 11);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 상단: HYOHAENG 2026.12.31
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = theme.textColor;
  ctx.font = `800 21px ${SANS}`;
  spacedText(ctx, 'HYOHAENG 2026.12.31', W / 2, 42, 3.2);
  ctx.fillStyle = theme.previewAccent;
  // 컷이 바뀔 때마다 반짝이 크기를 바꿔 통통 튀는 느낌을 준다
  const big = position % 2 === 0;
  sparkle(ctx, 62, 35, big ? 11 : 7);
  sparkle(ctx, W - 62, 35, big ? 7 : 11);

  // 사진 (흰 매트 + 구도·필터 반영)
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = theme.slotBorderColor;
  roundRectPath(ctx, photo.x - 5, photo.y - 5, photo.width + 10, photo.height + 10, photo.borderRadius + 5);
  ctx.fill();
  ctx.restore();
  drawPhotoInSlot(ctx, img, photo, filter.cssFilter, 1, source);

  // 하단 1행: 학급 · 이름
  const { className, participantNames } = options.meta;
  const nameLine = [className?.trim(), participantNames?.trim()].filter(Boolean).join('  ·  ') || '효행초 6학년 졸업생';
  ctx.fillStyle = theme.textColor;
  ctx.textAlign = 'center';
  fitText(ctx, nameLine, W - 80, titleWeight, 27, family);
  ctx.fillText(nameLine, W / 2, layout.footerY + 46);

  // 하단 2행: 진행 점 + 컷 번호
  const rowY = layout.footerY + 76;
  for (let i = 0; i < total; i++) {
    ctx.beginPath();
    ctx.arc(W / 2 - (total - 1) * 9 + i * 18, rowY, i === position ? 6 : 3.6, 0, Math.PI * 2);
    ctx.fillStyle = i === position ? theme.previewAccent : theme.subTextColor;
    ctx.globalAlpha = i === position ? 1 : 0.55;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.subTextColor;
  ctx.font = `700 15px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText((options.meta.editionLabel || '졸업식').trim(), 30, rowY + 5);

  const label = `${cutIndex + 1} / 4`;
  ctx.font = `800 16px ${SANS}`;
  const pillW = ctx.measureText(label).width + 26;
  ctx.fillStyle = theme.previewAccent;
  roundRectPath(ctx, W - 30 - pillW, rowY - 14, pillW, 28, 14);
  ctx.fill();
  ctx.fillStyle = theme.previewBg;
  ctx.textAlign = 'center';
  ctx.fillText(label, W - 30 - pillW / 2, rowY + 5.5);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('움직이는 네컷을 만들지 못했어요.'));
    reader.readAsDataURL(blob);
  });
}

/** 화면이 멈춘 것처럼 보이지 않도록 한 박자 쉬어 간다 */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * 4컷이 차례로 넘어가는 '움직이는 졸업네컷' GIF 를 만든다.
 * 파일명 예: 효행초_움직이는졸업네컷_20261231_153045.gif
 */
export async function exportAnimated4Cut(
  options: ComposeOptions
): Promise<{ blob: Blob; dataUrl: string; fileName: string }> {
  const theme = getFrameThemeById(options.themeId);
  const layout = getCardLayout(options);

  // 컷 번호 순서대로 사진을 모은다 (빈 컷은 건너뜀)
  const cuts = options.photos
    .map((photo, index) => (photo?.dataUrl ? { photo, cut: Number.isInteger(photo.slotIndex) ? photo.slotIndex : index } : null))
    .filter((v): v is NonNullable<typeof v> => v !== null)
    .sort((a, b) => a.cut - b.cut);
  if (cuts.length === 0) throw new Error('움직이는 네컷을 만들 사진이 없어요.');

  const [, images] = await Promise.all([
    ensureFonts(options),
    Promise.all(cuts.map((c) => loadPhotoImage(c.photo.dataUrl).catch(() => null))),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('이 브라우저에서는 움직이는 네컷을 만들 수 없어요.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  try {
    const frames: GifFrame[] = [];
    let position = 0;
    for (let i = 0; i < cuts.length; i++) {
      const img = images[i];
      if (!img) continue;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, layout.width, layout.height);
      drawCard(ctx, layout, theme, options, img, cuts[i].photo, cuts[i].cut, cuts.length, position);
      frames.push({ rgba: ctx.getImageData(0, 0, layout.width, layout.height).data, delayMs: FRAME_DELAY_MS });
      position++;
      await breathe();
    }
    if (frames.length === 0) throw new Error('사진을 불러오지 못해 움직이는 네컷을 만들 수 없어요.');

    const bytes = await encodeAnimatedGif(frames, layout.width, layout.height, breathe);
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/gif' });
    const dataUrl = await blobToDataUrl(blob);
    return { blob, dataUrl, fileName: `효행초_움직이는졸업네컷_20261231_${fileTimeStamp()}.gif` };
  } finally {
    // iOS 캔버스 메모리 즉시 반환
    canvas.width = 0;
    canvas.height = 0;
  }
}
