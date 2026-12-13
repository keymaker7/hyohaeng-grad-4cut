// 효행초등학교 졸업네컷 — 한정판 프레임 6종 캔버스 그래픽 + 사진 필터 5종
// 좌표 규칙: 모든 드로잉 함수는 LAYOUT_GEOMETRIES 의 "원본 좌표계"(strip 1200×3400, grid 1600×2120)로 그린다.
//           저해상도 미리보기는 호출하는 쪽(canvasComposer)에서 ctx.scale(scale, scale) 을 먼저 적용한다.
// 무늬는 시드 고정 난수로 그려서 미리보기와 최종 인화본이 완전히 같은 그림이 된다.
import { HYOHAENG_SCHOOL_INFO } from '../data/hyohaengContent';
import {
  LAYOUT_GEOMETRIES,
  type CustomTextMeta,
  type FrameTheme,
  type FrameThemeId,
  type LayoutType,
  type PhotoFilterId,
  type PhotoFilterOption,
} from '../types/photobooth';

type Ctx = CanvasRenderingContext2D;

// ───────────────────────── 테마·필터 목록 ─────────────────────────
export const FRAME_THEMES: FrameTheme[] = [
  {
    id: 'hyohaeng-royal',
    name: '효행 네이비 & 골드',
    badge: '졸업장 에디션',
    description: '금박 테두리와 월계수, 졸업장처럼 품격 있는 클래식 프레임',
    previewBg: '#141B45',
    previewAccent: '#F2C14E',
    textColor: '#F7E3A1',
    subTextColor: '#C9CFEA',
    slotBorderColor: '#E7C56A',
    fontStyle: 'serif',
  },
  {
    id: 'iris-dream',
    name: '꽃창포 드림',
    badge: '교화 에디션',
    description: '교화 꽃창포가 피어난 라벤더 파스텔 프레임',
    previewBg: '#E9DEFF',
    previewAccent: '#7B4FC9',
    textColor: '#4B2A99',
    subTextColor: '#7A5FB5',
    slotBorderColor: '#FFFFFF',
    fontStyle: 'serif',
  },
  {
    id: 'winter-1231',
    name: '12.31 윈터 스노우',
    badge: '연말 한정판',
    description: '2026년 마지막 날, 눈 내리는 밤하늘과 새해 불꽃',
    previewBg: '#1B3470',
    previewAccent: '#BFE3FF',
    textColor: '#FFFFFF',
    subTextColor: '#CFE4FF',
    slotBorderColor: '#EAF5FF',
    fontStyle: 'sans',
  },
  {
    id: 'chalkboard-memory',
    name: '6학년 칠판',
    badge: '교실 추억',
    description: '나무 테두리 칠판에 분필로 쓴 우리 반 낙서',
    previewBg: '#2B5647',
    previewAccent: '#FFE27A',
    textColor: '#FFFFFF',
    subTextColor: '#FFE9A6',
    slotBorderColor: '#F4F1E6',
    fontStyle: 'handwriting',
  },
  {
    id: 'y2k-highteen',
    name: 'Y2K 하이틴',
    badge: '포꾸 에디션',
    description: '체크무늬와 반짝이, 탑로더 감성 하이틴 프레임',
    previewBg: '#FFC6E2',
    previewAccent: '#FF3D9A',
    textColor: '#E0218A',
    subTextColor: '#7B4FC9',
    slotBorderColor: '#FFFFFF',
    fontStyle: 'display',
  },
  {
    id: 'bamboo-eagle',
    name: '대나무 & 독수리',
    badge: '교목·교조 에디션',
    description: '푸른 대나무 숲 위로 날아오르는 효행 독수리',
    previewBg: '#CFEFDD',
    previewAccent: '#1F7A52',
    textColor: '#14432F',
    subTextColor: '#2E7D5B',
    slotBorderColor: '#FFFFFF',
    fontStyle: 'display',
  },
];

export const PHOTO_FILTERS: PhotoFilterOption[] = [
  { id: 'original', name: '원본', description: '찍은 그대로 선명하게', cssFilter: 'none' },
  {
    id: 'soft-glow',
    name: '뽀샤시',
    description: '화사하고 부드러운 인생네컷 기본 보정',
    cssFilter: 'brightness(1.08) contrast(0.95) saturate(1.1)',
  },
  {
    id: 'warm-film',
    name: '따뜻한 필름',
    description: '노을빛이 감도는 필름 카메라 감성',
    cssFilter: 'sepia(0.26) saturate(1.22) contrast(1.05) brightness(1.03)',
  },
  {
    id: 'winter-cool',
    name: '겨울 쿨톤',
    description: '12월의 맑고 투명한 공기 느낌',
    cssFilter: 'saturate(0.92) brightness(1.07) contrast(1.04) hue-rotate(-8deg)',
  },
  {
    id: 'retro-mono',
    name: '졸업앨범 흑백',
    description: '오래 간직하고 싶은 흑백 앨범 사진',
    cssFilter: 'grayscale(1) contrast(1.14) brightness(1.05)',
  },
];

export function getFrameThemeById(id: FrameThemeId): FrameTheme {
  return FRAME_THEMES.find((t) => t.id === id) ?? FRAME_THEMES[0];
}

export function getPhotoFilterById(id: PhotoFilterId): PhotoFilterOption {
  return PHOTO_FILTERS.find((f) => f.id === id) ?? PHOTO_FILTERS[0];
}

// ───────────────────────── 폰트 ─────────────────────────
const FALLBACK = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const FONT_FAMILIES: Record<FrameTheme['fontStyle'], string> = {
  serif: `"Gowun Batang", "AppleMyungjo", "Nanum Myeongjo", serif, ${FALLBACK}`,
  handwriting: `"Gaegu", "Jua", ${FALLBACK}`,
  display: `"Jua", ${FALLBACK}`,
  sans: FALLBACK,
};
const SANS = FALLBACK;
const MONO = `"SF Mono", "Menlo", "Consolas", "Courier New", monospace`;

/** 테마의 대표 글꼴 CSS font-family 문자열 (합성 엔진이 폰트 선로딩에 사용) */
export function getThemeFontFamily(themeId: FrameThemeId): string {
  return FONT_FAMILIES[getFrameThemeById(themeId).fontStyle];
}

/** 테마가 쓰는 웹폰트 이름 (document.fonts.load 용) */
export function getThemeWebFontNames(themeId: FrameThemeId): string[] {
  const style = getFrameThemeById(themeId).fontStyle;
  const primary = style === 'serif' ? 'Gowun Batang' : style === 'handwriting' ? 'Gaegu' : style === 'display' ? 'Jua' : 'Pretendard';
  return primary === 'Pretendard' ? ['Pretendard'] : [primary, 'Pretendard'];
}

// ───────────────────────── 공용 드로잉 유틸 ─────────────────────────

/** 시드 고정 난수 (미리보기와 인화본의 무늬를 동일하게 유지) */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 둥근 사각형 경로 (ctx.roundRect 미지원 사파리 대응) */
export function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

function sparklePath(ctx: Ctx, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath();
}

function starPath(ctx: Ctx, cx: number, cy: number, r: number, spikes = 5, inner = 0.45, rot = -Math.PI / 2): void {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = rot + (i * Math.PI) / spikes;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function heartPath(ctx: Ctx, cx: number, cy: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + 0.95 * s);
  ctx.bezierCurveTo(cx - 0.25 * s, cy + 0.72 * s, cx - s, cy + 0.3 * s, cx - s, cy - 0.3 * s);
  ctx.bezierCurveTo(cx - s, cy - 0.68 * s, cx - 0.72 * s, cy - 0.9 * s, cx - 0.45 * s, cy - 0.9 * s);
  ctx.bezierCurveTo(cx - 0.24 * s, cy - 0.9 * s, cx - 0.08 * s, cy - 0.78 * s, cx, cy - 0.6 * s);
  ctx.bezierCurveTo(cx + 0.08 * s, cy - 0.78 * s, cx + 0.24 * s, cy - 0.9 * s, cx + 0.45 * s, cy - 0.9 * s);
  ctx.bezierCurveTo(cx + 0.72 * s, cy - 0.9 * s, cx + s, cy - 0.68 * s, cx + s, cy - 0.3 * s);
  ctx.bezierCurveTo(cx + s, cy + 0.3 * s, cx + 0.25 * s, cy + 0.72 * s, cx, cy + 0.95 * s);
  ctx.closePath();
}

/** 눈꽃 결정 한 송이 */
function drawSnowflake(ctx: Ctx, cx: number, cy: number, r: number, rot: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.2, r * 0.1);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.58);
    ctx.lineTo(-r * 0.26, -r * 0.82);
    ctx.moveTo(0, -r * 0.58);
    ctx.lineTo(r * 0.26, -r * 0.82);
    if (r > 20) {
      ctx.moveTo(0, -r * 0.3);
      ctx.lineTo(-r * 0.18, -r * 0.46);
      ctx.moveTo(0, -r * 0.3);
      ctx.lineTo(r * 0.18, -r * 0.46);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// 꽃창포 꽃잎 경로 (스티커와 같은 모양, 중심 0,0 기준 약 ±58px)
const IRIS_PARTS: { d: string; key: 'dark' | 'deep' | 'gold' | 'light' | 'pale' }[] = [
  { d: 'M0 0C-30 -6 -42 18 -30 38C-14 34 -4 18 0 0Z', key: 'dark' },
  { d: 'M0 0C30 -6 42 18 30 38C14 34 4 18 0 0Z', key: 'dark' },
  { d: 'M0 0C-15 14 -13 40 0 50C13 40 15 14 0 0Z', key: 'deep' },
  { d: 'M0 6C-4 14 -4 24 0 30C4 24 4 14 0 6Z', key: 'gold' },
  { d: 'M-8 6C-16 8 -22 16 -22 24C-16 20 -10 14 -8 6Z', key: 'gold' },
  { d: 'M8 6C16 8 22 16 22 24C16 20 10 14 8 6Z', key: 'gold' },
  { d: 'M0 2C-24 -10 -26 -40 -9 -52C-1 -36 2 -16 0 2Z', key: 'light' },
  { d: 'M0 2C24 -10 26 -40 9 -52C1 -36 -2 -16 0 2Z', key: 'light' },
  { d: 'M0 4C-12 -18 -8 -48 0 -58C8 -48 12 -18 0 4Z', key: 'pale' },
];
const IRIS_COLORS = { dark: '#6A3CC2', deep: '#5A2FB0', gold: '#FFD84D', light: '#A98BEF', pale: '#C3ADF7' };
let irisPathCache: { path: Path2D; key: keyof typeof IRIS_COLORS }[] | null = null;

/** 꽃창포 한 송이 (mono 지정 시 단색 실루엣) */
function drawIris(ctx: Ctx, cx: number, cy: number, s: number, rotDeg: number, alpha = 1, mono?: string): void {
  if (!irisPathCache) irisPathCache = IRIS_PARTS.map((p) => ({ path: new Path2D(p.d), key: p.key }));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.scale(s, s);
  ctx.globalAlpha *= alpha;
  for (const part of irisPathCache) {
    if (mono && part.key === 'gold') continue;
    ctx.fillStyle = mono ?? IRIS_COLORS[part.key];
    ctx.fill(part.path);
  }
  ctx.restore();
}

/** 꽃창포 줄기 + 칼 모양 잎 (꽃 아래로 length 만큼) */
function drawIrisStem(ctx: Ctx, cx: number, cy: number, s: number, rotDeg: number, length: number, alpha = 1): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = '#3BA877';
  ctx.lineWidth = 7 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 30 * s);
  ctx.lineTo(0, length);
  ctx.stroke();
  ctx.fillStyle = '#5CC596';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 3 * s, length);
    ctx.quadraticCurveTo(dir * 34 * s, length * 0.55, dir * 52 * s, length * 0.22);
    ctx.quadraticCurveTo(dir * 16 * s, length * 0.6, -dir * 3 * s, length);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// 날개를 활짝 편 독수리 실루엣 (가로 약 200, 중심 0,0)
const EAGLE_D =
  'M0 -6C-8 -20 -34 -34 -100 -26C-78 -20 -62 -12 -50 -2C-66 -4 -80 0 -92 8C-70 8 -52 12 -36 20C-24 24 -14 30 -8 38L-14 58L0 50L14 58L8 38C14 30 24 24 36 20C52 12 70 8 92 8C80 0 66 -4 50 -2C62 -12 78 -20 100 -26C34 -34 8 -20 0 -6Z';
let eaglePathCache: Path2D | null = null;

function drawEagle(ctx: Ctx, cx: number, cy: number, s: number, rotDeg: number, color: string, alpha = 1): void {
  if (!eaglePathCache) eaglePathCache = new Path2D(EAGLE_D);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.scale(s, s);
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.fill(eaglePathCache);
  // 머리
  ctx.beginPath();
  ctx.arc(0, -10, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 금박 그라데이션 */
function goldGradient(ctx: Ctx, x0: number, y0: number, x1: number, y1: number): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#B8892B');
  g.addColorStop(0.18, '#F7E08A');
  g.addColorStop(0.36, '#D9A93A');
  g.addColorStop(0.55, '#FFF1B0');
  g.addColorStop(0.74, '#CF9B2E');
  g.addColorStop(1, '#F3D676');
  return g;
}

/** 월계수 가지 (start→end 각도로 휘어지는 잎 줄기) */
function drawLaurel(ctx: Ctx, cx: number, cy: number, radius: number, dir: 1 | -1, color: string | CanvasGradient): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const from = Math.PI * 0.62;
  const to = Math.PI * 1.36;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const a = from + ((to - from) * i) / 20;
    const x = cx + dir * Math.cos(a) * radius * -1;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const leaves = 7;
  for (let i = 0; i < leaves; i++) {
    const a = from + ((to - from) * (i + 0.6)) / leaves;
    const x = cx + dir * Math.cos(a) * radius * -1;
    const y = cy + Math.sin(a) * radius;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(x, y);
      // 접선 방향 + 좌우로 벌어진 잎
      const tangent = Math.atan2(Math.cos(a) * radius, dir * Math.sin(a) * radius);
      ctx.rotate(tangent + side * 0.75);
      ctx.beginPath();
      ctx.ellipse(radius * 0.17, 0, radius * 0.17, radius * 0.065, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** 대나무 줄기 (마디 포함) */
function drawBambooStalk(ctx: Ctx, x: number, y0: number, y1: number, w: number, rand: () => number, light: string, dark: string): number[] {
  const nodes: number[] = [];
  let y = y0 - rand() * 120;
  while (y < y1) {
    const seg = 150 + rand() * 90;
    const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, dark);
    g.addColorStop(0.35, light);
    g.addColorStop(0.6, light);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    roundRectPath(ctx, x - w / 2, y + 3, w, seg - 6, w * 0.28);
    ctx.fill();
    // 마디 테
    ctx.fillStyle = dark;
    roundRectPath(ctx, x - w / 2 - 3, y - 4, w + 6, 8, 4);
    ctx.fill();
    // 하이라이트
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    roundRectPath(ctx, x - w * 0.22, y + 16, w * 0.14, seg - 32, w * 0.07);
    ctx.fill();
    nodes.push(y);
    y += seg;
  }
  return nodes;
}

/** 대나무 잎 한 장 */
function drawBambooLeaf(ctx: Ctx, x: number, y: number, len: number, angle: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -len * 0.2, len, 0);
  ctx.quadraticCurveTo(len * 0.45, len * 0.14, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ═════════════════════════ 테마별 배경 ═════════════════════════

type Geo = (typeof LAYOUT_GEOMETRIES)[LayoutType];

// ① 효행 네이비 & 골드
function drawRoyal(ctx: Ctx, g: Geo, rand: () => number): void {
  const { width: W, height: H } = g;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0C1230');
  bg.addColorStop(0.45, '#1B2658');
  bg.addColorStop(1, '#0C1230');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 위쪽 은은한 조명
  const glow = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, W * 0.9);
  glow.addColorStop(0, 'rgba(110,130,230,0.38)');
  glow.addColorStop(1, 'rgba(110,130,230,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, W);

  // 다이아 격자 무늬 (졸업장 바탕 문양)
  ctx.save();
  ctx.strokeStyle = 'rgba(242,193,78,0.07)';
  ctx.lineWidth = 1.5;
  const step = 56;
  ctx.beginPath();
  for (let d = -H; d < W + H; d += step) {
    ctx.moveTo(d, 0);
    ctx.lineTo(d + H, H);
    ctx.moveTo(d, 0);
    ctx.lineTo(d - H, H);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(242,193,78,0.16)';
  for (let y = 0; y < H; y += step / 2) {
    const offset = Math.round(y / (step / 2)) % 2 === 0 ? 0 : step / 2;
    for (let x = offset; x < W; x += step) {
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  }
  ctx.restore();

  // 금박 이중 테두리
  const gold = goldGradient(ctx, 0, 0, W, H);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.lineWidth = 1.8;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // 모서리 장식
  ctx.fillStyle = gold;
  const corners: [number, number, number, number][] = [
    [22, 22, 1, 1],
    [W - 22, 22, -1, 1],
    [22, H - 22, 1, -1],
    [W - 22, H - 22, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.fillStyle = '#0C1230';
    ctx.fillRect(-6, -6, 46, 46);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI / 2);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = gold;
    sparklePath(ctx, 14, 14, 11);
    ctx.fill();
    ctx.restore();
  }

  // 헤더 월계수 + 별
  const hy = g.headerHeight * 0.56;
  const lr = g.headerHeight * 0.3;
  drawLaurel(ctx, 64 + lr, hy, lr, 1, gold);
  drawLaurel(ctx, W - 64 - lr, hy, lr, -1, gold);
  ctx.fillStyle = gold;
  starPath(ctx, 64 + lr, hy, lr * 0.3);
  ctx.fill();
  starPath(ctx, W - 64 - lr, hy, lr * 0.3);
  ctx.fill();

  // 가장자리 금가루
  for (let i = 0; i < 46; i++) {
    const left = rand() < 0.5;
    const x = left ? 44 + rand() * 30 : W - 74 + rand() * 30;
    const y = g.headerHeight + rand() * (g.footerY - g.headerHeight);
    const r = 2 + rand() * 5;
    ctx.globalAlpha = 0.35 + rand() * 0.55;
    sparklePath(ctx, x, y, r);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 푸터 독수리 워터마크
  drawEagle(ctx, W / 2, g.footerY + g.footerHeight * 0.5, W / 300, 0, '#F2C14E', 0.07);
}

// ② 꽃창포 드림
function drawIrisDream(ctx: Ctx, g: Geo, rand: () => number): void {
  const { width: W, height: H } = g;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#E6DAFF');
  bg.addColorStop(0.45, '#F6E4F6');
  bg.addColorStop(0.8, '#FFF1E6');
  bg.addColorStop(1, '#EADFFF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 몽환적인 빛망울
  for (let i = 0; i < 34; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 40 + rand() * 130;
    const tint = rand() < 0.5 ? '255,255,255' : rand() < 0.5 ? '201,176,255' : '255,196,224';
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(${tint},0.5)`);
    rg.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 푸터 워터마크 꽃창포
  drawIris(ctx, W * 0.5, g.footerY + g.footerHeight * 0.52, W / 300, 0, 0.1, '#7B4FC9');

  // 헤더 양옆 꽃창포
  const hs = g.headerHeight / 210;
  drawIrisStem(ctx, 92, g.headerHeight * 0.52, hs, 8, g.headerHeight * 0.6);
  drawIris(ctx, 92, g.headerHeight * 0.52, hs, -8);
  drawIris(ctx, 40, g.headerHeight * 0.8, hs * 0.62, -30, 0.9);
  drawIrisStem(ctx, W - 92, g.headerHeight * 0.52, hs, -8, g.headerHeight * 0.6);
  drawIris(ctx, W - 92, g.headerHeight * 0.52, hs, 8);
  drawIris(ctx, W - 40, g.headerHeight * 0.8, hs * 0.62, 30, 0.9);

  // 사진 뒤에서 살짝 고개를 내미는 꽃창포 (컷 사이 틈 양옆)
  const rowYs = Array.from(new Set(g.slots.map((s) => s.y + s.height))).sort((a, b) => a - b);
  rowYs.forEach((ry, i) => {
    const left = i % 2 === 0;
    const x = left ? 44 : W - 44;
    const s = 0.78 + rand() * 0.2;
    drawIrisStem(ctx, x, ry - 30, s, left ? 14 : -14, 150);
    drawIris(ctx, x, ry - 30, s, left ? -16 : 16);
    drawIris(ctx, left ? W - 40 : 40, ry - 250 - rand() * 120, 0.5, left ? 24 : -24, 0.75);
  });

  // 흩날리는 꽃잎
  for (let i = 0; i < 46; i++) {
    const x = rand() * W;
    const y = rand() * H;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.globalAlpha = 0.22 + rand() * 0.3;
    ctx.fillStyle = rand() < 0.6 ? '#A98BEF' : '#F5A9CF';
    ctx.beginPath();
    ctx.ellipse(0, 0, 6 + rand() * 9, 3 + rand() * 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 반짝이
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 40; i++) {
    ctx.globalAlpha = 0.6 + rand() * 0.4;
    sparklePath(ctx, rand() * W, rand() * H, 4 + rand() * 12);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 둥근 이중 테두리
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 7;
  roundRectPath(ctx, 18, 18, W - 36, H - 36, 44);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(123,79,201,0.45)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, 30, 30, W - 60, H - 60, 34);
  ctx.stroke();
}

// ③ 12.31 윈터 스노우
function drawWinter(ctx: Ctx, g: Geo, rand: () => number): void {
  const { width: W, height: H } = g;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#081433');
  bg.addColorStop(0.4, '#14306B');
  bg.addColorStop(0.8, '#2E5AA6');
  bg.addColorStop(1, '#4F7FC4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 오로라
  const auroras: [number, number, number, string][] = [
    [W * 0.2, g.headerHeight * 0.4, W * 0.7, '120,255,214'],
    [W * 0.85, g.headerHeight * 1.2, W * 0.6, '176,140,255'],
    [W * 0.5, H * 0.5, W * 0.8, '110,190,255'],
  ];
  for (const [x, y, r, c] of auroras) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(${c},0.24)`);
    rg.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 새해 불꽃 (헤더 양옆)
  const fireworks: [number, number, number, string][] = [
    [W * 0.09, g.headerHeight * 0.42, g.headerHeight * 0.3, '#FFD86B'],
    [W * 0.91, g.headerHeight * 0.36, g.headerHeight * 0.26, '#FF9EC7'],
    [W * 0.17, g.headerHeight * 0.82, g.headerHeight * 0.14, '#9BE7FF'],
    [W * 0.84, g.headerHeight * 0.84, g.headerHeight * 0.15, '#FFD86B'],
  ];
  ctx.lineCap = 'round';
  for (const [x, y, r, color] of fireworks) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = Math.max(2, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36);
      ctx.lineTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, Math.max(2, r * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 눈 언덕 (푸터 바닥)
  const hills: [number, number, string][] = [
    [0.8, 46, 'rgba(255,255,255,0.10)'],
    [0.88, 34, 'rgba(255,255,255,0.14)'],
    [0.95, 24, 'rgba(255,255,255,0.2)'],
  ];
  hills.forEach(([ratio, amp, color], i) => {
    const baseY = g.footerY + g.footerHeight * ratio;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, baseY);
    for (let x = 0; x <= W; x += 20) {
      ctx.lineTo(x, baseY + Math.sin((x / W) * Math.PI * (2.2 + i * 0.7) + i * 1.7) * amp * 0.5);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  });

  // 흩날리는 눈
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 260; i++) {
    const r = 1.2 + rand() * rand() * 7;
    ctx.globalAlpha = 0.25 + rand() * 0.65;
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 눈꽃 결정 (가장자리·틈에 집중)
  ctx.strokeStyle = '#FFFFFF';
  for (let i = 0; i < 34; i++) {
    const edge = rand();
    const x = edge < 0.4 ? 14 + rand() * 62 : edge < 0.8 ? W - 76 + rand() * 62 : rand() * W;
    const y = rand() * H;
    ctx.globalAlpha = 0.45 + rand() * 0.5;
    drawSnowflake(ctx, x, y, 12 + rand() * 26, rand() * Math.PI);
  }
  // 헤더·푸터 큰 눈꽃
  ctx.globalAlpha = 0.5;
  drawSnowflake(ctx, W * 0.26, g.headerHeight * 0.2, g.headerHeight * 0.1, 0.3);
  drawSnowflake(ctx, W * 0.75, g.headerHeight * 0.16, g.headerHeight * 0.08, 0.1);
  ctx.globalAlpha = 0.16;
  drawSnowflake(ctx, W * 0.5, g.footerY + g.footerHeight * 0.45, g.footerHeight * 0.42, 0);
  ctx.globalAlpha = 1;

  // 세로 여백의 카운트다운 문구
  ctx.save();
  ctx.fillStyle = 'rgba(234,245,255,0.5)';
  ctx.font = `700 20px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const side = 'GOODBYE 2026  ✦  HELLO 2027  ✦  HAPPY NEW YEAR  ✦  12 · 31';
  const midY = (g.headerHeight + g.footerY) / 2;
  ctx.translate(W - 21, midY);
  ctx.rotate(Math.PI / 2);
  drawSpacedText(ctx, side, 0, 0, 5);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(234,245,255,0.5)';
  ctx.font = `700 20px ${SANS}`;
  ctx.textBaseline = 'middle';
  ctx.translate(21, midY);
  ctx.rotate(-Math.PI / 2);
  drawSpacedText(ctx, side, 0, 0, 5);
  ctx.restore();

  // 얼음 테두리
  ctx.strokeStyle = 'rgba(234,245,255,0.55)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, 40, 14, W - 80, H - 28, 26);
  ctx.stroke();
}

// ④ 6학년 칠판
function drawChalkboard(ctx: Ctx, g: Geo, rand: () => number): void {
  const { width: W, height: H } = g;
  const B = 34; // 나무 테두리 두께

  // 나무 테두리
  const wood = ctx.createLinearGradient(0, 0, W, 0);
  wood.addColorStop(0, '#8E5A2C');
  wood.addColorStop(0.5, '#C08A4E');
  wood.addColorStop(1, '#8E5A2C');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, W, H);
  // 나뭇결
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const vertical = rand() < 0.75;
    ctx.strokeStyle = rand() < 0.5 ? 'rgba(74,42,14,0.22)' : 'rgba(255,224,170,0.16)';
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    if (vertical) {
      const x = rand() < 0.5 ? rand() * B : W - rand() * B;
      const y = rand() * H;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 4, y + 120 + rand() * 500);
    } else {
      const y = rand() < 0.5 ? rand() * B : H - rand() * B;
      const x = rand() * W;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 120 + rand() * 400, y + (rand() - 0.5) * 4);
    }
    ctx.stroke();
  }
  // 테두리 입체감
  ctx.strokeStyle = 'rgba(255,230,180,0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // 칠판 면
  const board = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.max(W, H) * 0.75);
  board.addColorStop(0, '#356B5A');
  board.addColorStop(1, '#234539');
  ctx.fillStyle = board;
  ctx.fillRect(B, B, W - B * 2, H - B * 2);

  ctx.save();
  ctx.beginPath();
  ctx.rect(B, B, W - B * 2, H - B * 2);
  ctx.clip();

  // 지우개로 지운 자국
  for (let i = 0; i < 26; i++) {
    ctx.save();
    ctx.translate(rand() * W, rand() * H);
    ctx.rotate((rand() - 0.5) * 0.5);
    ctx.fillStyle = `rgba(255,255,255,${0.018 + rand() * 0.03})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 160 + rand() * 300, 30 + rand() * 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // 분필 가루
  ctx.fillStyle = '#FFFFFF';
  const dust = Math.round((W * H) / 2600);
  for (let i = 0; i < dust; i++) {
    ctx.globalAlpha = 0.03 + rand() * 0.09;
    const s = 1 + rand() * 2.4;
    ctx.fillRect(rand() * W, rand() * H, s, s);
  }
  ctx.globalAlpha = 1;
  // 안쪽 그림자
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 10;
  ctx.strokeRect(B, B, W - B * 2, H - B * 2);
  ctx.restore();

  // 분필 낙서 (여백·틈)
  const chalkColors = ['#FFFFFF', '#FFE27A', '#FFB8CC', '#A8E6FF'];
  const doodle = (kind: number, x: number, y: number, s: number, rot: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = chalkColors[kind % chalkColors.length];
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 분필 특유의 거친 선: 같은 도형을 살짝 어긋나게 두 번
    for (let pass = 0; pass < 2; pass++) {
      const o = pass * 1.6;
      switch (kind % 6) {
        case 0:
          starPath(ctx, o, o, s);
          break;
        case 1:
          heartPath(ctx, o, o, s * 0.9);
          break;
        case 2: {
          // 해
          ctx.beginPath();
          ctx.arc(o, o, s * 0.5, 0, Math.PI * 2);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            ctx.moveTo(o + Math.cos(a) * s * 0.7, o + Math.sin(a) * s * 0.7);
            ctx.lineTo(o + Math.cos(a) * s, o + Math.sin(a) * s);
          }
          break;
        }
        case 3: {
          // 스마일
          ctx.beginPath();
          ctx.arc(o, o, s * 0.85, 0, Math.PI * 2);
          ctx.moveTo(o - s * 0.3, o - s * 0.2);
          ctx.lineTo(o - s * 0.3, o - s * 0.05);
          ctx.moveTo(o + s * 0.3, o - s * 0.2);
          ctx.lineTo(o + s * 0.3, o - s * 0.05);
          ctx.moveTo(o - s * 0.4, o + s * 0.25);
          ctx.quadraticCurveTo(o, o + s * 0.62, o + s * 0.4, o + s * 0.25);
          break;
        }
        case 4: {
          // 음표
          ctx.beginPath();
          ctx.ellipse(o - s * 0.3, o + s * 0.6, s * 0.3, s * 0.22, -0.4, 0, Math.PI * 2);
          ctx.moveTo(o - s * 0.02, o + s * 0.55);
          ctx.lineTo(o - s * 0.02, o - s * 0.8);
          ctx.quadraticCurveTo(o + s * 0.5, o - s * 0.6, o + s * 0.45, o - s * 0.1);
          break;
        }
        default: {
          // 소용돌이
          ctx.beginPath();
          for (let t = 0; t < 40; t++) {
            const a = t * 0.42;
            const r = (t / 40) * s;
            const px = o + Math.cos(a) * r;
            const py = o + Math.sin(a) * r;
            if (t === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        }
      }
      ctx.stroke();
      ctx.globalAlpha = 0.35;
    }
    ctx.restore();
  };

  // 헤더 양옆
  doodle(0, 90, g.headerHeight * 0.36, 26, -0.2);
  doodle(1, 150, g.headerHeight * 0.74, 17, 0.2);
  doodle(2, W - 100, g.headerHeight * 0.38, 28, 0);
  doodle(4, W - 160, g.headerHeight * 0.76, 18, 0.1);
  // 사진 옆 좁은 여백
  const marginL = (g.slots[0].x + B) / 2;
  for (let i = 0; i < 10; i++) {
    const left = i % 2 === 0;
    const y = g.headerHeight + 80 + ((g.footerY - g.headerHeight - 160) * i) / 9;
    doodle(i + 1, left ? marginL + 2 : W - marginL - 2, y + (rand() - 0.5) * 60, 11 + rand() * 5, (rand() - 0.5) * 0.6);
  }
  // 푸터 귀퉁이
  doodle(3, W - 92, g.footerY + g.footerHeight * 0.2, 22, 0.1);
  doodle(0, 92, g.footerY + g.footerHeight * 0.2, 20, 0.3);

  // 분필 받침 위의 분필 조각 + 지우개 (아래 나무 테두리 위, 가운데)
  const trayY = H - B;
  const chalks: [number, number, string][] = [
    [W * 0.4, 54, '#FFFFFF'],
    [W * 0.4 + 66, 40, '#FFB8CC'],
    [W * 0.4 + 116, 46, '#FFE27A'],
  ];
  for (const [x, len, color] of chalks) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    roundRectPath(ctx, x + 2, trayY - 10, len, 12, 5);
    ctx.fill();
    ctx.fillStyle = color;
    roundRectPath(ctx, x, trayY - 13, len, 12, 5);
    ctx.fill();
  }
  const ex = W * 0.4 + 184;
  ctx.fillStyle = '#5B3A1E';
  roundRectPath(ctx, ex, trayY - 24, 78, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#E9E2D2';
  roundRectPath(ctx, ex, trayY - 13, 78, 12, 3);
  ctx.fill();
}

// ⑤ Y2K 하이틴
function drawY2k(ctx: Ctx, g: Geo, rand: () => number): void {
  const { width: W, height: H } = g;
  ctx.fillStyle = '#FFF0F8';
  ctx.fillRect(0, 0, W, H);

  // 깅엄 체크
  const cell = 44;
  ctx.fillStyle = 'rgba(255,120,186,0.34)';
  for (let x = 0; x < W; x += cell * 2) ctx.fillRect(x, 0, cell, H);
  for (let y = 0; y < H; y += cell * 2) ctx.fillRect(0, y, W, cell);

  // 홀로그램 오버레이
  const holo = ctx.createLinearGradient(0, 0, W, H);
  holo.addColorStop(0, 'rgba(184,166,255,0.5)');
  holo.addColorStop(0.3, 'rgba(155,231,255,0.32)');
  holo.addColorStop(0.6, 'rgba(255,179,222,0.3)');
  holo.addColorStop(1, 'rgba(255,236,150,0.42)');
  ctx.fillStyle = holo;
  ctx.fillRect(0, 0, W, H);

  // 위·아래 체커보드 띠
  const ck = 16;
  for (const top of [0, H - ck * 2]) {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col * ck < W; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#1C1C28' : '#FFFFFF';
        ctx.fillRect(col * ck, top + row * ck, ck, ck);
      }
    }
  }

  // 핫핑크 테두리
  ctx.strokeStyle = '#FF3D9A';
  ctx.lineWidth = 6;
  ctx.strokeRect(13, ck * 2 + 11, W - 26, H - ck * 4 - 22);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 9]);
  ctx.strokeRect(24, ck * 2 + 22, W - 48, H - ck * 4 - 44);
  ctx.setLineDash([]);

  // 반짝이·하트·별 (가장자리와 틈)
  const palette = ['#FF3D9A', '#FFFFFF', '#FFD84D', '#9B77E8', '#3DB8F5'];
  for (let i = 0; i < 70; i++) {
    const zone = rand();
    const x = zone < 0.42 ? 34 + rand() * 34 : zone < 0.84 ? W - 68 + rand() * 34 : rand() * W;
    const y = ck * 2 + 30 + rand() * (H - ck * 4 - 60);
    const r = 7 + rand() * 15;
    const color = palette[Math.floor(rand() * palette.length)];
    const kind = rand();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rand() - 0.5) * 0.8);
    ctx.fillStyle = color;
    ctx.strokeStyle = color === '#FFFFFF' ? '#FF3D9A' : '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    if (kind < 0.45) sparklePath(ctx, 0, 0, r);
    else if (kind < 0.75) heartPath(ctx, 0, 0, r * 0.7);
    else starPath(ctx, 0, 0, r * 0.9);
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  // 헤더 양옆 큰 크롬 별
  const bigStars: [number, number, number, number][] = [
    [96, g.headerHeight * 0.56, g.headerHeight * 0.2, -0.25],
    [W - 96, g.headerHeight * 0.56, g.headerHeight * 0.2, 0.25],
  ];
  for (const [x, y, r, rot] of bigStars) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const cg = ctx.createLinearGradient(0, -r, 0, r);
    cg.addColorStop(0, '#FFFFFF');
    cg.addColorStop(0.45, '#C9B8FF');
    cg.addColorStop(0.55, '#7B6BE0');
    cg.addColorStop(1, '#E8E0FF');
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#3A2A8C';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    starPath(ctx, 0, 0, r, 5, 0.5);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    sparklePath(ctx, -r * 0.3, -r * 0.3, r * 0.22);
    ctx.fill();
    ctx.restore();
  }
}

// ⑥ 대나무 & 독수리
function drawBambooEagle(ctx: Ctx, g: Geo, rand: () => number): void {
  const { width: W, height: H } = g;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#F4FCF2');
  bg.addColorStop(0.5, '#D6F2E1');
  bg.addColorStop(1, '#B4E2C8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 아침 해
  const sunX = W * 0.8;
  const sunY = g.headerHeight * 0.42;
  const sun = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, g.headerHeight * 1.1);
  sun.addColorStop(0, 'rgba(255,236,150,0.95)');
  sun.addColorStop(0.22, 'rgba(255,236,150,0.5)');
  sun.addColorStop(1, 'rgba(255,236,150,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, g.headerHeight * 1.6);
  ctx.fillStyle = 'rgba(255,225,120,0.9)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, g.headerHeight * 0.17, 0, Math.PI * 2);
  ctx.fill();

  // 푸터 먼 산 능선
  const ridges: [number, string, number][] = [
    [0.42, 'rgba(46,125,91,0.14)', 60],
    [0.62, 'rgba(46,125,91,0.18)', 44],
    [0.82, 'rgba(31,94,69,0.2)', 30],
  ];
  ridges.forEach(([ratio, color, amp], i) => {
    const baseY = g.footerY + g.footerHeight * ratio;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, baseY);
    for (let x = 0; x <= W; x += 16) {
      const y = baseY - Math.abs(Math.sin((x / W) * Math.PI * (2.4 + i) + i * 2.1)) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  });

  // 옅은 뒤쪽 대나무 (원근감)
  ctx.globalAlpha = 0.35;
  drawBambooStalk(ctx, 66, 0, H, 14, rand, '#9ADBB6', '#6FC497');
  drawBambooStalk(ctx, W - 66, 0, H, 14, rand, '#9ADBB6', '#6FC497');
  ctx.globalAlpha = 1;

  // 양옆 대나무 줄기 + 잎
  const leafColors = ['#1F7A52', '#2E9E6B', '#45B985'];
  for (const side of [-1, 1] as const) {
    const x = side === -1 ? 26 : W - 26;
    const nodes = drawBambooStalk(ctx, x, 0, H, 30, rand, '#6FD49C', '#23875A');
    for (const ny of nodes) {
      if (rand() < 0.3) continue;
      const count = 2 + Math.floor(rand() * 3);
      for (let i = 0; i < count; i++) {
        const base = side === -1 ? 0 : Math.PI;
        const angle = base + (side === -1 ? 1 : -1) * (-0.75 + i * 0.5 + (rand() - 0.5) * 0.3);
        drawBambooLeaf(ctx, x + side * -8, ny, 46 + rand() * 30, angle, leafColors[Math.floor(rand() * 3)]);
      }
    }
  }

  // 헤더로 드리운 잎 가지
  for (const side of [-1, 1] as const) {
    const ox = side === -1 ? 44 : W - 44;
    for (let i = 0; i < 7; i++) {
      const base = side === -1 ? 0 : Math.PI;
      const angle = base + (side === -1 ? 1 : -1) * (-0.2 + i * 0.22);
      drawBambooLeaf(ctx, ox, 8 + i * 6, g.headerHeight * (0.32 + rand() * 0.22), angle, leafColors[i % 3]);
    }
  }

  // 날아오르는 독수리
  drawEagle(ctx, W * 0.17, g.headerHeight * 0.6, g.headerHeight / 300, -10, '#1F5E45', 0.9);
  drawEagle(ctx, W * 0.9, g.headerHeight * 0.86, g.headerHeight / 700, 8, '#1F5E45', 0.55);
  drawEagle(ctx, W * 0.5, g.footerY + g.footerHeight * 0.5, W / 280, 0, '#1F5E45', 0.07);

  // 위·아래 얇은 선
  ctx.strokeStyle = 'rgba(31,94,69,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(60, 14);
  ctx.lineTo(W - 60, 14);
  ctx.moveTo(60, H - 14);
  ctx.lineTo(W - 60, H - 14);
  ctx.stroke();
}

/**
 * 프레임 배경 드로잉 (사진 슬롯 아래에 깔리는 층)
 * - ctx 는 원본 좌표계 기준. 미리보기 축소는 호출 전에 ctx.scale 로 처리한다.
 */
export function drawFrameBackground(ctx: CanvasRenderingContext2D, themeId: FrameThemeId, layout: LayoutType): void {
  const g = LAYOUT_GEOMETRIES[layout];
  const seedBase = FRAME_THEMES.findIndex((t) => t.id === themeId) + 1;
  const rand = createSeededRandom(seedBase * 7919 + (layout === 'strip-4' ? 31 : 97));

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, g.width, g.height);
  ctx.clip();
  switch (themeId) {
    case 'iris-dream':
      drawIrisDream(ctx, g, rand);
      break;
    case 'winter-1231':
      drawWinter(ctx, g, rand);
      break;
    case 'chalkboard-memory':
      drawChalkboard(ctx, g, rand);
      break;
    case 'y2k-highteen':
      drawY2k(ctx, g, rand);
      break;
    case 'bamboo-eagle':
      drawBambooEagle(ctx, g, rand);
      break;
    case 'hyohaeng-royal':
    default:
      drawRoyal(ctx, g, rand);
      break;
  }
  ctx.restore();
}

// ═════════════════════════ 헤더 · 푸터 텍스트 ═════════════════════════

/** 자간을 넣어 글자를 한 자씩 그린다 (ctx.letterSpacing 미지원 브라우저 대응, 가운데 정렬) */
function drawSpacedText(ctx: Ctx, text: string, cx: number, y: number, spacing: number): void {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  let x = cx - total / 2;
  chars.forEach((c, i) => {
    ctx.fillText(c, x, y);
    x += widths[i] + spacing;
  });
  ctx.textAlign = prevAlign;
}

function spacedWidth(ctx: Ctx, text: string, spacing: number): number {
  const chars = [...text];
  return chars.reduce((a, c) => a + ctx.measureText(c).width, 0) + spacing * Math.max(0, chars.length - 1);
}

/** 최대 폭에 맞게 글자 크기를 줄여 ctx.font 를 설정하고 최종 크기를 반환 */
function fitFont(ctx: Ctx, text: string, maxWidth: number, weight: number | string, size: number, family: string, minSize = 14): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (s > minSize && ctx.measureText(text).width > maxWidth) {
    s -= Math.max(1, Math.round(s * 0.04));
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

/** 공백 기준으로 가장 균형 잡힌 두 줄로 나눈다 (공백이 없으면 글자 수 절반) */
function splitTwoLines(text: string): [string, string] {
  const chars = [...text];
  const mid = chars.length / 2;
  let best = -1;
  chars.forEach((c, i) => {
    if (c === ' ' && (best === -1 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  });
  if (best === -1) best = Math.ceil(mid);
  return [chars.slice(0, best).join('').trim(), chars.slice(best).join('').trim()];
}

function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 실제 인화지 느낌의 바코드 (흰 라벨 위 검은 막대, 시리얼 기반 고정 패턴) */
function drawBarcode(ctx: Ctx, x: number, y: number, w: number, h: number, seedText: string): void {
  // 라벨
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.restore();

  const rand = createSeededRandom(hashString(seedText));
  const padX = w * 0.06;
  const padY = h * 0.14;
  const unit = Math.max(2, w / 150);
  ctx.fillStyle = '#15171F';
  let cx = x + padX;
  const endX = x + w - padX;
  // 시작 가드
  for (const bw of [1, 1, 2]) {
    ctx.fillRect(cx, y + padY * 0.6, unit * bw, h - padY * 1.2);
    cx += unit * (bw + 1);
  }
  while (cx < endX - unit * 9) {
    const bw = 1 + Math.floor(rand() * 4);
    const gap = 1 + Math.floor(rand() * 3);
    ctx.fillRect(cx, y + padY, unit * bw, h - padY * 2);
    cx += unit * (bw + gap);
  }
  // 끝 가드
  cx = endX - unit * 6;
  for (const bw of [2, 1, 1]) {
    ctx.fillRect(cx, y + padY * 0.6, unit * bw, h - padY * 1.2);
    cx += unit * (bw + 1);
  }
}

interface TextStyle {
  title: string | CanvasGradient;
  sub: string;
  accent: string;
  /** 제목 외곽선 (Y2K 스티커 글씨 등) */
  titleStroke?: string;
  /** 글자 뒤 번짐 그림자 */
  glow?: string;
  stampColor: string;
}

/**
 * 프레임 헤더(학교명·날짜·회차)와 푸터(학급·이름, 타임캡슐 한 줄, 바코드·시리얼, 교훈, 행운 스탬프) 드로잉
 * - 사진 슬롯을 그린 뒤 호출한다. ctx 는 원본 좌표계 기준.
 */
export function drawFrameHeaderAndFooter(
  ctx: CanvasRenderingContext2D,
  themeId: FrameThemeId,
  layout: LayoutType,
  meta: CustomTextMeta
): void {
  const g = LAYOUT_GEOMETRIES[layout];
  const theme = getFrameThemeById(themeId);
  const family = FONT_FAMILIES[theme.fontStyle];
  const W = g.width;
  const hh = g.headerHeight;
  const fy = g.footerY;
  const fh = g.footerHeight;
  const mx = g.slots[0].x; // 좌우 여백 = 사진 슬롯 시작 위치
  const u = layout === 'grid-2x2' ? 1.25 : 1; // 가로가 넓은 2×2 형은 글자를 조금 키운다
  const info = HYOHAENG_SCHOOL_INFO;
  // 고운바탕·개구·주아는 굵기 종류가 적어 700 고정이 가장 안정적
  const titleWeight = theme.fontStyle === 'sans' ? 800 : theme.fontStyle === 'display' ? 400 : 700;

  const style: TextStyle = {
    title: theme.textColor,
    sub: theme.subTextColor,
    accent: theme.previewAccent,
    stampColor: '#D93A4A',
  };
  if (themeId === 'hyohaeng-royal') {
    style.title = goldGradient(ctx, W * 0.2, 0, W * 0.8, hh);
    style.stampColor = '#F2C14E';
  } else if (themeId === 'winter-1231') {
    style.glow = 'rgba(150,210,255,0.9)';
    style.stampColor = '#FFE27A';
  } else if (themeId === 'chalkboard-memory') {
    style.stampColor = '#FFB8CC';
  } else if (themeId === 'y2k-highteen') {
    style.titleStroke = '#FFFFFF';
    style.stampColor = '#FF3D9A';
  } else if (themeId === 'iris-dream') {
    style.stampColor = '#C2408F';
  } else if (themeId === 'bamboo-eagle') {
    style.stampColor = '#C2452F';
  }

  const edition = (meta.editionLabel || info.defaultEdition).trim();
  const className = (meta.className || '').trim();
  const names = (meta.participantNames || '').trim();
  const message = (meta.capsuleMessage || '').trim();
  const fortune = (meta.fortuneStamp || '').trim();

  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';

  // ── Y2K: 글자가 체크무늬에 묻히지 않도록 라벨 스티커 판을 먼저 깐다
  if (themeId === 'y2k-highteen') {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.strokeStyle = '#FF3D9A';
    ctx.lineWidth = 4;
    // 제목 라벨 + 그 위에 걸친 작은 알약 라벨(영문·날짜)
    roundRectPath(ctx, W * 0.2, hh * 0.4, W * 0.6, hh * 0.5, 34);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, W * 0.25, hh * 0.3 - hh * 0.105 * 1.25, W * 0.5, hh * 0.105 * 1.9, hh * 0.1);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, mx - 22, fy + fh * 0.05, W - (mx - 22) * 2, fh * 0.85, 30);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ───────── 헤더 ─────────
  const smallSize = Math.round(hh * 0.105);
  const smallText = `${info.schoolNameEn.replace(' SCHOOL', '')} · ${info.graduationDate}`;
  ctx.font = `700 ${smallSize}px ${SANS}`;
  let spacing = smallSize * 0.22;
  const smallMax = themeId === 'y2k-highteen' ? W * 0.44 : W * 0.56;
  if (spacedWidth(ctx, smallText, spacing) > smallMax) spacing = Math.max(0, spacing - (spacedWidth(ctx, smallText, spacing) - smallMax) / smallText.length);
  ctx.fillStyle = style.sub;
  const smallY = hh * 0.3;
  drawSpacedText(ctx, smallText, W / 2, smallY, spacing);

  // 작은 줄 양옆 장식선
  const sw = spacedWidth(ctx, smallText, spacing);
  ctx.strokeStyle = style.sub;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - sw / 2 - 18, smallY - smallSize * 0.34);
  ctx.lineTo(W / 2 - sw / 2 - 18 - W * 0.035, smallY - smallSize * 0.34);
  ctx.moveTo(W / 2 + sw / 2 + 18, smallY - smallSize * 0.34);
  ctx.lineTo(W / 2 + sw / 2 + 18 + W * 0.035, smallY - smallSize * 0.34);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 큰 제목: "효행초등학교 제10회 졸업식"
  const titleText = `${info.schoolName} ${edition}`;
  const titleSize = fitFont(ctx, titleText, W * 0.57, titleWeight, Math.round(hh * 0.36), family, 28);
  const titleY = hh * 0.74 - (Math.round(hh * 0.36) - titleSize) * 0.3;
  if (style.glow) {
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = 26;
  }
  if (themeId === 'hyohaeng-royal') {
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
  }
  if (style.titleStroke) {
    ctx.strokeStyle = style.titleStroke;
    ctx.lineWidth = titleSize * 0.16;
    ctx.strokeText(titleText, W / 2, titleY);
  }
  ctx.fillStyle = style.title;
  ctx.fillText(titleText, W / 2, titleY);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  if (themeId === 'chalkboard-memory') {
    // 분필 밑줄
    const tw = ctx.measureText(titleText).width;
    ctx.strokeStyle = '#FFE27A';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(W / 2 - tw / 2, titleY + 18);
    ctx.quadraticCurveTo(W / 2, titleY + 28, W / 2 + tw / 2, titleY + 16);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // ───────── 푸터 1행: 학급 · 이름 ─────────
  const contentW = W - mx * 2;
  const nameLine = [className, names].filter(Boolean).join('  ·  ') || '효행초 6학년 졸업생';
  const nameSize = fitFont(ctx, nameLine, contentW * 0.92, titleWeight, Math.round(56 * u), family, 26);
  const nameY = fy + fh * 0.215;
  if (style.glow) {
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = 18;
  }
  if (style.titleStroke) {
    ctx.strokeStyle = style.titleStroke;
    ctx.lineWidth = nameSize * 0.14;
    ctx.strokeText(nameLine, W / 2, nameY);
  }
  ctx.fillStyle = style.title;
  ctx.fillText(nameLine, W / 2, nameY);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;

  // ───────── 푸터 2행: 타임캡슐 한 줄 편지 ─────────
  if (message) {
    const quoted = `“ ${message} ”`;
    const msgFamily = theme.fontStyle === 'sans' ? FONT_FAMILIES.serif : family;
    const msgWeight = theme.fontStyle === 'display' ? 400 : 700;
    const baseSize = Math.round(38 * u);
    const minOneLine = Math.round(29 * u);
    ctx.fillStyle = style.sub;
    ctx.font = `${msgWeight} ${baseSize}px ${msgFamily}`;
    const oneLineSize = fitFont(ctx, quoted, contentW * 0.96, msgWeight, baseSize, msgFamily, minOneLine);
    if (ctx.measureText(quoted).width <= contentW * 0.96) {
      ctx.font = `${msgWeight} ${oneLineSize}px ${msgFamily}`;
      ctx.fillText(quoted, W / 2, fy + fh * 0.4);
    } else {
      // 너무 긴 문구는 두 줄로
      const [l1, l2] = splitTwoLines(message);
      const longer = ctx.measureText(l1).width > ctx.measureText(l2).width ? `“ ${l1}` : `${l2} ”`;
      const twoSize = fitFont(ctx, longer, contentW * 0.96, msgWeight, Math.round(32 * u), msgFamily, 16);
      ctx.font = `${msgWeight} ${twoSize}px ${msgFamily}`;
      ctx.fillText(`“ ${l1}`, W / 2, fy + fh * 0.355);
      ctx.fillText(`${l2} ”`, W / 2, fy + fh * 0.355 + twoSize * 1.22);
    }
  }

  // 구분선 (가운데 작은 장식)
  const divY = fy + fh * 0.53;
  ctx.strokeStyle = style.sub;
  ctx.fillStyle = style.sub;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mx, divY);
  ctx.lineTo(W / 2 - 22, divY);
  ctx.moveTo(W / 2 + 22, divY);
  ctx.lineTo(W - mx, divY);
  ctx.stroke();
  ctx.globalAlpha = 0.9;
  sparklePath(ctx, W / 2, divY, 11);
  ctx.fill();
  ctx.globalAlpha = 1;

  // ───────── 푸터 3행 왼쪽: 바코드 + 시리얼 ─────────
  const serialNo = String(hashString(`${className}|${names}|${message}`) % 10000).padStart(4, '0');
  const serial = `${info.serialPrefix}-${serialNo}`;
  const bcW = Math.round(330 * u);
  const bcH = Math.round(fh * 0.21);
  const bcY = fy + fh * 0.575;
  drawBarcode(ctx, mx, bcY, bcW, bcH, serial);
  ctx.textAlign = 'left';
  ctx.fillStyle = style.sub;
  const serialSize = fitFont(ctx, serial, bcW, 700, Math.round(19 * u), MONO, 10);
  ctx.font = `700 ${serialSize}px ${MONO}`;
  ctx.fillText(serial, mx + 2, fy + fh * 0.875);

  // ───────── 푸터 3행 오른쪽: 교훈 (+ 선택: 행운 스탬프) ─────────
  const rightX = W - mx;
  const rightMax = contentW - bcW - 40 * u;
  ctx.textAlign = 'right';
  if (fortune) {
    // 행운 스탬프 (도장처럼 살짝 기울여 찍기)
    // 구분선(0.53)과 맨 아래 교훈 줄 사이에 위아래 여백이 고르게 남도록 배치한다.
    // 2×2형은 가로가 넓어 기울기에 따른 모서리 처짐이 크므로, 더 납작하게·덜 기울여서 교훈과 떼어 놓는다.
    const isGrid = layout === 'grid-2x2';
    const stampW = Math.min(rightMax, (isGrid ? 300 : 320) * u);
    const stampH = fh * (isGrid ? 0.168 : 0.178);
    const tiltDeg = isGrid ? -3 : -4;
    const scx = rightX - stampW / 2 - 6;
    const scy = fy + fh * (isGrid ? 0.652 : 0.658);
    ctx.save();
    ctx.translate(scx, scy);
    ctx.rotate((tiltDeg * Math.PI) / 180);
    ctx.strokeStyle = style.stampColor;
    ctx.fillStyle = style.stampColor;
    ctx.globalAlpha = 0.14;
    roundRectPath(ctx, -stampW / 2, -stampH / 2, stampW, stampH, 16);
    ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 4.5;
    roundRectPath(ctx, -stampW / 2, -stampH / 2, stampW, stampH, 16);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, -stampW / 2 + 8, -stampH / 2 + 8, stampW - 16, stampH - 16, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `800 ${Math.round(stampH * 0.2)}px ${SANS}`;
    drawSpacedText(ctx, '2027 중학교 행운 부적', 0, -stampH * 0.12, 1.6 * u);
    const fortuneSize = fitFont(ctx, fortune, stampW - 48, 800, Math.round(stampH * 0.36), SANS, 14);
    ctx.font = `800 ${fortuneSize}px ${SANS}`;
    ctx.fillText(fortune, 0, stampH * 0.31);
    ctx.restore();

    ctx.textAlign = 'right';
    ctx.fillStyle = style.sub;
    const mottoSize = fitFont(ctx, info.motto, rightMax, titleWeight, Math.round(22 * u), family, 14);
    ctx.font = `${titleWeight} ${mottoSize}px ${family}`;
    ctx.fillText(info.motto, rightX, fy + fh * 0.885);
  } else {
    ctx.fillStyle = style.title;
    const mottoSize = fitFont(ctx, info.motto, rightMax, titleWeight, Math.round(31 * u), family, 16);
    ctx.font = `${titleWeight} ${mottoSize}px ${family}`;
    ctx.fillText(info.motto, rightX, fy + fh * 0.69);

    ctx.fillStyle = style.sub;
    const en = info.schoolNameEn;
    ctx.font = `700 ${Math.round(17 * u)}px ${SANS}`;
    const enSpacing = 2.4 * u;
    const enW = spacedWidth(ctx, en, enSpacing);
    drawSpacedText(ctx, en, rightX - enW / 2, fy + fh * 0.785, enSpacing);

    ctx.font = `700 ${Math.round(17 * u)}px ${SANS}`;
    const dateLine = `${info.graduationDate}  GRADUATION DAY`;
    const dW = spacedWidth(ctx, dateLine, enSpacing);
    ctx.globalAlpha = 0.8;
    drawSpacedText(ctx, dateLine, rightX - dW / 2, fy + fh * 0.875, enSpacing);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}
