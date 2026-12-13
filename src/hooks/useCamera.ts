// 효행초등학교 졸업네컷 — 카메라 훅 + 앨범 사진 리사이즈 + 샘플 4컷 일러스트 생성기
// - 모바일 Safari / Android Chrome 호환 (playsInline · muted · autoPlay 를 코드에서 직접 보장)
// - 카카오톡·인스타그램·네이버 등 인앱 브라우저 감지 (카메라가 막혀 있으면 UI 가 앨범 업로드로 안내)
// - 모든 사진은 기기 안에서만 처리되고 어디에도 전송되지 않는다
import { useCallback, useEffect, useRef, useState } from 'react';
import { createSeededRandom, roundRectPath } from '../frames/frameThemes';
import { getStickerArtwork } from '../stickers/graduationStickers';
import type { CapturedPhoto, ShootMode, UseCameraReturn } from '../types/photobooth';

type Facing = 'user' | 'environment';

const CAPTURE_MAX_SIDE = 1920;
const UPLOAD_MAX_SIDE = 1600;

// ───────────────────────── 환경 감지 ─────────────────────────

/** 카카오톡·인스타그램·네이버·페이스북·라인·밴드 등 인앱 브라우저 여부 */
function detectInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /KAKAOTALK|KAKAOSTORY|Instagram|NAVER\(inapp|NAVER\/|FBAN|FBAV|FB_IAB|Line\/|BAND\/|DaumApps|everytimeApp|Whale\/.*inapp|; wv\)|TikTok|musical_ly|Snapchat/i.test(ua);
}

/** getUserMedia 오류를 학부모님도 이해하기 쉬운 한국어 안내로 변환 */
function describeCameraError(err: unknown, inApp: boolean): string {
  const name = (err as { name?: string } | null)?.name ?? '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return inApp
        ? '이 앱 안에서는 카메라를 쓸 수 없어요. 아래 [앨범 사진으로 만들기]를 이용하거나, 사파리·크롬으로 열어 주세요.'
        : '카메라 사용이 허용되지 않았어요. 주소창의 카메라 권한을 허용하거나, 앨범 사진으로 만들어 보세요.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return '사용할 수 있는 카메라를 찾지 못했어요. 앨범 사진이나 샘플 사진으로 만들어 보세요.';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return '다른 앱이 카메라를 사용 중이에요. 카메라 앱·영상통화를 닫고 다시 시도해 주세요.';
    default:
      return '카메라를 켜지 못했어요. 앨범 사진으로도 졸업네컷을 만들 수 있어요.';
  }
}

/**
 * 캡처한 화면이 "완전히 검은 화면"인지 확인한다 (렌즈가 막혔거나 카메라가 끊긴 상태).
 * 어두운 교실 사진은 잡음 때문에 밝은 점이 조금이라도 있으므로 걸러지지 않는다.
 */
function isBlankFrame(source: HTMLCanvasElement): boolean {
  try {
    const probe = document.createElement('canvas');
    probe.width = 24;
    probe.height = 24;
    const ctx = probe.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;
    ctx.drawImage(source, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    let max = 0;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.max(data[i], data[i + 1], data[i + 2]);
      if (v > max) max = v;
      if (max > 10) return false;
    }
    return true;
  } catch {
    return false;
  }
}

// ───────────────────────── 앨범 사진 → dataUrl ─────────────────────────

function canvasFromSource(source: CanvasImageSource, srcW: number, srcH: number, maxSide: number): HTMLCanvasElement {
  const ratio = Math.min(1, maxSide / Math.max(srcW, srcH));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(srcW * ratio));
  canvas.height = Math.max(1, Math.round(srcH * ratio));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('사진을 처리할 수 없는 브라우저예요.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // 투명 PNG 가 JPEG 로 바뀔 때 검게 변하지 않도록 흰 바탕
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image-load-failed'));
    img.src = src;
  });
}

/** 디코딩 실패(갤럭시 HEIC/HEIF 등) 시 보여 줄 안내 문구 */
export const UNSUPPORTED_PHOTO_MESSAGE = '열 수 없는 사진 형식(HEIC 등)이에요. 갤러리에서 JPG/PNG 사진을 골라 주세요.';

/**
 * 파일 앞부분만 읽어 원본 가로·세로 픽셀 수를 알아낸다 (JPEG·PNG, 실패하면 null).
 * 전체를 디코딩하지 않으므로 4800만 화소 사진도 메모리를 거의 쓰지 않는다.
 */
async function peekImageSize(file: File): Promise<{ width: number; height: number } | null> {
  try {
    const head = new DataView(await file.slice(0, 768 * 1024).arrayBuffer());
    const len = head.byteLength;
    if (len < 24) return null;
    // PNG: 서명 8바이트 뒤 IHDR 에 크기가 있다
    if (head.getUint32(0) === 0x89504e47) {
      return { width: head.getUint32(16), height: head.getUint32(20) };
    }
    // JPEG: 마커를 따라가며 SOF(프레임 시작) 구간을 찾는다
    if (head.getUint16(0) !== 0xffd8) return null;
    let pos = 2;
    while (pos + 9 < len) {
      if (head.getUint8(pos) !== 0xff) {
        pos++;
        continue;
      }
      const marker = head.getUint8(pos + 1);
      if (marker === 0xff) {
        pos++;
        continue;
      }
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) {
        return { width: head.getUint16(pos + 7), height: head.getUint16(pos + 5) };
      }
      // 길이 없는 마커(RSTn, SOI, EOI, TEM)는 2바이트만 건너뛴다
      if ((marker >= 0xd0 && marker <= 0xd9) || marker === 0x01) {
        pos += 2;
        continue;
      }
      pos += 2 + head.getUint16(pos + 2);
    }
  } catch {
    /* 읽기 실패 → 크기를 모르는 것으로 처리 */
  }
  return null;
}

/**
 * 갤러리에서 고른 사진을 최대 1600px 로 줄여 JPEG dataUrl 로 돌려준다.
 * - 휴대폰 세로 사진의 회전 정보(EXIF)를 올바르게 반영한다.
 * - 4800만 화소 이상 초고화소 사진은 디코딩 단계에서부터 줄여 받아 메모리 급증을 막는다.
 * - 열 수 없는 형식(갤럭시 HEIC/HEIF 등)은 UNSUPPORTED_PHOTO_MESSAGE 오류로 알려 준다.
 */
export async function fileToPhotoDataUrl(file: File): Promise<string> {
  if (!file) throw new Error('사진 파일을 찾지 못했어요.');
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('사진 파일만 넣을 수 있어요. (동영상·문서는 사용할 수 없어요)');
  }

  // 1순위: createImageBitmap (EXIF 회전을 명시적으로 반영, 큰 사진도 빠르게 디코딩)
  if (typeof createImageBitmap === 'function') {
    const size = await peekImageSize(file);
    const attempts: ImageBitmapOptions[] = [];
    // 짧은 변도 1600px 이상인 큰 사진: 가로를 1600 으로 줄여서 받는다.
    // (세로 사진이면 긴 변이 1600 을 조금 넘지만, 바로 아래에서 다시 1600 으로 맞춘다. 작은 사진은 키우지 않는다)
    if (size && Math.min(size.width, size.height) >= UPLOAD_MAX_SIDE) {
      attempts.push({ imageOrientation: 'from-image', resizeWidth: UPLOAD_MAX_SIDE, resizeQuality: 'high' });
    }
    attempts.push({ imageOrientation: 'from-image' });

    for (const options of attempts) {
      try {
        const bitmap = await createImageBitmap(file, options);
        try {
          if (!bitmap.width || !bitmap.height) throw new Error('empty-bitmap');
          return canvasFromSource(bitmap, bitmap.width, bitmap.height, UPLOAD_MAX_SIDE).toDataURL('image/jpeg', 0.9);
        } finally {
          bitmap.close?.();
        }
      } catch {
        /* 옵션 미지원(구형 사파리)·디코딩 실패 → 다음 방법으로 재시도 */
      }
    }
  }

  // 2순위: <img> 디코딩 (최신 브라우저는 EXIF 회전을 자동 반영, iOS 는 큰 사진을 알아서 줄여 디코딩)
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) throw new Error('image-load-failed');
    const dataUrl = canvasFromSource(img, w, h, UPLOAD_MAX_SIDE).toDataURL('image/jpeg', 0.9);
    // 디코딩된 원본을 붙잡고 있지 않도록 연결을 끊는다
    img.src = '';
    return dataUrl;
  } catch {
    throw new Error(UNSUPPORTED_PHOTO_MESSAGE);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

// ═════════════════════════ 샘플 4컷 일러스트 ═════════════════════════
// 카메라가 없는 PC 나 빠른 체험용. 스티커 원화(독수리·학사모·꽃창포 등)를 장면 속에 배치해 그린다.
// 세로형(가로로 긴 컷)과 2×2형(정사각에 가까운 컷) 어느 쪽으로 잘려도 주인공이 보이도록
// 핵심 요소는 가운데 영역(x 190~1090, y 70~890)에 모아 둔다.

const SW = 1280;
const SH = 960;
const SAMPLE_FONT = '"Gaegu", "Jua", "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const SAMPLE_SANS = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

type C2D = CanvasRenderingContext2D;
interface Art {
  img: HTMLImageElement;
  aspect: number;
}
type ArtMap = Record<string, Art | undefined>;

const SAMPLE_ART_IDS = [
  'eagle-grad',
  'grad-cap',
  'iris-bouquet',
  'bouquet',
  'diploma',
  'trophy',
  'gold-medal',
  'garland',
  'party-popper',
  'emblem-10th',
  'stamp-1231',
  'heart',
  'sparkles',
  'crown',
  'ribbon-bow',
  'msg-escape',
  'msg-forever',
  'msg-parents',
  'msg-teacher',
  'msg-contact',
  'msg-grown',
  'msg-real',
];

async function loadArts(): Promise<ArtMap> {
  const map: ArtMap = {};
  await Promise.all(
    SAMPLE_ART_IDS.map(async (id) => {
      const art = getStickerArtwork(id);
      if (!art) return;
      try {
        map[id] = { img: await loadImageElement(art.dataUrl), aspect: art.aspectRatio };
      } catch {
        /* 한두 개 실패해도 나머지로 장면을 그린다 */
      }
    })
  );
  return map;
}

/** 원화를 중심 좌표·가로 크기·회전으로 배치 */
function placeArt(ctx: C2D, arts: ArtMap, id: string, cx: number, cy: number, width: number, rotDeg = 0, flip = false): void {
  const art = arts[id];
  if (!art) return;
  const h = width / art.aspect;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(art.img, -width / 2, -h / 2, width, h);
  ctx.restore();
}

interface CastMember {
  dx: number;
  scale: number;
  flip?: boolean;
  /** 머리 위 소품 (가족·선생님 구분용) */
  prop?: 'ribbon-bow' | 'crown';
}

// 촬영 모드별 등장 인물 (효행 독수리 가족)
const CASTS: Record<ShootMode, CastMember[]> = {
  solo: [{ dx: 0, scale: 1.08 }],
  friends: [
    { dx: -160, scale: 0.94 },
    { dx: 160, scale: 0.94, flip: true },
  ],
  family: [
    { dx: -235, scale: 1.02 },
    { dx: 235, scale: 1.02, flip: true, prop: 'ribbon-bow' },
    { dx: 0, scale: 0.74 },
  ],
  teacher: [
    { dx: -150, scale: 1.08, prop: 'crown' },
    { dx: 150, scale: 0.8, flip: true },
  ],
};

// 모드·컷별 말풍선
const CAPTIONS: Record<ShootMode, [string, string, string, string]> = {
  friends: ['msg-forever', 'msg-escape', 'msg-contact', 'msg-real'],
  family: ['msg-parents', 'msg-grown', 'msg-parents', 'msg-real'],
  teacher: ['msg-teacher', 'msg-grown', 'msg-contact', 'msg-teacher'],
  solo: ['msg-escape', 'msg-real', 'msg-grown', 'msg-escape'],
};

/** 바닥선(groundY)에 발을 맞춰 독수리들을 세운다. bounce 로 컷마다 살짝 다른 동작감을 준다 */
function drawCast(ctx: C2D, arts: ArtMap, mode: ShootMode, groundY: number, cut: number): void {
  const cast = CASTS[mode] ?? CASTS.solo;
  const eagle = arts['eagle-grad'];
  if (!eagle) return;
  cast.forEach((member, i) => {
    const width = 300 * member.scale;
    const height = width / eagle.aspect;
    const tilt = [0, -7, 6, -3][(cut + i) % 4] * (member.flip ? -1 : 1);
    const hop = cut === 1 ? 46 + i * 10 : cut === 2 ? (i % 2) * 18 : 0;
    const cx = SW / 2 + member.dx;
    const cy = groundY - height / 2 - hop;
    // 바닥 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 4, width * (0.3 - hop * 0.0012), 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    placeArt(ctx, arts, 'eagle-grad', cx, cy, width, tilt, member.flip);
    if (member.prop === 'ribbon-bow') placeArt(ctx, arts, 'ribbon-bow', cx + 62 * member.scale, cy - height * 0.2, 84 * member.scale, 18);
    if (member.prop === 'crown') placeArt(ctx, arts, 'crown', cx, cy - height * 0.53, 110 * member.scale, tilt);
  });
}

function sparkle(ctx: C2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath();
  ctx.fill();
}

function cloudShape(ctx: C2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.arc(x, y, 46 * s, 0, Math.PI * 2);
  ctx.arc(x + 52 * s, y - 22 * s, 56 * s, 0, Math.PI * 2);
  ctx.arc(x + 112 * s, y, 46 * s, 0, Math.PI * 2);
  ctx.arc(x + 56 * s, y + 16 * s, 50 * s, 0, Math.PI * 2);
  ctx.fill();
}

function confetti(ctx: C2D, rand: () => number, count: number, yMax: number): void {
  const colors = ['#F2668B', '#FFC93C', '#3CC9A7', '#9B77E8', '#3DB8F5', '#FFFFFF'];
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.translate(rand() * SW, rand() * yMax);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    ctx.globalAlpha = 0.9;
    const w = 10 + rand() * 12;
    if (rand() < 0.5) ctx.fillRect(-w / 2, -4, w, 8);
    else {
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** 왼쪽 위 작은 "SAMPLE" 표시 (실제 사진이 아님을 알림) */
function sampleBadge(ctx: C2D, cut: number): void {
  const text = `SAMPLE · ${cut + 1}컷`;
  ctx.save();
  ctx.font = `800 24px ${SAMPLE_SANS}`;
  const w = ctx.measureText(text).width + 36;
  ctx.fillStyle = 'rgba(19,24,43,0.55)';
  roundRectPath(ctx, 214, 92, w, 44, 22);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, 232, 115);
  ctx.restore();
}

// ── 1컷: 운동장과 학교 건물 앞
function sceneSchoolYard(ctx: C2D, arts: ArtMap, mode: ShootMode, rand: () => number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 700);
  sky.addColorStop(0, '#6EC3FF');
  sky.addColorStop(1, '#E4F5FF');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SW, SH);

  // 해 + 구름
  const sun = ctx.createRadialGradient(1010, 170, 0, 1010, 170, 230);
  sun.addColorStop(0, 'rgba(255,244,170,1)');
  sun.addColorStop(0.3, 'rgba(255,236,150,0.6)');
  sun.addColorStop(1, 'rgba(255,236,150,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(760, -80, 520, 520);
  ctx.fillStyle = '#FFE98A';
  ctx.beginPath();
  ctx.arc(1010, 170, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  cloudShape(ctx, 200, 230, 0.9);
  cloudShape(ctx, 820, 330, 0.6);
  cloudShape(ctx, 40, 420, 0.55);

  // 학교 건물
  const bx = 330;
  const by = 330;
  const bw = 620;
  const bh = 330;
  ctx.fillStyle = '#FFF6E0';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#F2E4C4';
  ctx.fillRect(bx, by + bh - 40, bw, 40);
  // 가운데 시계탑
  ctx.fillStyle = '#FFFBEF';
  ctx.fillRect(bx + bw / 2 - 90, by - 90, 180, bh + 90);
  ctx.fillStyle = '#1B2550';
  ctx.beginPath();
  ctx.moveTo(bx + bw / 2 - 110, by - 90);
  ctx.lineTo(bx + bw / 2, by - 160);
  ctx.lineTo(bx + bw / 2 + 110, by - 90);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(bx - 16, by - 14, bw / 2 - 74, 22);
  ctx.fillRect(bx + bw / 2 + 90, by - 14, bw / 2 - 74, 22);
  // 시계
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#F5B921';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(bx + bw / 2, by - 30, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#1B2550';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + bw / 2, by - 30);
  ctx.lineTo(bx + bw / 2, by - 56);
  ctx.moveTo(bx + bw / 2, by - 30);
  ctx.lineTo(bx + bw / 2 + 18, by - 22);
  ctx.stroke();
  // 학교 이름판
  ctx.fillStyle = '#1B2550';
  roundRectPath(ctx, bx + bw / 2 - 78, by + 34, 156, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#FFE58A';
  ctx.font = `800 26px ${SAMPLE_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('효행초등학교', bx + bw / 2, by + 57);
  // 창문
  ctx.fillStyle = '#9ED8FF';
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      for (const side of [0, 1]) {
        const wx = side === 0 ? bx + 26 + col * 66 : bx + bw / 2 + 112 + col * 66;
        const wy = by + 30 + row * 86;
        roundRectPath(ctx, wx, wy, 46, 58, 6);
        ctx.fill();
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(wx + 6, wy + 6, 12, 46);
        ctx.restore();
      }
    }
  }
  // 현관
  ctx.fillStyle = '#8A5A33';
  roundRectPath(ctx, bx + bw / 2 - 44, by + bh - 130, 88, 130, 10);
  ctx.fill();

  // 운동장
  ctx.fillStyle = '#7FD08A';
  ctx.beginPath();
  ctx.ellipse(SW / 2, 800, 980, 190, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(0, 800, SW, 200);
  ctx.fillStyle = '#E9B37A';
  ctx.beginPath();
  ctx.ellipse(SW / 2, 900, 700, 120, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(SW / 2, 900, 640, 96, 0, 0, Math.PI * 2);
  ctx.stroke();

  placeArt(ctx, arts, 'garland', SW / 2, 150, 600);
  confetti(ctx, rand, 60, 560);
  drawCast(ctx, arts, mode, 880, 0);
  placeArt(ctx, arts, CAPTIONS[mode][0], 930, 470, 270, 8);
  placeArt(ctx, arts, 'party-popper', 300, 760, 170, -8);
}

// ── 2컷: 노을 아래 학사모 던지기
function sceneCapToss(ctx: C2D, arts: ArtMap, mode: ShootMode, rand: () => number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, SH);
  sky.addColorStop(0, '#6A5BD6');
  sky.addColorStop(0.38, '#C879D8');
  sky.addColorStop(0.66, '#FF9FB0');
  sky.addColorStop(1, '#FFD9A0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SW, SH);

  // 별
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = 0.4 + rand() * 0.6;
    sparkle(ctx, rand() * SW, rand() * 420, 3 + rand() * 9);
  }
  ctx.globalAlpha = 1;

  // 지는 해
  const sun = ctx.createRadialGradient(SW / 2, 720, 0, SW / 2, 720, 420);
  sun.addColorStop(0, 'rgba(255,250,210,1)');
  sun.addColorStop(0.35, 'rgba(255,220,150,0.7)');
  sun.addColorStop(1, 'rgba(255,200,150,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 280, SW, 680);
  ctx.fillStyle = '#FFF3C2';
  ctx.beginPath();
  ctx.arc(SW / 2, 730, 170, 0, Math.PI * 2);
  ctx.fill();

  // 언덕 실루엣
  ctx.fillStyle = '#7A4FB0';
  ctx.beginPath();
  ctx.moveTo(0, SH);
  ctx.lineTo(0, 760);
  ctx.quadraticCurveTo(320, 660, 640, 770);
  ctx.quadraticCurveTo(960, 880, SW, 740);
  ctx.lineTo(SW, SH);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5B3A96';
  ctx.beginPath();
  ctx.moveTo(0, SH);
  ctx.lineTo(0, 850);
  ctx.quadraticCurveTo(420, 790, 760, 860);
  ctx.quadraticCurveTo(1040, 910, SW, 850);
  ctx.lineTo(SW, SH);
  ctx.closePath();
  ctx.fill();

  // 하늘로 던진 학사모들
  const caps: [number, number, number, number][] = [
    [350, 200, 170, -24],
    [640, 150, 210, 10],
    [950, 260, 180, 26],
    [470, 110, 110, 32],
    [830, 90, 100, -30],
  ];
  for (const [x, y, w, r] of caps) {
    // 궤적선
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 4;
    ctx.setLineDash([4, 14]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + w * 0.5);
    ctx.quadraticCurveTo((x + SW / 2) / 2, y + 230, SW / 2 + (x - SW / 2) * 0.3, 620);
    ctx.stroke();
    ctx.setLineDash([]);
    placeArt(ctx, arts, 'grad-cap', x, y, w, r);
  }

  drawCast(ctx, arts, mode, 900, 1);
  placeArt(ctx, arts, CAPTIONS[mode][1], 300, 410, 220, -8);
  placeArt(ctx, arts, 'sparkles', 990, 500, 120, 10);
}

// ── 3컷: 꽃창포 정원
function sceneIrisGarden(ctx: C2D, arts: ArtMap, mode: ShootMode, rand: () => number): void {
  const bg = ctx.createLinearGradient(0, 0, 0, SH);
  bg.addColorStop(0, '#EDE3FF');
  bg.addColorStop(0.6, '#FBE8F4');
  bg.addColorStop(1, '#FFF6E6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SW, SH);

  // 빛망울
  for (let i = 0; i < 26; i++) {
    const x = rand() * SW;
    const y = rand() * 640;
    const r = 50 + rand() * 120;
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = rand() < 0.5 ? '255,255,255' : '190,160,255';
    rg.addColorStop(0, `rgba(${c},0.55)`);
    rg.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 꽃 아치
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(SW / 2, 700, 430, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = '#D9C8FF';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(SW / 2, 700, 430, Math.PI, 0);
  ctx.stroke();
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (Math.PI * i) / 12;
    const x = SW / 2 + Math.cos(a) * 430;
    const y = 700 + Math.sin(a) * 430;
    placeArt(ctx, arts, i % 3 === 1 ? 'heart' : 'sparkles', x, y, i % 3 === 1 ? 50 : 62, i * 24);
  }

  // 잔디 언덕
  ctx.fillStyle = '#BFE9D2';
  ctx.beginPath();
  ctx.ellipse(SW / 2, 960, 900, 210, 0, 0, Math.PI * 2);
  ctx.fill();

  // 뒷줄 꽃창포
  for (let i = 0; i < 7; i++) {
    placeArt(ctx, arts, 'iris-bouquet', 210 + i * 145, 700 + (i % 2) * 22, 150, (i - 3) * 4);
  }

  drawCast(ctx, arts, mode, 880, 2);

  // 앞줄 꽃창포 + 소품
  placeArt(ctx, arts, 'iris-bouquet', 250, 840, 210, -10);
  placeArt(ctx, arts, 'iris-bouquet', 1030, 840, 210, 10);
  placeArt(ctx, arts, 'bouquet', 400, 800, 150, -12);
  placeArt(ctx, arts, 'diploma', 880, 830, 180, 6);
  placeArt(ctx, arts, CAPTIONS[mode][2], 940, 300, 250, 8);
  placeArt(ctx, arts, 'emblem-10th', 330, 300, 150, -10);

  // 흩날리는 꽃잎
  for (let i = 0; i < 40; i++) {
    ctx.save();
    ctx.translate(rand() * SW, rand() * SH);
    ctx.rotate(rand() * Math.PI);
    ctx.globalAlpha = 0.5 + rand() * 0.4;
    ctx.fillStyle = rand() < 0.6 ? '#A98BEF' : '#F5A9CF';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 + rand() * 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ── 4컷: 6학년 교실 칠판 앞
function sceneClassroom(ctx: C2D, arts: ArtMap, mode: ShootMode, rand: () => number): void {
  // 벽 + 바닥
  ctx.fillStyle = '#F6EAD3';
  ctx.fillRect(0, 0, SW, SH);
  ctx.fillStyle = '#EAD9B8';
  ctx.fillRect(0, 700, SW, 30);
  const floor = ctx.createLinearGradient(0, 730, 0, SH);
  floor.addColorStop(0, '#C99A63');
  floor.addColorStop(1, '#A87943');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 730, SW, SH - 730);
  ctx.strokeStyle = 'rgba(90,55,20,0.25)';
  ctx.lineWidth = 3;
  for (let x = -200; x < SW + 200; x += 130) {
    ctx.beginPath();
    ctx.moveTo(x + 200, 730);
    ctx.lineTo(x - (640 - x) * 0.25, SH);
    ctx.stroke();
  }

  // 칠판
  const bx = 170;
  const by = 80;
  const bw = 940;
  const bh = 540;
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  roundRectPath(ctx, bx + 8, by + 12, bw, bh, 14);
  ctx.fill();
  const wood = ctx.createLinearGradient(0, by, 0, by + bh);
  wood.addColorStop(0, '#C98B4E');
  wood.addColorStop(1, '#94592A');
  ctx.fillStyle = wood;
  roundRectPath(ctx, bx, by, bw, bh, 14);
  ctx.fill();
  const board = ctx.createRadialGradient(SW / 2, by + bh * 0.4, 0, SW / 2, by + bh * 0.4, 620);
  board.addColorStop(0, '#3A7462');
  board.addColorStop(1, '#25493D');
  ctx.fillStyle = board;
  ctx.fillRect(bx + 24, by + 24, bw - 48, bh - 48);

  // 분필 가루·지운 자국
  ctx.save();
  ctx.beginPath();
  ctx.rect(bx + 24, by + 24, bw - 48, bh - 48);
  ctx.clip();
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.translate(bx + rand() * bw, by + rand() * bh);
    ctx.rotate((rand() - 0.5) * 0.4);
    ctx.fillStyle = `rgba(255,255,255,${0.02 + rand() * 0.035})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 150 + rand() * 200, 30 + rand() * 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 700; i++) {
    ctx.globalAlpha = 0.04 + rand() * 0.1;
    ctx.fillRect(bx + rand() * bw, by + rand() * bh, 2, 2);
  }
  ctx.globalAlpha = 1;

  // 분필 글씨
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = `700 112px ${SAMPLE_FONT}`;
  ctx.fillText('졸업 축하해!', SW / 2, by + 200);
  ctx.fillStyle = '#FFE27A';
  ctx.font = `700 52px ${SAMPLE_FONT}`;
  ctx.fillText('2026. 12. 31.  효행초 6학년', SW / 2, by + 282);
  ctx.strokeStyle = '#FFB8CC';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SW / 2 - 250, by + 306);
  ctx.quadraticCurveTo(SW / 2, by + 326, SW / 2 + 250, by + 302);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `700 40px ${SAMPLE_FONT}`;
  ctx.fillText('당당하게 · 바르게 · 조화롭게', SW / 2, by + 384);
  ctx.restore();

  // 분필 받침
  ctx.fillStyle = '#7A4A22';
  roundRectPath(ctx, bx + 60, by + bh - 8, bw - 120, 22, 8);
  ctx.fill();
  const chalk: [number, string][] = [
    [bx + 620, '#FFFFFF'],
    [bx + 690, '#FFB8CC'],
    [bx + 750, '#FFE27A'],
  ];
  for (const [x, color] of chalk) {
    ctx.fillStyle = color;
    roundRectPath(ctx, x, by + bh - 20, 50, 13, 6);
    ctx.fill();
  }

  placeArt(ctx, arts, 'stamp-1231', 300, 210, 130, -10);
  placeArt(ctx, arts, 'heart', 990, 200, 80, 12);

  drawCast(ctx, arts, mode, 900, 3);
  placeArt(ctx, arts, 'trophy', 300, 790, 150, -4);
  placeArt(ctx, arts, 'gold-medal', 990, 780, 130, 8);
  placeArt(ctx, arts, CAPTIONS[mode][3], 960, 520, 230, 8);
}

const SCENES = [sceneSchoolYard, sceneCapToss, sceneIrisGarden, sceneClassroom];

/**
 * 카메라 없이도 바로 체험할 수 있는 샘플 사진 4장을 즉석에서 그려 돌려준다.
 * (학사모 쓴 효행 독수리가 운동장 → 학사모 던지기 → 꽃창포 정원 → 교실 칠판 순으로 등장)
 */
export async function createSamplePhotos(mode: ShootMode = 'friends'): Promise<CapturedPhoto[]> {
  const safeMode: ShootMode = CASTS[mode] ? mode : 'friends';
  // 칠판 손글씨 폰트를 미리 요청 (실패하거나 늦어도 시스템 폰트로 그린다)
  if (typeof document !== 'undefined' && document.fonts?.load) {
    const fontJob = document.fonts.load(`700 60px "Gaegu"`, '졸업 축하해! 2026. 12. 31. 효행초 6학년 당당하게 바르게 조화롭게').catch(() => undefined);
    await Promise.race([fontJob, new Promise((r) => setTimeout(r, 1200))]);
  }
  const arts = await loadArts();
  const now = Date.now();

  return SCENES.map((scene, index) => {
    const canvas = document.createElement('canvas');
    canvas.width = SW;
    canvas.height = SH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('샘플 사진을 만들 수 없는 브라우저예요.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    scene(ctx, arts, safeMode, createSeededRandom(1231 + index * 97));
    sampleBadge(ctx, index);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    // iOS 캔버스 메모리 즉시 반환
    canvas.width = 0;
    canvas.height = 0;
    return {
      id: `sample-${now}-${index}`,
      slotIndex: index,
      dataUrl,
      capturedAt: now + index,
      source: 'sample' as const,
    };
  });
}

// ═════════════════════════ 카메라 훅 ═════════════════════════

/** 이상적인 해상도부터 차례로 낮춰 가며 요청 (세로로 든 휴대폰은 브라우저가 가로·세로를 알아서 바꿔 준다) */
function buildConstraintLadder(facing: Facing): MediaStreamConstraints[] {
  return [
    { audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } } },
    { audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } } },
    { audio: false, video: { facingMode: facing } },
    { audio: false, video: true },
  ];
}

export function useCamera(initialFacing: Facing = 'user'): UseCameraReturn {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestIdRef = useRef(0);
  const facingRef = useRef<Facing>(initialFacing);
  const mirroredRef = useRef(initialFacing === 'user');

  const [isReady, setIsReady] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<Facing>(initialFacing);
  const [isMirrored, setIsMirrored] = useState(initialFacing === 'user');
  const [isInAppBrowser] = useState(detectInAppBrowser);

  /** 스트림을 <video> 에 연결하고 재생을 시작한다 */
  const attachStream = useCallback((video: HTMLVideoElement, stream: MediaStream) => {
    // iOS 사파리는 이 세 가지가 없으면 전체화면 플레이어로 튀거나 자동 재생이 막힌다
    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');
    video.playsInline = true;
    video.muted = true;
    video.autoplay = true;
    if (video.srcObject !== stream) video.srcObject = stream;

    const markReady = () => {
      if (streamRef.current === stream && video.videoWidth > 0) setIsReady(true);
    };
    video.onloadedmetadata = () => {
      video.play().then(markReady).catch(markReady);
    };
    video.onplaying = markReady;
    video.onresize = markReady;
    // 전화·제어센터·사진 선택창 때문에 영상이 멈추면 곧바로 다시 재생을 시도한다
    video.onpause = () => {
      if (streamRef.current !== stream || document.visibilityState !== 'visible') return;
      window.setTimeout(() => {
        if (streamRef.current === stream && video.paused) video.play().catch(() => undefined);
      }, 150);
    };
    if (video.readyState >= 1) {
      video.play().then(markReady).catch(markReady);
    }
  }, []);

  const releaseStream = useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      stream.getTracks().forEach((track) => {
        track.onended = null;
        track.onmute = null;
        track.onunmute = null;
        track.stop();
      });
    }
    const video = videoRef.current;
    if (video) {
      video.onloadedmetadata = null;
      video.onplaying = null;
      video.onresize = null;
      video.onpause = null;
      try {
        video.pause();
      } catch {
        /* 무시 */
      }
      video.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    requestIdRef.current += 1; // 진행 중인 시작 요청 무효화
    releaseStream();
    setIsReady(false);
    setIsStarting(false);
  }, [releaseStream]);

  const startCamera = useCallback(
    async (facing?: Facing) => {
      const target = facing ?? facingRef.current;
      const requestId = ++requestIdRef.current;
      const inApp = detectInAppBrowser();

      releaseStream();
      setIsReady(false);
      setError(null);
      setIsStarting(true);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        // http 접속이거나 카메라 API 를 막아 둔 인앱 브라우저
        setIsStarting(false);
        setError(
          inApp
            ? '이 앱 안에서는 카메라를 쓸 수 없어요. 앨범 사진으로 만들거나, 사파리·크롬으로 열어 주세요.'
            : '이 브라우저에서는 카메라를 쓸 수 없어요. (https 주소로 접속했는지 확인해 주세요) 앨범 사진으로도 만들 수 있어요.'
        );
        return;
      }

      let stream: MediaStream | null = null;
      let lastError: unknown = null;
      for (const constraints of buildConstraintLadder(target)) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastError = err;
          const name = (err as { name?: string } | null)?.name ?? '';
          // 권한 거부는 조건을 낮춰도 소용없으므로 바로 중단
          if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') break;
        }
      }

      // 기다리는 사이 다른 요청(전환·정지)이 들어왔으면 이 스트림은 버린다
      if (requestId !== requestIdRef.current) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      if (!stream) {
        setIsStarting(false);
        setError(describeCameraError(lastError, inApp));
        return;
      }

      streamRef.current = stream;
      // 실제로 잡힌 카메라 방향을 확인 (후면이 없는 노트북 등)
      const settings = stream.getVideoTracks()[0]?.getSettings?.() ?? {};
      const actual: Facing = settings.facingMode === 'environment' ? 'environment' : settings.facingMode === 'user' ? 'user' : target;
      facingRef.current = actual;
      mirroredRef.current = actual === 'user';
      setFacingMode(actual);
      setIsMirrored(actual === 'user');

      // 전화·다른 앱이 카메라를 가져가면 준비 상태 해제
      stream.getVideoTracks().forEach((track) => {
        track.onended = () => {
          if (streamRef.current !== stream) return;
          setIsReady(false);
          setError('카메라 연결이 끊어졌어요. 다시 켜기를 눌러 주세요.');
        };
        // iOS 는 전화가 오거나 다른 앱이 카메라를 쓰면 트랙을 잠시 "음소거"했다가 돌려준다
        track.onunmute = () => {
          const v = videoRef.current;
          if (streamRef.current === stream && v && v.paused) v.play().catch(() => undefined);
        };
      });

      const video = videoRef.current;
      if (video) attachStream(video, stream);
      // <video> 가 아직 화면에 없으면, 아래 effect 가 나타나는 즉시 연결한다
      setIsStarting(false);
    },
    [attachStream, releaseStream]
  );

  // 복구 로직(아래 effect)이 항상 최신 startCamera 를 부를 수 있게 보관
  const startCameraRef = useRef<((facing?: Facing) => Promise<void>) | null>(null);
  startCameraRef.current = startCamera;

  const toggleFacingMode = useCallback(async () => {
    const next: Facing = facingRef.current === 'user' ? 'environment' : 'user';
    facingRef.current = next;
    await startCamera(next);
  }, [startCamera]);

  const toggleMirror = useCallback(() => {
    mirroredRef.current = !mirroredRef.current;
    setIsMirrored(mirroredRef.current);
  }, []);

  /** 지금 보이는 화면 그대로(좌우반전 포함) 고화질 JPEG 로 캡처 */
  const captureFrame = useCallback((): string | null => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return null;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    // 아직 그릴 화면이 없으면(크기 0, 현재 프레임 없음) 검은 사진을 찍지 않는다
    if (!vw || !vh || video.readyState < 2) return null;
    const track = stream.getVideoTracks()[0];
    if (!track || track.readyState !== 'live' || track.muted) {
      // 카메라가 잠시 끊긴 상태 → 복구를 시도하고 이번 촬영은 건너뛴다
      video.play().catch(() => undefined);
      return null;
    }
    if (video.paused || video.ended) {
      // 멈춰 있는 화면(전화·화면 전환 직후)은 찍지 않고, 다시 재생만 걸어 둔다
      video.play().catch(() => undefined);
      return null;
    }

    const ratio = Math.min(1, CAPTURE_MAX_SIDE / Math.max(vw, vh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vw * ratio);
    canvas.height = Math.round(vh * ratio);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (mirroredRef.current) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    try {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = isBlankFrame(canvas) ? null : canvas.toDataURL('image/jpeg', 0.92);
      return dataUrl;
    } catch {
      return null;
    } finally {
      // iOS 캔버스 메모리 즉시 반환
      canvas.width = 0;
      canvas.height = 0;
    }
  }, []);

  // <video> 가 스트림보다 늦게 화면에 나타난 경우(화면 전환 등) 자동 연결
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (video && stream && video.srcObject !== stream) attachStream(video, stream);
  });

  // 화면으로 돌아왔을 때 멈춘 미리보기를 다시 재생 (iOS 는 백그라운드에서 영상을 정지시킨다)
  useEffect(() => {
    const recover = () => {
      if (document.visibilityState !== 'visible') return;
      const video = videoRef.current;
      const stream = streamRef.current;
      if (!video || !stream) return;
      const track = stream.getVideoTracks()[0];
      if (!track || track.readyState === 'ended') {
        // 백그라운드에서 카메라가 완전히 회수된 경우 → 같은 방향으로 자동 재연결
        void startCameraRef.current?.(facingRef.current);
        return;
      }
      if (video.paused || video.readyState < 2) video.play().catch(() => undefined);
    };
    // 복귀 직후에는 아직 멈춘 것으로 잡히지 않는 기기가 있어 조금 뒤에 한 번 더 확인한다
    const recoverSoon = () => {
      recover();
      window.setTimeout(recover, 600);
    };
    document.addEventListener('visibilitychange', recoverSoon);
    window.addEventListener('pageshow', recoverSoon);
    window.addEventListener('focus', recoverSoon);
    return () => {
      document.removeEventListener('visibilitychange', recoverSoon);
      window.removeEventListener('pageshow', recoverSoon);
      window.removeEventListener('focus', recoverSoon);
    };
  }, []);

  // 화면을 떠날 때 카메라를 반드시 끈다 (카메라 표시등이 남지 않도록)
  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      releaseStream();
    };
  }, [releaseStream]);

  const createSamples = useCallback((mode?: ShootMode) => createSamplePhotos(mode), []);
  const fileToDataUrl = useCallback((file: File) => fileToPhotoDataUrl(file), []);

  return {
    videoRef,
    isReady,
    isStarting,
    error,
    isInAppBrowser,
    facingMode,
    isMirrored,
    startCamera,
    stopCamera,
    toggleFacingMode,
    toggleMirror,
    captureFrame,
    createSamplePhotos: createSamples,
    fileToPhotoDataUrl: fileToDataUrl,
  };
}
