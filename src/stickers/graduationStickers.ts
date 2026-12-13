// 효행초등학교 졸업네컷 — 커스텀 SVG 졸업 스티커 28종 + 마법 자동 꾸미기
// - 모든 스티커는 외부 이미지·웹폰트 없이 SVG 도형 + 시스템 한글 폰트만 사용 (Canvas drawImage 안전)
// - 글자는 textLength 로 폭을 고정해 기기별 폰트가 달라도 배지 밖으로 넘치지 않음
// - 각 스티커는 "칼선 스티커" 느낌의 흰 테두리 + 은은한 그림자를 자동으로 가짐
import { LAYOUT_GEOMETRIES } from '../types/photobooth';
import type {
  LayoutType,
  PlacedSticker,
  ShootMode,
  StickerAsset,
  StickerCategory,
} from '../types/photobooth';

export const STICKER_CATEGORIES: { id: StickerCategory; label: string; emoji: string }[] = [
  { id: 'hyohaeng', label: '효행초 상징', emoji: '🦅' },
  { id: 'graduation', label: '졸업 필수템', emoji: '🎓' },
  { id: 'message', label: '말풍선·감사', emoji: '💬' },
  { id: 'deco', label: '포꾸 파츠', emoji: '🎀' },
];

// ───────────────────────── 공통 색상 ─────────────────────────
const NAVY = '#1B2550';
const NAVY_DEEP = '#0F1638';
const GOLD = '#F5B921';
const GOLD_DEEP = '#C98A00';
const GOLD_LIGHT = '#FFE58A';
const RED = '#E5484D';
const PINK = '#F2668B';
const PURPLE = '#7B4FC9';
const PURPLE_LIGHT = '#A98BEF';
const GREEN = '#2E9E6B';
const GREEN_DEEP = '#1F7A52';
const CREAM = '#FFF8E7';

// ───────────────────────── SVG 조립 헬퍼 ─────────────────────────
// 시스템 한글 폰트 스택 (SVG 이미지 안에서는 웹폰트를 못 쓰므로 OS 기본 폰트만 지정)
const FONT =
  "font-family=\"'Apple SD Gothic Neo','Pretendard','Noto Sans KR','Malgun Gothic','맑은 고딕',sans-serif\"";

const n = (v: number) => Math.round(v * 100) / 100;

/** 글자 폭 추정 (em 단위). textLength 고정용이라 약간의 오차는 자동 보정됨 */
function estimateTextWidth(text: string, size: number): number {
  let em = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (ch === ' ') em += 0.3;
    else if (code >= 0xac00 && code <= 0xd7a3) em += 1;
    else if (/[0-9]/.test(ch)) em += 0.62;
    else if (/[A-Z]/.test(ch)) em += 0.7;
    else if (/[a-z]/.test(ch)) em += 0.56;
    else if (/[.,·:!']/.test(ch)) em += 0.34;
    else if (/[?]/.test(ch)) em += 0.56;
    else em += 0.9;
  }
  return em * size;
}

interface TextOpts {
  weight?: number;
  /** 글자 외곽선 색 (지정 시 외곽선 글자를 먼저 깔고 그 위에 채움 글자를 올림) */
  stroke?: string;
  strokeWidth?: number;
  /** 회전 각도 (글자 중심 기준) */
  rotate?: number;
  /** 추가 자간 (px) */
  spacing?: number;
  opacity?: number;
}

/** 가운데 정렬 한글 텍스트 (폭 고정) */
function T(text: string, x: number, y: number, size: number, fill: string, o: TextOpts = {}): string {
  const width = n(estimateTextWidth(text, size) + (o.spacing ?? 0) * Math.max(0, [...text].length - 1));
  const base =
    `x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${o.weight ?? 900}" ${FONT} ` +
    `text-anchor="middle" textLength="${width}" lengthAdjust="spacingAndGlyphs"`;
  const tf = o.rotate ? ` transform="rotate(${o.rotate} ${n(x)} ${n(y - size * 0.35)})"` : '';
  const op = o.opacity !== undefined ? ` opacity="${o.opacity}"` : '';
  let out = '';
  if (o.stroke) {
    out += `<text ${base}${tf}${op} fill="${o.stroke}" stroke="${o.stroke}" stroke-width="${o.strokeWidth ?? 6}" stroke-linejoin="round">${text}</text>`;
  }
  out += `<text ${base}${tf}${op} fill="${fill}">${text}</text>`;
  return out;
}

/** 5각(또는 n각) 별 polygon points */
function starPoints(cx: number, cy: number, outer: number, inner: number, spikes = 5, rotDeg = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((rotDeg + (i * 180) / spikes) * Math.PI) / 180;
    pts.push(`${n(cx + Math.cos(a) * r)},${n(cy + Math.sin(a) * r)}`);
  }
  return pts.join(' ');
}
const star = (cx: number, cy: number, r: number, attrs: string) =>
  `<polygon points="${starPoints(cx, cy, r, r * 0.45)}" ${attrs}/>`;

/** 타원형 뾰족 폭발(만화 효과) polygon points */
function burstPoints(cx: number, cy: number, rx: number, ry: number, spikes: number, innerRatio: number): string {
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const k = i % 2 === 0 ? 1 : innerRatio;
    const a = (-90 + (i * 180) / spikes) * (Math.PI / 180);
    pts.push(`${n(cx + Math.cos(a) * rx * k)},${n(cy + Math.sin(a) * ry * k)}`);
  }
  return pts.join(' ');
}

/** 물결(스캘럽) 테두리 원 path — 실링 스탬프·로제트용 */
function scallopPath(cx: number, cy: number, r: number, bumps: number, depth: number): string {
  let d = '';
  for (let i = 0; i <= bumps; i++) {
    const a = (i / bumps) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) {
      d += `M${n(x)} ${n(y)}`;
    } else {
      const am = ((i - 0.5) / bumps) * Math.PI * 2 - Math.PI / 2;
      d += `Q${n(cx + Math.cos(am) * (r + depth))} ${n(cy + Math.sin(am) * (r + depth))} ${n(x)} ${n(y)}`;
    }
  }
  return d + 'Z';
}

// 정규화 하트 (가로 -1~1, 세로 -0.9~0.95)
const HEART_D =
  'M0 0.95C-0.25 0.72 -1 0.3 -1 -0.3C-1 -0.68 -0.72 -0.9 -0.45 -0.9C-0.24 -0.9 -0.08 -0.78 0 -0.6C0.08 -0.78 0.24 -0.9 0.45 -0.9C0.72 -0.9 1 -0.68 1 -0.3C1 0.3 0.25 0.72 0 0.95Z';
const heart = (cx: number, cy: number, s: number, attrs: string) =>
  `<path d="${HEART_D}" transform="translate(${cx} ${cy}) scale(${s})" ${attrs}/>`;
/** 칼선 실루엣용 하트 (scale 안에서 테두리 굵기가 함께 커지지 않도록 역보정) */
const heartSil = (cx: number, cy: number, s: number) => heart(cx, cy, s, `stroke-width="${n(12 / s)}"`);

/** 4갈래 반짝이 path */
const sparkD = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`;
/** 통통한 4갈래 반짝이 path (중심이 덜 파인 버전) */
const sparkFatD = (cx: number, cy: number, r: number) => {
  const k = r * 0.22;
  return `M${cx} ${cy - r}Q${cx + k} ${cy - k} ${cx + r} ${cy}Q${cx + k} ${cy + k} ${cx} ${cy + r}Q${cx - k} ${cy + k} ${cx - r} ${cy}Q${cx - k} ${cy - k} ${cx} ${cy - r}Z`;
};

/** 꽃창포 한 송이 (위로 선 꽃잎 3장 + 아래로 늘어진 꽃잎 3장 + 노란 무늬) */
function irisFlower(cx: number, cy: number, s: number, rot = 0, dark = '#6A3CC2', light = PURPLE_LIGHT): string {
  return (
    `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s})">` +
    // 아래로 늘어진 꽃잎(외화피)
    `<path d="M0 0C-30 -6 -42 18 -30 38C-14 34 -4 18 0 0Z" fill="${dark}"/>` +
    `<path d="M0 0C30 -6 42 18 30 38C14 34 4 18 0 0Z" fill="${dark}"/>` +
    `<path d="M0 0C-15 14 -13 40 0 50C13 40 15 14 0 0Z" fill="#5A2FB0"/>` +
    // 노란 무늬
    `<path d="M0 6C-4 14 -4 24 0 30C4 24 4 14 0 6Z" fill="#FFD84D"/>` +
    `<path d="M-8 6C-16 8 -22 16 -22 24C-16 20 -10 14 -8 6Z" fill="#FFD84D"/>` +
    `<path d="M8 6C16 8 22 16 22 24C16 20 10 14 8 6Z" fill="#FFD84D"/>` +
    // 위로 선 꽃잎(내화피)
    `<path d="M0 2C-24 -10 -26 -40 -9 -52C-1 -36 2 -16 0 2Z" fill="${light}"/>` +
    `<path d="M0 2C24 -10 26 -40 9 -52C1 -36 -2 -16 0 2Z" fill="${light}"/>` +
    `<path d="M0 4C-12 -18 -8 -48 0 -58C8 -48 12 -18 0 4Z" fill="#C3ADF7"/>` +
    `<path d="M0 -6C-3 -22 -2 -38 0 -48" stroke="#8E6BE0" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
    `</g>`
  );
}

/** 장미 느낌의 둥근 꽃 */
function rose(cx: number, cy: number, r: number, fill: string, dark: string): string {
  return (
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>` +
    `<path d="M${n(cx - r * 0.55)} ${n(cy + r * 0.1)}Q${n(cx - r * 0.2)} ${n(cy - r * 0.8)} ${n(cx + r * 0.5)} ${n(cy - r * 0.15)}` +
    `Q${n(cx + r * 0.2)} ${n(cy + r * 0.7)} ${n(cx - r * 0.2)} ${n(cy + r * 0.2)}Q${n(cx - r * 0.1)} ${n(cy - r * 0.25)} ${n(cx + r * 0.15)} ${n(cy - r * 0.05)}"` +
    ` stroke="${dark}" stroke-width="${n(Math.max(2, r * 0.12))}" fill="none" stroke-linecap="round"/>`
  );
}

/** 데이지 느낌의 꽃 */
function daisy(cx: number, cy: number, r: number, petal = '#FFFFFF', center = '#FFC93C'): string {
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += `<ellipse cx="${cx}" cy="${n(cy - r * 0.58)}" rx="${n(r * 0.3)}" ry="${n(r * 0.46)}" fill="${petal}" stroke="#E8DCC8" stroke-width="1" transform="rotate(${i * 45} ${cx} ${cy})"/>`;
  }
  return out + `<circle cx="${cx}" cy="${cy}" r="${n(r * 0.32)}" fill="${center}"/>`;
}

const mirror = (w: number, inner: string) => `<g transform="translate(${w} 0) scale(-1 1)">${inner}</g>`;

/** 금박 선형 그라데이션 정의 */
const goldGrad = (id: string) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GOLD_LIGHT}"/><stop offset="0.45" stop-color="${GOLD}"/><stop offset="1" stop-color="#E09A00"/></linearGradient>`;

// ───────────────────────── 스티커 정의 구조 ─────────────────────────
interface StickerDef {
  id: string;
  name: string;
  category: StickerCategory;
  w: number;
  h: number;
  /** 프레임 가로 대비 기본 너비 비율 */
  ratio: number;
  /** 흰 칼선 테두리를 만들 실루엣 도형들 (fill/stroke 지정 없이 작성) */
  sil: string;
  /** 실제 일러스트 */
  art: string;
  /** 좌우 반전 허용 여부 (글자가 들어간 스티커는 false — 뒤집으면 글씨가 거꾸로 보임) */
  flippable?: boolean;
}

// SVG id 충돌 방지: 일러스트 안의 `ID_` 접두어를 스티커별 고유 접두어로 치환
const withIds = (id: string, markup: string) => markup.split('ID_').join(`${id}-`);

function buildSvg(def: StickerDef, withOutline: boolean): string {
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${def.w} ${def.h}" width="${def.w * 3}" height="${def.h * 3}">`;
  const outline = withOutline
    ? // 그림자 → 흰 칼선 순서로 실루엣을 두 번 깔아 스티커 느낌을 만든다
      `<g transform="translate(0 4)" fill="#1B2550" stroke="#1B2550" stroke-width="12" stroke-linejoin="round" stroke-linecap="round" opacity="0.16">${def.sil}</g>` +
      `<g fill="#FFFFFF" stroke="#FFFFFF" stroke-width="12" stroke-linejoin="round" stroke-linecap="round">${def.sil}</g>`
    : '';
  return withIds(def.id, `${open}${outline}${def.art}</svg>`);
}

const toDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

// ═════════════════════════ 1. 효행초 상징 ═════════════════════════

// 학사모 쓴 아기 독수리 (교조)
const eagleGrad: StickerDef = {
  id: 'eagle-grad',
  name: '학사모 쓴 효행 독수리',
  category: 'hyohaeng',
  w: 200,
  h: 220,
  ratio: 0.22,
  sil:
    `<ellipse cx="100" cy="152" rx="54" ry="50"/><circle cx="100" cy="94" r="47"/>` +
    `<polygon points="100,20 162,45 100,70 38,45"/>` +
    `<path d="M52 132Q16 150 30 190Q52 182 60 162Z"/><path d="M148 132Q184 150 170 190Q148 182 140 162Z"/>` +
    `<rect x="146" y="46" width="14" height="46" rx="6"/>` +
    `<ellipse cx="82" cy="202" rx="15" ry="8"/><ellipse cx="118" cy="202" rx="15" ry="8"/>`,
  art:
    `<defs><radialGradient id="ID_body" cx="0.4" cy="0.3" r="0.8"><stop offset="0" stop-color="#9A6233"/><stop offset="1" stop-color="#6B4120"/></radialGradient>${goldGrad('ID_gold')}</defs>` +
    // 날개
    `<path d="M52 132Q16 150 30 190Q52 182 60 162Z" fill="#573317"/><path d="M40 160Q44 172 36 184" stroke="#7A4B26" stroke-width="3" fill="none" stroke-linecap="round"/>` +
    `<path d="M148 132Q184 150 170 190Q148 182 140 162Z" fill="#573317"/><path d="M160 160Q156 172 164 184" stroke="#7A4B26" stroke-width="3" fill="none" stroke-linecap="round"/>` +
    // 발
    `<ellipse cx="82" cy="202" rx="13" ry="6.5" fill="${GOLD}"/><ellipse cx="118" cy="202" rx="13" ry="6.5" fill="${GOLD}"/>` +
    `<path d="M76 203v4M82 204v4M88 203v4M112 203v4M118 204v4M124 203v4" stroke="${GOLD_DEEP}" stroke-width="2" stroke-linecap="round"/>` +
    // 몸통 + 배 깃털
    `<ellipse cx="100" cy="152" rx="52" ry="48" fill="url(#ID_body)"/>` +
    `<ellipse cx="100" cy="166" rx="31" ry="29" fill="#F6E7C8"/>` +
    `<path d="M86 158q5 6 10 0M104 158q5 6 10 0M95 172q5 6 10 0M82 174q4 5 8 0M110 174q4 5 8 0" stroke="#D9BF8F" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
    // 머리 (흰머리수리)
    `<circle cx="100" cy="94" r="45" fill="#FFFDF7" stroke="#EADFC9" stroke-width="2"/>` +
    `<path d="M62 116q8 12 20 14M138 116q-8 12 -20 14" stroke="#EADFC9" stroke-width="2.5" fill="none" stroke-linecap="round"/>` +
    // 당당한 눈썹 + 눈 + 볼터치
    `<path d="M68 78L90 84M132 78L110 84" stroke="#6B4120" stroke-width="4.5" stroke-linecap="round"/>` +
    `<circle cx="81" cy="96" r="9" fill="#2A1B12"/><circle cx="119" cy="96" r="9" fill="#2A1B12"/>` +
    `<circle cx="84" cy="92.5" r="3.4" fill="#fff"/><circle cx="122" cy="92.5" r="3.4" fill="#fff"/>` +
    `<circle cx="78" cy="99" r="1.6" fill="#fff"/><circle cx="116" cy="99" r="1.6" fill="#fff"/>` +
    `<ellipse cx="66" cy="110" rx="9" ry="6" fill="#FFB3B3" opacity="0.7"/><ellipse cx="134" cy="110" rx="9" ry="6" fill="#FFB3B3" opacity="0.7"/>` +
    // 부리
    `<path d="M87 106Q100 98 113 106Q110 124 100 128Q90 124 87 106Z" fill="${GOLD}" stroke="${GOLD_DEEP}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M92 112Q100 116 108 112" stroke="${GOLD_DEEP}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
    // 학사모
    `<path d="M68 50V72Q100 86 132 72V50Z" fill="#263470"/>` +
    `<polygon points="100,20 162,45 100,70 38,45" fill="${NAVY}"/>` +
    `<polyline points="48,45 100,24 152,45" fill="none" stroke="#3D4E9A" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M100 45Q132 46 153 50V80" stroke="url(#ID_gold)" stroke-width="3.5" fill="none" stroke-linecap="round"/>` +
    `<circle cx="100" cy="45" r="5" fill="${GOLD}"/>` +
    `<path d="M147 78h12l2 14h-16z" fill="${GOLD}"/><path d="M150 82v9M153 82v9M156 82v9" stroke="${GOLD_DEEP}" stroke-width="1.3"/>`,
};

// 꽃창포 부케 (교화)
const irisBouquet: StickerDef = {
  id: 'iris-bouquet',
  name: '꽃창포 부케',
  category: 'hyohaeng',
  w: 200,
  h: 250,
  ratio: 0.2,
  sil:
    `<circle cx="100" cy="76" r="56"/><circle cx="54" cy="108" r="44"/><circle cx="146" cy="108" r="44"/>` +
    `<path d="M30 132L170 132L122 240L78 240Z"/>`,
  art:
    // 잎
    `<path d="M96 200Q66 150 24 136Q54 168 88 206Z" fill="${GREEN_DEEP}"/>` +
    `<path d="M104 200Q134 150 176 136Q146 168 112 206Z" fill="${GREEN}"/>` +
    `<path d="M100 196Q88 150 100 112Q112 150 100 196Z" fill="#45B985"/>` +
    // 줄기
    `<path d="M100 196L100 104M96 196Q78 160 60 136M104 196Q122 160 140 136" stroke="#2A8A5C" stroke-width="5" fill="none" stroke-linecap="round"/>` +
    `<path d="M92 204L84 238M100 206V242M108 204L116 238" stroke="#2A8A5C" stroke-width="5" stroke-linecap="round"/>` +
    // 꽃 3송이
    irisFlower(56, 110, 0.74, -22) +
    irisFlower(144, 110, 0.74, 22) +
    irisFlower(100, 78, 0.96, 0) +
    // 리본
    `<path d="M100 200C82 182 62 186 66 200C62 214 82 218 100 200Z" fill="#FFD3E0" stroke="${PINK}" stroke-width="2.5"/>` +
    `<path d="M100 200C118 182 138 186 134 200C138 214 118 218 100 200Z" fill="#FFD3E0" stroke="${PINK}" stroke-width="2.5"/>` +
    `<path d="M96 204L84 228L94 222L98 232L102 206Z" fill="#FFB8CC" stroke="${PINK}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M104 204L116 228L106 222L102 232L98 206Z" fill="#FFB8CC" stroke="${PINK}" stroke-width="2" stroke-linejoin="round"/>` +
    `<circle cx="100" cy="200" r="7" fill="${PINK}"/>`,
};

// 푸른 대나무 배지 (교목)
const bambooBadge: StickerDef = {
  id: 'bamboo-badge',
  name: '푸른 대나무 배지',
  category: 'hyohaeng',
  w: 200,
  h: 200,
  ratio: 0.18,
  sil: `<circle cx="100" cy="98" r="88"/><rect x="26" y="142" width="148" height="40" rx="12"/>`,
  art:
    `<defs><linearGradient id="ID_bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0FBF4"/><stop offset="1" stop-color="#BDE9D1"/></linearGradient>` +
    `<linearGradient id="ID_st" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3DBE82"/><stop offset="0.5" stop-color="#7BE0AC"/><stop offset="1" stop-color="#2A9A65"/></linearGradient></defs>` +
    `<circle cx="100" cy="98" r="86" fill="url(#ID_bg)" stroke="${GREEN_DEEP}" stroke-width="6"/>` +
    `<circle cx="100" cy="98" r="76" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 6" stroke-linecap="round"/>` +
    // 대나무 줄기 2대
    [0, 1, 2, 3]
      .map((i) => `<rect x="76" y="${28 + i * 31}" width="17" height="29" rx="5" fill="url(#ID_st)" stroke="${GREEN_DEEP}" stroke-width="2"/>`)
      .join('') +
    [0, 1, 2]
      .map((i) => `<rect x="108" y="${52 + i * 31}" width="13" height="29" rx="4" fill="url(#ID_st)" stroke="${GREEN_DEEP}" stroke-width="2"/>`)
      .join('') +
    // 잎
    `<path d="M93 58Q120 34 150 46Q124 64 93 58Z" fill="${GREEN}"/><path d="M93 58Q122 62 140 84Q112 82 93 58Z" fill="#45B985"/>` +
    `<path d="M76 88Q50 68 30 80Q52 96 76 88Z" fill="${GREEN}"/><path d="M76 90Q54 98 46 118Q68 112 76 90Z" fill="#45B985"/>` +
    `<path d="M121 84Q144 78 162 92Q140 100 121 84Z" fill="${GREEN_DEEP}"/>` +
    // 배너
    `<rect x="28" y="144" width="144" height="36" rx="10" fill="${GREEN_DEEP}"/>` +
    `<rect x="33" y="149" width="134" height="26" rx="7" fill="none" stroke="#9BE3BF" stroke-width="1.5"/>` +
    T('푸른 성장 쑥쑥', 100, 169.5, 19, '#FFFFFF'),
};

// 효행초 졸업생 명찰
const nameTag: StickerDef = {
  id: 'name-tag',
  name: '효행초 졸업생 명찰',
  category: 'hyohaeng',
  w: 260,
  h: 184,
  ratio: 0.26,
  sil: `<rect x="12" y="30" width="236" height="144" rx="18"/><rect x="108" y="8" width="44" height="30" rx="8"/>`,
  art:
    `<defs><clipPath id="ID_card"><rect x="14" y="32" width="232" height="140" rx="16"/></clipPath></defs>` +
    // 집게
    `<rect x="110" y="10" width="40" height="30" rx="7" fill="#C9CEDA" stroke="#8D95A8" stroke-width="2.5"/>` +
    `<rect x="120" y="17" width="20" height="8" rx="4" fill="#fff" stroke="#8D95A8" stroke-width="2"/>` +
    // 카드
    `<rect x="14" y="32" width="232" height="140" rx="16" fill="#FFFFFF"/>` +
    `<g clip-path="url(#ID_card)"><rect x="14" y="32" width="232" height="44" fill="${NAVY}"/><rect x="14" y="76" width="232" height="4" fill="${GOLD}"/>` +
    `<rect x="14" y="152" width="232" height="20" fill="#F1F3FA"/></g>` +
    `<rect x="14" y="32" width="232" height="140" rx="16" fill="none" stroke="${NAVY}" stroke-width="4"/>` +
    T('HYOHAENG ELEMENTARY', 130, 60, 13.5, GOLD_LIGHT, { weight: 800, spacing: 1.6 }) +
    T('효행초 졸업생', 130, 126, 34, NAVY) +
    star(40, 161, 6, `fill="${GOLD}"`) +
    star(220, 161, 6, `fill="${GOLD}"`) +
    T('2026. 12. 31. · 6학년', 130, 167, 13, '#5B6485', { weight: 700 }),
};

// 2026.12.31 기념 실링 스탬프
const stamp1231: StickerDef = {
  id: 'stamp-1231',
  name: '2026.12.31 기념 스탬프',
  category: 'hyohaeng',
  w: 200,
  h: 200,
  ratio: 0.19,
  sil: `<path d="${scallopPath(100, 100, 84, 18, 9)}"/>`,
  art:
    `<defs><radialGradient id="ID_wax" cx="0.38" cy="0.3" r="0.85"><stop offset="0" stop-color="#F0605E"/><stop offset="0.6" stop-color="#C9363C"/><stop offset="1" stop-color="#9E2330"/></radialGradient></defs>` +
    `<g transform="rotate(-8 100 100)">` +
    `<path d="${scallopPath(100, 100, 84, 18, 9)}" fill="url(#ID_wax)" stroke="#8E1F2B" stroke-width="2.5"/>` +
    `<circle cx="100" cy="100" r="72" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.92"/>` +
    `<circle cx="100" cy="100" r="66" fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-dasharray="2 5" stroke-linecap="round" opacity="0.85"/>` +
    star(62, 62, 6.5, 'fill="#FFE58A"') +
    star(138, 62, 6.5, 'fill="#FFE58A"') +
    T('2026', 100, 70, 21, '#FFE58A', { spacing: 2 }) +
    T('12.31', 100, 116, 43, '#FFFFFF') +
    `<path d="M52 126H148" stroke="#FFFFFF" stroke-width="2" opacity="0.8" stroke-linecap="round"/>` +
    T('효행초 졸업식', 100, 147, 15.5, '#FFFFFF', { weight: 800 }) +
    // 왁스 하이라이트
    `<path d="M40 70Q52 40 84 30" stroke="#FFFFFF" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.28"/>` +
    `</g>`,
};

// 제10회 졸업 금박 엠블럼
const emblem10th: StickerDef = {
  id: 'emblem-10th',
  name: '제10회 졸업 금박 엠블럼',
  category: 'hyohaeng',
  w: 200,
  h: 236,
  ratio: 0.19,
  sil:
    `<path d="${scallopPath(100, 94, 78, 16, 9)}"/>` +
    `<path d="M62 140L44 226L74 208L92 228L104 150Z"/><path d="M138 140L156 226L126 208L108 228L96 150Z"/>`,
  art:
    `<defs>${goldGrad('ID_gold')}<radialGradient id="ID_nv" cx="0.4" cy="0.3" r="0.9"><stop offset="0" stop-color="#2E3D86"/><stop offset="1" stop-color="${NAVY_DEEP}"/></radialGradient></defs>` +
    // 리본 꼬리
    `<path d="M62 140L44 226L74 208L92 228L104 150Z" fill="${NAVY}" stroke="${GOLD}" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="M138 140L156 226L126 208L108 228L96 150Z" fill="#263470" stroke="${GOLD}" stroke-width="3" stroke-linejoin="round"/>` +
    // 로제트
    `<path d="${scallopPath(100, 94, 78, 16, 9)}" fill="url(#ID_gold)" stroke="${GOLD_DEEP}" stroke-width="2.5"/>` +
    `<circle cx="100" cy="94" r="64" fill="#FFF6D6" stroke="${GOLD_DEEP}" stroke-width="2"/>` +
    `<circle cx="100" cy="94" r="57" fill="url(#ID_nv)"/>` +
    `<circle cx="100" cy="94" r="50" fill="none" stroke="${GOLD}" stroke-width="1.5" stroke-dasharray="1.5 5" stroke-linecap="round"/>` +
    star(100, 56, 7, `fill="${GOLD_LIGHT}"`) +
    star(80, 63, 4.5, `fill="${GOLD}"`) +
    star(120, 63, 4.5, `fill="${GOLD}"`) +
    T('제10회', 100, 100, 31, GOLD_LIGHT) +
    T('졸 업', 100, 130, 24, '#FFFFFF') +
    `<path d="M44 62Q58 30 90 22" stroke="#FFFFFF" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.5"/>`,
};

// 교훈 리본 배너
const mottoRibbon: StickerDef = {
  id: 'motto-ribbon',
  name: '교훈 리본 배너',
  category: 'hyohaeng',
  w: 320,
  h: 116,
  ratio: 0.34,
  sil:
    `<path d="M40 30Q160 8 280 30V80Q160 58 40 80Z"/>` +
    `<polygon points="12,48 58,42 58,96 12,102 28,75"/><polygon points="308,48 262,42 262,96 308,102 292,75"/>`,
  art:
    `<defs>${goldGrad('ID_gold')}</defs>` +
    `<polygon points="12,48 58,42 58,96 12,102 28,75" fill="#141B45"/><polygon points="308,48 262,42 262,96 308,102 292,75" fill="#141B45"/>` +
    `<polygon points="40,80 58,96 58,76" fill="#0A0F2B"/><polygon points="280,80 262,96 262,76" fill="#0A0F2B"/>` +
    `<path d="M40 30Q160 8 280 30V80Q160 58 40 80Z" fill="${NAVY}"/>` +
    `<path d="M46 37Q160 16 274 37M46 73Q160 52 274 73" stroke="url(#ID_gold)" stroke-width="2" fill="none"/>` +
    T('당당하게', 86, 63, 18, GOLD_LIGHT, { rotate: -6 }) +
    T('바르게', 160, 55, 18, '#FFFFFF') +
    T('조화롭게', 234, 63, 18, GOLD_LIGHT, { rotate: 6 }) +
    `<circle cx="127.5" cy="51.5" r="2.6" fill="${GOLD}"/><circle cx="192.5" cy="51.5" r="2.6" fill="${GOLD}"/>`,
};

// ═════════════════════════ 2. 졸업 필수템 ═════════════════════════

// 입체 학사모 (금색 태슬)
const gradCap: StickerDef = {
  id: 'grad-cap',
  name: '입체 학사모',
  category: 'graduation',
  w: 230,
  h: 196,
  ratio: 0.22,
  sil:
    `<polygon points="115,28 216,76 216,86 115,134 14,86 14,76"/>` +
    `<path d="M62 96V138Q115 168 168 138V96Z"/><rect x="174" y="92" width="22" height="92" rx="8"/>`,
  art:
    `<defs><linearGradient id="ID_top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34459A"/><stop offset="1" stop-color="#141B45"/></linearGradient>${goldGrad('ID_gold')}</defs>` +
    // 모자 몸통
    `<path d="M62 96V138Q115 168 168 138V96Z" fill="#202B63"/>` +
    `<path d="M62 126Q115 156 168 126" stroke="${GOLD}" stroke-width="3" fill="none" opacity="0.9"/>` +
    `<path d="M72 104V134" stroke="#3D4E9A" stroke-width="4" stroke-linecap="round" opacity="0.7"/>` +
    // 사각 판 (두께 + 윗면)
    `<path d="M14 76L115 124L216 76V86L115 134L14 86Z" fill="#0B1030"/>` +
    `<polygon points="115,28 216,76 115,124 14,76" fill="url(#ID_top)"/>` +
    `<polyline points="30,76 115,36 200,76" fill="none" stroke="#5567BD" stroke-width="2.5" stroke-linejoin="round" opacity="0.9"/>` +
    // 태슬
    `<path d="M115 76Q160 82 185 98V142" stroke="url(#ID_gold)" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<ellipse cx="115" cy="76" rx="10" ry="5.5" fill="${GOLD}" stroke="${GOLD_DEEP}" stroke-width="1.5"/>` +
    `<circle cx="185" cy="146" r="6.5" fill="${GOLD}" stroke="${GOLD_DEEP}" stroke-width="1.5"/>` +
    `<path d="M178 150H192L196 182H174Z" fill="url(#ID_gold)" stroke="${GOLD_DEEP}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<path d="M181 156L180 180M185 156V181M189 156L190 180" stroke="${GOLD_DEEP}" stroke-width="1.4"/>` +
    `<path d="${sparkD(40, 36, 13)}" fill="${GOLD}"/><path d="${sparkD(204, 34, 8)}" fill="${GOLD_LIGHT}"/>`,
};

// 빨간 리본 졸업장 두루마리
const diploma: StickerDef = {
  id: 'diploma',
  name: '졸업장 두루마리',
  category: 'graduation',
  w: 236,
  h: 180,
  ratio: 0.23,
  sil:
    `<g transform="rotate(-12 118 88)"><rect x="30" y="56" width="176" height="64" rx="14"/><ellipse cx="30" cy="88" rx="14" ry="33"/><ellipse cx="206" cy="88" rx="14" ry="33"/>` +
    `<circle cx="118" cy="88" r="30"/><path d="M106 96L92 150L132 152L130 96Z"/></g>`,
  art:
    `<defs><linearGradient id="ID_pp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFDF3"/><stop offset="0.55" stop-color="#FBEFCF"/><stop offset="1" stop-color="#E9D4A4"/></linearGradient></defs>` +
    `<g transform="rotate(-12 118 88)">` +
    `<rect x="30" y="57" width="176" height="62" fill="url(#ID_pp)" stroke="#C9A867" stroke-width="2.5"/>` +
    `<ellipse cx="206" cy="88" rx="12" ry="31" fill="#F3E2B8" stroke="#C9A867" stroke-width="2.5"/>` +
    `<ellipse cx="206" cy="88" rx="6" ry="19" fill="none" stroke="#C9A867" stroke-width="2"/>` +
    `<ellipse cx="30" cy="88" rx="12" ry="31" fill="#FFF9E6" stroke="#C9A867" stroke-width="2.5"/>` +
    `<path d="M30 70Q38 88 30 106Q24 88 30 70Z" fill="#EAD7A8"/>` +
    `<path d="M52 72H92M52 84H86M146 72H188M150 84H188" stroke="#D9C08A" stroke-width="3" stroke-linecap="round"/>` +
    // 리본 띠 + 나비매듭
    `<rect x="106" y="55" width="24" height="66" fill="${RED}" stroke="#B5303A" stroke-width="2"/>` +
    `<path d="M108 100L94 148L110 138L118 152L122 104Z" fill="#D63A45" stroke="#B5303A" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M128 100L134 150L122 140L114 150L116 104Z" fill="${RED}" stroke="#B5303A" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M118 88C98 62 78 70 84 88C78 106 98 114 118 88Z" fill="#F0595F" stroke="#B5303A" stroke-width="2.5"/>` +
    `<path d="M118 88C138 62 158 70 152 88C158 106 138 114 118 88Z" fill="#F0595F" stroke="#B5303A" stroke-width="2.5"/>` +
    `<path d="M92 84Q100 76 110 84M144 84Q136 76 126 84" stroke="#FFC2C5" stroke-width="2.5" fill="none" stroke-linecap="round"/>` +
    `<circle cx="118" cy="88" r="9" fill="${RED}" stroke="#B5303A" stroke-width="2.5"/>` +
    `</g>`,
};

// 풍성한 졸업 꽃다발
const bouquet: StickerDef = {
  id: 'bouquet',
  name: '졸업 꽃다발',
  category: 'graduation',
  w: 210,
  h: 246,
  ratio: 0.21,
  sil: `<circle cx="105" cy="78" r="68"/><path d="M30 96L180 96L126 236L84 236Z"/><circle cx="105" cy="182" r="26"/>`,
  art:
    // 잎
    `<ellipse cx="34" cy="78" rx="20" ry="10" fill="${GREEN}" transform="rotate(-30 34 78)"/>` +
    `<ellipse cx="176" cy="78" rx="20" ry="10" fill="${GREEN}" transform="rotate(30 176 78)"/>` +
    `<ellipse cx="70" cy="26" rx="16" ry="8" fill="#45B985" transform="rotate(-50 70 26)"/>` +
    `<ellipse cx="142" cy="26" rx="16" ry="8" fill="#45B985" transform="rotate(50 142 26)"/>` +
    // 포장지
    `<path d="M40 100H170L124 234H86Z" fill="#F7DDB8" stroke="#D9B27C" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M32 98L106 132L92 234H84Z" fill="#FFC2D3" stroke="#EE8AA6" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M178 98L104 132L118 234H126Z" fill="#FFDCE6" stroke="#EE8AA6" stroke-width="2.5" stroke-linejoin="round"/>` +
    // 꽃
    rose(52, 96, 15, PURPLE_LIGHT, '#6A3CC2') +
    rose(160, 96, 15, PURPLE_LIGHT, '#6A3CC2') +
    rose(68, 66, 27, PINK, '#C93A63') +
    rose(142, 66, 27, '#FFC93C', '#E09A00') +
    rose(105, 42, 28, RED, '#A8262E') +
    daisy(105, 94, 25) +
    `<circle cx="34" cy="50" r="6" fill="#FFF" stroke="#EE8AA6" stroke-width="2"/><circle cx="178" cy="48" r="6" fill="#FFF" stroke="#EE8AA6" stroke-width="2"/>` +
    // 리본
    `<path d="M105 182C86 162 64 168 68 182C64 196 86 202 105 182Z" fill="#5B8DEF" stroke="#2F5FC4" stroke-width="2.5"/>` +
    `<path d="M105 182C124 162 146 168 142 182C146 196 124 202 105 182Z" fill="#5B8DEF" stroke="#2F5FC4" stroke-width="2.5"/>` +
    `<path d="M100 186L88 214L100 208L104 218L108 188Z" fill="#4479E0" stroke="#2F5FC4" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M110 186L122 214L110 208L106 218L102 188Z" fill="#4479E0" stroke="#2F5FC4" stroke-width="2" stroke-linejoin="round"/>` +
    `<circle cx="105" cy="182" r="7.5" fill="${GOLD}" stroke="${GOLD_DEEP}" stroke-width="2"/>`,
};

// 6년 개근·성장 금메달
const goldMedal: StickerDef = {
  id: 'gold-medal',
  name: '6년 개근·성장 금메달',
  category: 'graduation',
  w: 184,
  h: 240,
  ratio: 0.17,
  sil: `<polygon points="34,10 78,10 108,116 70,128"/><polygon points="150,10 106,10 76,116 114,128"/><circle cx="92" cy="162" r="66"/>`,
  art:
    `<defs>${goldGrad('ID_gold')}<radialGradient id="ID_in" cx="0.4" cy="0.3" r="0.9"><stop offset="0" stop-color="#FFF3B8"/><stop offset="1" stop-color="#F7C433"/></radialGradient></defs>` +
    // 목걸이 리본
    `<polygon points="150,10 106,10 76,116 114,128" fill="${NAVY}"/><polygon points="136,10 122,10 90,120 102,124" fill="#FFFFFF"/>` +
    `<polygon points="34,10 78,10 108,116 70,128" fill="${RED}"/><polygon points="48,10 62,10 94,120 82,124" fill="#FFFFFF"/>` +
    // 메달
    `<circle cx="92" cy="162" r="64" fill="url(#ID_gold)" stroke="${GOLD_DEEP}" stroke-width="3"/>` +
    `<circle cx="92" cy="162" r="52" fill="url(#ID_in)" stroke="${GOLD_DEEP}" stroke-width="2"/>` +
    `<circle cx="92" cy="162" r="46" fill="none" stroke="#E0A91A" stroke-width="1.5" stroke-dasharray="1.5 5" stroke-linecap="round"/>` +
    star(92, 128, 8, 'fill="#E09A00"') +
    star(70, 136, 4.5, 'fill="#E09A00"') +
    star(114, 136, 4.5, 'fill="#E09A00"') +
    T('6년', 92, 172, 33, '#7A4E00') +
    T('개근·성장', 92, 195, 16.5, '#7A4E00') +
    `<path d="M40 138Q50 112 76 104" stroke="#FFFFFF" stroke-width="4.5" fill="none" stroke-linecap="round" opacity="0.6"/>`,
};

// 축하 폭죽
const partyPopper: StickerDef = {
  id: 'party-popper',
  name: '축하 폭죽',
  category: 'graduation',
  w: 220,
  h: 212,
  ratio: 0.2,
  sil: `<polygon points="30,192 82,92 134,150"/><circle cx="146" cy="82" r="56"/>`,
  art:
    `<defs><linearGradient id="ID_cone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A98BEF"/><stop offset="1" stop-color="#6A3CC2"/></linearGradient></defs>` +
    // 색종이 줄
    `<path d="M108 112Q112 70 138 60Q118 46 132 24" stroke="${PINK}" stroke-width="6" fill="none" stroke-linecap="round"/>` +
    `<path d="M122 126Q160 100 192 122" stroke="#3DB8F5" stroke-width="6" fill="none" stroke-linecap="round"/>` +
    `<path d="M116 118Q150 86 168 52" stroke="${GOLD}" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="1 12"/>` +
    // 원뿔
    `<polygon points="32,190 84,94 130,148" fill="url(#ID_cone)" stroke="#4B2A99" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="M55.4 146.8L76.1 171.1M71 118L105.5 158.5" stroke="#FFD84D" stroke-width="7" stroke-linecap="round"/>` +
    `<ellipse cx="107" cy="121" rx="36" ry="10" transform="rotate(49.5 107 121)" fill="#3B1F80" stroke="#4B2A99" stroke-width="3"/>` +
    // 색종이 조각
    star(156, 86, 12, `fill="${GOLD}"`) +
    star(164, 28, 9, `fill="${PINK}"`) +
    `<circle cx="186" cy="64" r="7.5" fill="#3CC9A7"/><circle cx="98" cy="58" r="6.5" fill="#3DB8F5"/><circle cx="196" cy="100" r="5" fill="${RED}"/>` +
    `<rect x="112" y="30" width="13" height="13" rx="2" fill="#3CC9A7" transform="rotate(24 118 36)"/>` +
    `<rect x="140" y="112" width="11" height="11" rx="2" fill="${PINK}" transform="rotate(-18 145 117)"/>` +
    `<rect x="176" y="132" width="10" height="10" rx="2" fill="${GOLD}" transform="rotate(30 181 137)"/>` +
    `<path d="${sparkD(128, 76, 9)}" fill="#FFFFFF" stroke="${GOLD}" stroke-width="1.5"/>`,
};

// 졸업 트로피
const trophy: StickerDef = {
  id: 'trophy',
  name: '졸업 트로피',
  category: 'graduation',
  w: 190,
  h: 232,
  ratio: 0.17,
  sil:
    `<rect x="14" y="30" width="162" height="78" rx="26"/><path d="M52 30H138V84Q138 128 95 134Q52 128 52 84Z"/>` +
    `<rect x="80" y="126" width="30" height="40"/><rect x="42" y="158" width="106" height="60" rx="10"/>`,
  art:
    `<defs>${goldGrad('ID_gold')}</defs>` +
    // 손잡이
    `<path d="M54 46H34Q22 46 22 58Q22 92 58 100" stroke="${GOLD_DEEP}" stroke-width="13" fill="none" stroke-linecap="round"/>` +
    `<path d="M54 46H34Q22 46 22 58Q22 92 58 100" stroke="${GOLD}" stroke-width="8" fill="none" stroke-linecap="round"/>` +
    `<path d="M136 46H156Q168 46 168 58Q168 92 132 100" stroke="${GOLD_DEEP}" stroke-width="13" fill="none" stroke-linecap="round"/>` +
    `<path d="M136 46H156Q168 46 168 58Q168 92 132 100" stroke="${GOLD}" stroke-width="8" fill="none" stroke-linecap="round"/>` +
    // 기둥·받침
    `<rect x="86" y="128" width="18" height="32" fill="#E09A00"/>` +
    `<rect x="62" y="156" width="66" height="16" rx="5" fill="url(#ID_gold)" stroke="${GOLD_DEEP}" stroke-width="2"/>` +
    `<rect x="46" y="170" width="98" height="44" rx="8" fill="${NAVY}" stroke="${NAVY_DEEP}" stroke-width="2.5"/>` +
    `<rect x="56" y="178" width="78" height="28" rx="4" fill="${GOLD_LIGHT}" stroke="${GOLD_DEEP}" stroke-width="1.5"/>` +
    T('졸업 축하', 95, 198.5, 17, '#7A4E00') +
    // 컵
    `<path d="M52 32H138V84Q138 126 95 132Q52 126 52 84Z" fill="url(#ID_gold)" stroke="${GOLD_DEEP}" stroke-width="3" stroke-linejoin="round"/>` +
    `<rect x="48" y="28" width="94" height="12" rx="6" fill="${GOLD_LIGHT}" stroke="${GOLD_DEEP}" stroke-width="2.5"/>` +
    star(95, 82, 22, 'fill="#FFF6D6" stroke="#E09A00" stroke-width="2" stroke-linejoin="round"') +
    `<path d="M64 48V84Q64 104 76 114" stroke="#FFFFFF" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.65"/>`,
};

// 졸업축하 가랜드
const garlandXs = [60, 130, 200, 270];
const garlandYs = [32.8, 41, 41, 32.8];
const garlandColors = [PINK, '#FFB81F', '#2FB894', PURPLE];
const garland: StickerDef = {
  id: 'garland',
  name: '졸업축하 가랜드',
  category: 'graduation',
  w: 330,
  h: 138,
  ratio: 0.42,
  sil:
    `<path d="M10 22Q165 62 320 22" fill="none"/>` +
    garlandXs.map((x, i) => `<polygon points="${x - 31},${garlandYs[i] - 3} ${x + 31},${garlandYs[i] - 3} ${x},${garlandYs[i] + 82}"/>`).join(''),
  art:
    `<path d="M10 22Q165 62 320 22" stroke="#8B6B4A" stroke-width="4" fill="none" stroke-linecap="round"/>` +
    garlandXs
      .map((x, i) => {
        const y = garlandYs[i];
        const rot = [6, 2, -2, -6][i];
        return (
          `<g transform="rotate(${rot} ${x} ${y})">` +
          `<polygon points="${x - 30},${y - 2} ${x + 30},${y - 2} ${x},${y + 80}" fill="${garlandColors[i]}" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round"/>` +
          `<polygon points="${x - 30},${y - 2} ${x + 30},${y - 2} ${x + 26},${y + 8} ${x - 26},${y + 8}" fill="#FFFFFF" opacity="0.35"/>` +
          T('졸업축하'[i], x, y + 44, 27, '#FFFFFF') +
          `</g>`
        );
      })
      .join('') +
    `<circle cx="10" cy="22" r="6" fill="${GOLD}"/><circle cx="320" cy="22" r="6" fill="${GOLD}"/>` +
    star(95, 22, 7, `fill="${GOLD}"`) +
    star(165, 28, 7, `fill="${GOLD}"`) +
    star(235, 22, 7, `fill="${GOLD}"`),
};

// ═════════════════════════ 3. 말풍선·감사 ═════════════════════════

// "초딩 탈출! 중딩 시동"
const msgEscape: StickerDef = {
  id: 'msg-escape',
  name: '초딩 탈출! 중딩 시동',
  category: 'message',
  w: 276,
  h: 216,
  ratio: 0.3,
  sil: `<polygon points="${burstPoints(138, 108, 126, 96, 15, 0.8)}"/>`,
  art:
    `<g transform="rotate(-4 138 108)">` +
    `<polygon points="${burstPoints(138, 112, 126, 96, 15, 0.8)}" fill="#1B1B1B" opacity="0.9"/>` +
    `<polygon points="${burstPoints(138, 108, 126, 96, 15, 0.8)}" fill="#FFE14D" stroke="#1B1B1B" stroke-width="4.5" stroke-linejoin="round"/>` +
    `<polygon points="${burstPoints(138, 108, 104, 78, 15, 0.84)}" fill="#FFF3A8" opacity="0.7"/>` +
    T('초딩 탈출!', 138, 102, 35, '#1B1B1B', { stroke: '#FFFFFF', strokeWidth: 7 }) +
    T('중딩 시동', 128, 141, 31, RED, { stroke: '#FFFFFF', strokeWidth: 7 }) +
    // 속도선
    `<path d="M196 122H222M200 132H230M196 142H218" stroke="#1B1B1B" stroke-width="3.5" stroke-linecap="round"/>` +
    `</g>`,
};

// "우리 우정 포에버"
const msgForeverPath =
  'M56 14H198Q238 14 238 54V106Q238 146 198 146H112L56 182L72 146H56Q16 146 16 106V54Q16 14 56 14Z';
const msgForever: StickerDef = {
  id: 'msg-forever',
  name: '우리 우정 포에버',
  category: 'message',
  w: 254,
  h: 196,
  ratio: 0.27,
  sil: `<path d="${msgForeverPath}"/>`,
  art:
    `<defs><linearGradient id="ID_bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE6EE"/><stop offset="1" stop-color="#FFC4D6"/></linearGradient></defs>` +
    `<path d="${msgForeverPath}" fill="url(#ID_bg)" stroke="${PINK}" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="M40 30H214" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.7"/>` +
    T('우리 우정', 127, 78, 35, '#D6336C', { stroke: '#FFFFFF', strokeWidth: 6 }) +
    T('포에버', 127, 122, 35, '#7B4FC9', { stroke: '#FFFFFF', strokeWidth: 6 }) +
    heart(46, 112, 13, `fill="${RED}" stroke="#FFFFFF" stroke-width="0.2"`) +
    heart(208, 112, 13, `fill="${RED}" stroke="#FFFFFF" stroke-width="0.2"`) +
    `<path d="${sparkD(214, 44, 10)}" fill="#FFFFFF"/><path d="${sparkD(40, 48, 7)}" fill="#FFFFFF"/>`,
};

// "엄마 아빠 감사합니다" 하트 배지 + 카네이션
const msgParents: StickerDef = {
  id: 'msg-parents',
  name: '엄마 아빠 감사합니다',
  category: 'message',
  w: 240,
  h: 240,
  ratio: 0.26,
  sil: heartSil(120, 134, 102) + `<circle cx="120" cy="44" r="30"/>`,
  art:
    `<defs><linearGradient id="ID_h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7A8C"/><stop offset="1" stop-color="#DB3145"/></linearGradient></defs>` +
    heart(120, 134, 102, `fill="url(#ID_h)" stroke="#B52235" stroke-width="0.03"`) +
    heart(120, 134, 90, `fill="none" stroke="#FFFFFF" stroke-width="0.022" stroke-dasharray="0.05 0.06" stroke-linecap="round" opacity="0.9"`) +
    `<path d="M40 96Q46 66 74 56" stroke="#FFFFFF" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.45"/>` +
    T('엄마 아빠', 120, 128, 34, '#FFFFFF') +
    T('감사합니다', 120, 166, 28, '#FFF3C4') +
    // 카네이션
    `<path d="M120 70Q102 62 92 70Q104 76 120 70Z" fill="${GREEN}"/><path d="M120 70Q138 62 148 70Q136 76 120 70Z" fill="${GREEN}"/>` +
    `<path d="M112 62L120 76L128 62Z" fill="${GREEN_DEEP}"/>` +
    `<path d="${scallopPath(120, 42, 23, 11, 6)}" fill="#FFB3C1" stroke="#FFFFFF" stroke-width="2.5"/>` +
    `<path d="${scallopPath(120, 42, 15, 9, 5)}" fill="#FF8FA6"/>` +
    `<path d="${scallopPath(120, 42, 7.5, 6, 4)}" fill="#F2668B"/>`,
};

// "선생님 사랑해요" 미니 칠판
const msgTeacher: StickerDef = {
  id: 'msg-teacher',
  name: '선생님 사랑해요',
  category: 'message',
  w: 264,
  h: 204,
  ratio: 0.28,
  sil: `<rect x="12" y="18" width="240" height="158" rx="12"/><rect x="34" y="166" width="196" height="24" rx="6"/><circle cx="34" cy="166" r="22"/>`,
  art:
    `<defs><linearGradient id="ID_wd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C98B4E"/><stop offset="1" stop-color="#9A6030"/></linearGradient>` +
    `<radialGradient id="ID_bd" cx="0.5" cy="0.4" r="0.8"><stop offset="0" stop-color="#3A7462"/><stop offset="1" stop-color="#27503F"/></radialGradient></defs>` +
    `<rect x="14" y="20" width="236" height="154" rx="10" fill="url(#ID_wd)" stroke="#7A4A22" stroke-width="2.5"/>` +
    `<rect x="27" y="33" width="210" height="128" rx="4" fill="url(#ID_bd)" stroke="#1D3D30" stroke-width="2"/>` +
    // 분필 지운 자국
    `<path d="M40 150Q90 142 150 150" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" opacity="0.06"/>` +
    T('선생님', 122, 88, 37, '#FFFFFF') +
    T('사랑해요', 132, 136, 37, '#FFE27A') +
    heart(206, 66, 16, 'fill="none" stroke="#FFB3C1" stroke-width="0.2" stroke-linejoin="round"') +
    `<path d="M52 100H96" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity="0.6" stroke-dasharray="6 5"/>` +
    star(48, 56, 9, 'fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round" opacity="0.9"') +
    // 분필 받침
    `<rect x="36" y="170" width="192" height="12" rx="4" fill="#8A5428" stroke="#6B3E18" stroke-width="2"/>` +
    `<rect x="150" y="163" width="28" height="8" rx="3" fill="#FFFFFF"/><rect x="184" y="163" width="22" height="8" rx="3" fill="#FFB3C1"/>` +
    // 사과
    `<circle cx="34" cy="168" r="18" fill="${RED}" stroke="#A8262E" stroke-width="2.5"/>` +
    `<path d="M34 152Q34 144 40 140" stroke="#6B3E18" stroke-width="3" fill="none" stroke-linecap="round"/>` +
    `<path d="M38 146Q48 138 54 146Q46 152 38 146Z" fill="${GREEN}"/>` +
    `<path d="M24 162Q26 156 31 155" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7"/>`,
};

// "중학교 가서도 연락해!"
const msgContactPath =
  'M50 14H224Q260 14 260 50V104Q260 140 224 140H212L224 178L170 140H50Q14 140 14 104V50Q14 14 50 14Z';
const msgContact: StickerDef = {
  id: 'msg-contact',
  name: '중학교 가서도 연락해!',
  category: 'message',
  w: 274,
  h: 192,
  ratio: 0.3,
  sil: `<path d="${msgContactPath}"/>`,
  art:
    `<defs><linearGradient id="ID_bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E2FAF1"/><stop offset="1" stop-color="#B5EDD9"/></linearGradient></defs>` +
    `<path d="${msgContactPath}" fill="url(#ID_bg)" stroke="#17A67C" stroke-width="5" stroke-linejoin="round"/>` +
    T('중학교 가서도', 116, 66, 27, '#0B6B4F') +
    T('연락해!', 116, 116, 42, '#0B6B4F', { stroke: '#FFFFFF', strokeWidth: 6 }) +
    // 스마트폰
    `<g transform="rotate(10 226 78)"><rect x="208" y="44" width="38" height="66" rx="8" fill="${NAVY}" stroke="${NAVY_DEEP}" stroke-width="2"/>` +
    `<rect x="212" y="51" width="30" height="48" rx="3" fill="#FFE14D"/>` +
    heart(227, 75, 9, `fill="${RED}"`) +
    `<circle cx="227" cy="104.5" r="2.5" fill="#5B6485"/></g>` +
    `<path d="M196 30q6 -8 14 -6M192 40q-2 -10 6 -16" stroke="#17A67C" stroke-width="3" fill="none" stroke-linecap="round"/>`,
};

// "잘 자랐다!" 참 잘했어요 도장
const msgGrown: StickerDef = {
  id: 'msg-grown',
  name: '잘 자랐다! 도장',
  category: 'message',
  w: 210,
  h: 210,
  ratio: 0.2,
  sil: `<circle cx="105" cy="105" r="92"/>`,
  art:
    `<g transform="rotate(-10 105 105)">` +
    `<circle cx="105" cy="105" r="90" fill="#FFF7F5" stroke="${RED}" stroke-width="7"/>` +
    `<circle cx="105" cy="105" r="77" fill="none" stroke="${RED}" stroke-width="2.5"/>` +
    T('효행초 6년', 105, 66, 16, RED, { weight: 800, spacing: 1 }) +
    `<path d="M40 78H170" stroke="${RED}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>` +
    T('잘 자랐다!', 105, 118, 32, RED) +
    `<path d="M40 132H170" stroke="${RED}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>` +
    star(105, 148, 9, `fill="${RED}"`) +
    star(82, 146, 6, `fill="${RED}"`) +
    star(128, 146, 6, `fill="${RED}"`) +
    T('참 잘했어요', 105, 174, 13.5, RED, { weight: 800 }) +
    `</g>`,
};

// "벌써 졸업? 이거 실화냐?!" 구름 말풍선
const cloudCircles: [number, number, number][] = [
  [72, 82, 48],
  [124, 62, 50],
  [184, 68, 48],
  [218, 104, 40],
  [174, 128, 46],
  [104, 132, 44],
  [56, 114, 38],
];
const cloud = (attrs: string, grow = 0) =>
  cloudCircles.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + grow}" ${attrs}/>`).join('');
const msgReal: StickerDef = {
  id: 'msg-real',
  name: '벌써 졸업? 이거 실화냐',
  category: 'message',
  w: 274,
  h: 208,
  ratio: 0.29,
  sil: cloud('') + `<circle cx="52" cy="176" r="13"/><circle cx="28" cy="194" r="7"/>`,
  art:
    cloud(`fill="${PURPLE}"`, 4.5) +
    cloud('fill="#EEE4FF"') +
    `<circle cx="52" cy="176" r="11" fill="#EEE4FF" stroke="${PURPLE}" stroke-width="4"/>` +
    `<circle cx="28" cy="194" r="6" fill="#EEE4FF" stroke="${PURPLE}" stroke-width="3.5"/>` +
    `<path d="M70 50Q96 26 130 24" stroke="#FFFFFF" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.8"/>` +
    T('벌써 졸업?', 136, 90, 29, '#4B2A99') +
    T('이거 실화냐?!', 136, 130, 31, '#D6336C', { stroke: '#FFFFFF', strokeWidth: 6 }),
};

// ═════════════════════════ 4. 포꾸 파츠 ═════════════════════════

// 탑로더 감성 리본
const bowLoop =
  `<path d="M120 84C92 30 30 22 20 58C14 92 44 128 120 96Z" fill="#FF8FB1" stroke="#E0527F" stroke-width="4" stroke-linejoin="round"/>` +
  `<path d="M112 86C86 56 52 50 40 64C36 82 62 100 112 92Z" fill="#F56C97"/>` +
  `<path d="M34 48Q52 34 78 42" stroke="#FFFFFF" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.7"/>` +
  `<path d="M108 100L66 172L94 158L110 180L124 104Z" fill="#FF8FB1" stroke="#E0527F" stroke-width="4" stroke-linejoin="round"/>` +
  `<path d="M104 112L84 150" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 8" opacity="0.9"/>`;
const ribbonBow: StickerDef = {
  id: 'ribbon-bow',
  name: '포꾸 리본',
  category: 'deco',
  w: 240,
  h: 196,
  ratio: 0.2,
  sil:
    `<path d="M120 84C92 30 30 22 20 58C14 92 44 128 120 96Z"/><path d="M120 84C148 30 210 22 220 58C226 92 196 128 120 96Z"/>` +
    `<path d="M108 100L66 172L94 158L110 180L124 104Z"/><path d="M132 100L174 172L146 158L130 180L116 104Z"/><rect x="98" y="64" width="44" height="46" rx="14"/>`,
  art:
    bowLoop +
    mirror(240, bowLoop) +
    `<rect x="100" y="66" width="40" height="42" rx="13" fill="#FF6F9C" stroke="#E0527F" stroke-width="4"/>` +
    `<path d="M110 76Q120 70 130 76" stroke="#FFFFFF" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"/>`,
};

// 반짝이 스파클
const sparkles: StickerDef = {
  id: 'sparkles',
  name: '반짝이 스파클',
  category: 'deco',
  w: 210,
  h: 210,
  ratio: 0.15,
  sil: `<path d="${sparkFatD(92, 112, 76)}"/><path d="${sparkFatD(164, 48, 34)}"/><path d="${sparkFatD(166, 168, 24)}"/><circle cx="36" cy="40" r="9"/>`,
  art:
    `<defs><linearGradient id="ID_y" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3A8"/><stop offset="1" stop-color="#FFC21F"/></linearGradient></defs>` +
    `<path d="${sparkFatD(92, 112, 76)}" fill="url(#ID_y)" stroke="#F0A500" stroke-width="4" stroke-linejoin="round"/>` +
    `<path d="${sparkD(92, 112, 40)}" fill="#FFFFFF" opacity="0.85"/>` +
    `<path d="${sparkFatD(164, 48, 34)}" fill="url(#ID_y)" stroke="#F0A500" stroke-width="3.5" stroke-linejoin="round"/>` +
    `<path d="${sparkD(164, 48, 16)}" fill="#FFFFFF" opacity="0.85"/>` +
    `<path d="${sparkFatD(166, 168, 24)}" fill="#FFFFFF" stroke="#F0A500" stroke-width="3.5" stroke-linejoin="round"/>` +
    `<circle cx="36" cy="40" r="8" fill="#FFD84D" stroke="#F0A500" stroke-width="3"/>`,
};

// 왕관
const crownPath = 'M30 142L18 58L70 98L110 30L150 98L202 58L190 142Z';
const crown: StickerDef = {
  id: 'crown',
  name: '졸업 주인공 왕관',
  category: 'deco',
  w: 220,
  h: 184,
  ratio: 0.2,
  sil: `<path d="${crownPath}"/><rect x="28" y="134" width="164" height="32" rx="10"/><circle cx="18" cy="56" r="12"/><circle cx="110" cy="28" r="13"/><circle cx="202" cy="56" r="12"/>`,
  art:
    `<defs>${goldGrad('ID_gold')}</defs>` +
    `<path d="${crownPath}" fill="url(#ID_gold)" stroke="${GOLD_DEEP}" stroke-width="4" stroke-linejoin="round"/>` +
    `<path d="M40 126L32 80L70 112L110 52L150 112L188 80L180 126Z" fill="#FFE58A" opacity="0.55"/>` +
    `<rect x="30" y="136" width="160" height="28" rx="9" fill="#F5A700" stroke="${GOLD_DEEP}" stroke-width="4"/>` +
    `<ellipse cx="110" cy="150" rx="13" ry="9" fill="${RED}" stroke="#A8262E" stroke-width="2.5"/>` +
    `<circle cx="66" cy="150" r="7.5" fill="#3DB8F5" stroke="#1C7FB5" stroke-width="2.5"/><circle cx="154" cy="150" r="7.5" fill="#3DB8F5" stroke="#1C7FB5" stroke-width="2.5"/>` +
    `<circle cx="18" cy="56" r="10" fill="${RED}" stroke="#A8262E" stroke-width="3"/><circle cx="202" cy="56" r="10" fill="${RED}" stroke="#A8262E" stroke-width="3"/>` +
    `<circle cx="110" cy="28" r="11" fill="#9B77E8" stroke="#5A2FB0" stroke-width="3"/>` +
    `<circle cx="106.5" cy="24.5" r="3" fill="#FFFFFF" opacity="0.9"/><circle cx="15" cy="53" r="2.6" fill="#FFFFFF" opacity="0.9"/><circle cx="199" cy="53" r="2.6" fill="#FFFFFF" opacity="0.9"/>` +
    `<path d="M106 146Q110 143 114 146" stroke="#FFFFFF" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.8"/>`,
};

// 하트 스티커
const heartSticker: StickerDef = {
  id: 'heart',
  name: '말랑 하트',
  category: 'deco',
  w: 200,
  h: 192,
  ratio: 0.14,
  sil: heartSil(100, 96, 82),
  art:
    `<defs><radialGradient id="ID_h" cx="0.35" cy="0.28" r="0.9"><stop offset="0" stop-color="#FF8FA3"/><stop offset="0.6" stop-color="#F2485F"/><stop offset="1" stop-color="#D62B47"/></radialGradient></defs>` +
    heart(100, 96, 82, `fill="url(#ID_h)" stroke="#B5223A" stroke-width="0.04"`) +
    `<ellipse cx="62" cy="58" rx="22" ry="12" fill="#FFFFFF" opacity="0.6" transform="rotate(-32 62 58)"/>` +
    `<circle cx="40" cy="86" r="5" fill="#FFFFFF" opacity="0.55"/>` +
    `<path d="${sparkD(146, 58, 13)}" fill="#FFFFFF" opacity="0.95"/>`,
};

// 천사 날개
const wingPath =
  'M150 118C124 44 62 12 14 22C22 44 34 58 52 66C34 68 24 76 20 88C36 100 54 102 70 100C56 108 50 118 50 128C72 136 100 134 120 124C130 130 142 130 150 118Z';
const wingArt =
  `<path d="${wingPath}" fill="#FFFFFF" stroke="#A9CDEE" stroke-width="4" stroke-linejoin="round"/>` +
  `<path d="M52 66Q88 76 116 98M70 100Q98 104 122 112M34 34Q84 44 124 88" stroke="#CFE4F7" stroke-width="3.5" fill="none" stroke-linecap="round"/>` +
  `<path d="M130 112C116 70 84 42 44 32" stroke="#E6F2FC" stroke-width="7" fill="none" stroke-linecap="round"/>`;
const angelWings: StickerDef = {
  id: 'angel-wings',
  name: '천사 날개',
  category: 'deco',
  w: 320,
  h: 156,
  ratio: 0.4,
  sil: `<path d="${wingPath}"/>` + mirror(320, `<path d="${wingPath}"/>`),
  art:
    wingArt +
    mirror(320, wingArt) +
    `<path d="${sparkD(160, 50, 12)}" fill="#FFE58A" stroke="#F0A500" stroke-width="1.5"/>`,
};

// 픽셀 선글라스
const PX = 10;
const pxRows: [number, number, number][] = [
  // [행, 시작열, 끝열]
  [0, 0, 30],
  [1, 1, 13],
  [1, 17, 29],
  [2, 1, 13],
  [2, 17, 29],
  [3, 2, 12],
  [3, 18, 28],
  [4, 3, 11],
  [4, 19, 27],
];
const pxHighlights: [number, number][] = [
  [3, 1],
  [4, 2],
  [5, 3],
  [6, 1],
  [7, 2],
  [8, 3],
  [19, 1],
  [20, 2],
  [21, 3],
  [22, 1],
  [23, 2],
  [24, 3],
];
const pxRects = (attrs: string) =>
  pxRows.map(([r, a, b]) => `<rect x="${10 + a * PX}" y="${12 + r * PX}" width="${(b - a) * PX}" height="${PX}" ${attrs}/>`).join('');
const pixelSunglasses: StickerDef = {
  id: 'pixel-sunglasses',
  name: '픽셀 선글라스',
  category: 'deco',
  w: 320,
  h: 76,
  ratio: 0.34,
  sil: pxRects(''),
  art:
    pxRects('fill="#111111"') +
    pxHighlights.map(([c, r]) => `<rect x="${10 + c * PX}" y="${12 + r * PX}" width="${PX}" height="${PX}" fill="#FFFFFF"/>`).join(''),
};

// 12.31 눈꽃 결정
const snowArm =
  `<path d="M100 100V22M100 44L82 28M100 44L118 28M100 66L86 54M100 66L114 54"/>`;
const snowArms = (attrs: string) =>
  `<g ${attrs} fill="none" stroke-linecap="round" stroke-linejoin="round">` +
  [0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a} 100 100)">${snowArm}</g>`).join('') +
  `</g>`;
const snowflake: StickerDef = {
  id: 'snowflake',
  name: '12.31 눈꽃',
  category: 'deco',
  w: 200,
  h: 200,
  ratio: 0.15,
  sil: snowArms('stroke-width="26"'),
  art:
    snowArms('stroke="#5FB4EA" stroke-width="12"') +
    snowArms('stroke="#DDF2FF" stroke-width="5"') +
    `<polygon points="${starPoints(100, 100, 17, 14.7, 3, -90)}" fill="#FFFFFF" stroke="#5FB4EA" stroke-width="4" stroke-linejoin="round"/>`,
};

// ───────────────────────── 스티커 목록 빌드 ─────────────────────────
const STICKER_DEFS: StickerDef[] = [
  // 효행초 상징
  eagleGrad,
  irisBouquet,
  bambooBadge,
  nameTag,
  stamp1231,
  emblem10th,
  mottoRibbon,
  // 졸업 필수템
  gradCap,
  diploma,
  bouquet,
  goldMedal,
  partyPopper,
  trophy,
  garland,
  // 말풍선·감사
  msgEscape,
  msgForever,
  msgParents,
  msgTeacher,
  msgContact,
  msgGrown,
  msgReal,
  // 포꾸 파츠
  ribbonBow,
  sparkles,
  crown,
  heartSticker,
  angelWings,
  pixelSunglasses,
  snowflake,
];

// 한글·숫자 글자가 들어 있어 좌우 반전하면 안 되는 스티커 (그림만 있는 나머지는 반전 가능)
const TEXT_STICKER_IDS = new Set<string>([
  'bamboo-badge',
  'name-tag',
  'stamp-1231',
  'emblem-10th',
  'motto-ribbon',
  'gold-medal',
  'trophy',
  'garland',
  'msg-escape',
  'msg-forever',
  'msg-parents',
  'msg-teacher',
  'msg-contact',
  'msg-grown',
  'msg-real',
]);

export const GRADUATION_STICKERS: StickerAsset[] = STICKER_DEFS.map((def) => {
  const svg = buildSvg(def, true);
  return {
    id: def.id,
    name: def.name,
    category: def.category,
    svg,
    dataUrl: toDataUrl(svg),
    defaultWidthRatio: def.ratio,
    aspectRatio: def.w / def.h,
    flippable: def.flippable ?? !TEXT_STICKER_IDS.has(def.id),
  };
});

const STICKER_MAP = new Map<string, StickerAsset>(GRADUATION_STICKERS.map((s) => [s.id, s]));
const DEF_MAP = new Map<string, StickerDef>(STICKER_DEFS.map((d) => [d.id, d]));

export function getStickerById(id: string): StickerAsset | undefined {
  return STICKER_MAP.get(id);
}

/**
 * 흰 칼선 테두리가 없는 "원화" 버전 dataUrl (샘플 사진 일러스트 등 장면 합성용)
 * 반환: { dataUrl, aspectRatio } 또는 undefined
 */
export function getStickerArtwork(id: string): { dataUrl: string; aspectRatio: number } | undefined {
  const def = DEF_MAP.get(id);
  if (!def) return undefined;
  return { dataUrl: toDataUrl(buildSvg(def, false)), aspectRatio: def.w / def.h };
}

// ═════════════════════════ ✨ 마법 자동 꾸미기 ═════════════════════════

interface MagicSpot {
  /** 어떤 종류의 스티커를 놓을 자리인지 */
  role: 'emblem' | 'mascot' | 'message' | 'item' | 'accent';
  x: number;
  y: number;
  /** 프레임 가로 대비 기준 너비 */
  w: number;
  /** 기준 회전 각도 */
  rot: number;
}

// 얼굴이 오는 컷 중앙은 비우고, 헤더 양끝·컷 사이 틈·컷 모서리에만 배치한다
const MAGIC_SPOTS: Record<LayoutType, MagicSpot[]> = {
  'strip-4': [
    { role: 'mascot', x: 0.095, y: 0.048, w: 0.155, rot: -12 },
    { role: 'emblem', x: 0.905, y: 0.048, w: 0.15, rot: 12 },
    { role: 'message', x: 0.85, y: 0.274, w: 0.24, rot: 6 },
    { role: 'accent', x: 0.075, y: 0.282, w: 0.1, rot: -10 },
    { role: 'item', x: 0.105, y: 0.479, w: 0.17, rot: -10 },
    { role: 'message', x: 0.85, y: 0.684, w: 0.24, rot: -5 },
    { role: 'item', x: 0.11, y: 0.84, w: 0.16, rot: 9 },
    { role: 'accent', x: 0.925, y: 0.858, w: 0.095, rot: 14 },
  ],
  'grid-2x2': [
    { role: 'mascot', x: 0.075, y: 0.055, w: 0.115, rot: -12 },
    { role: 'emblem', x: 0.925, y: 0.055, w: 0.11, rot: 12 },
    { role: 'emblem', x: 0.5, y: 0.455, w: 0.135, rot: -6 },
    { role: 'message', x: 0.115, y: 0.452, w: 0.19, rot: -7 },
    { role: 'message', x: 0.885, y: 0.458, w: 0.19, rot: 7 },
    { role: 'item', x: 0.07, y: 0.715, w: 0.12, rot: -10 },
    { role: 'item', x: 0.93, y: 0.715, w: 0.12, rot: 10 },
    { role: 'accent', x: 0.5, y: 0.112, w: 0.07, rot: 8 },
  ],
};

// 촬영 모드별로 어울리는 스티커 후보 (앞쪽일수록 우선)
const MAGIC_POOLS: Record<ShootMode, Record<MagicSpot['role'], string[]>> = {
  friends: {
    emblem: ['stamp-1231', 'emblem-10th', 'bamboo-badge'],
    mascot: ['eagle-grad', 'grad-cap'],
    message: ['msg-forever', 'msg-escape', 'msg-contact', 'msg-real'],
    item: ['party-popper', 'gold-medal', 'trophy', 'diploma', 'iris-bouquet'],
    accent: ['sparkles', 'heart', 'snowflake'],
  },
  family: {
    emblem: ['emblem-10th', 'stamp-1231', 'bamboo-badge'],
    mascot: ['eagle-grad', 'grad-cap'],
    message: ['msg-parents', 'msg-grown', 'msg-real'],
    item: ['bouquet', 'iris-bouquet', 'diploma', 'gold-medal'],
    accent: ['heart', 'sparkles', 'snowflake'],
  },
  teacher: {
    emblem: ['stamp-1231', 'emblem-10th', 'bamboo-badge'],
    mascot: ['eagle-grad', 'grad-cap'],
    message: ['msg-teacher', 'msg-grown', 'msg-contact'],
    item: ['diploma', 'iris-bouquet', 'bouquet', 'trophy'],
    accent: ['heart', 'sparkles', 'snowflake'],
  },
  solo: {
    emblem: ['emblem-10th', 'stamp-1231', 'bamboo-badge'],
    mascot: ['crown', 'eagle-grad', 'grad-cap'],
    message: ['msg-escape', 'msg-real', 'msg-grown'],
    item: ['trophy', 'gold-medal', 'diploma', 'party-popper', 'iris-bouquet'],
    accent: ['sparkles', 'snowflake', 'heart'],
  },
};

// 학급·이름·타임캡슐 글자가 시작되는 높이 (이 아래로는 스티커가 내려가지 않게 한다)
// - 2×2형: 푸터가 0.816 에서 시작 → 여유를 두고 0.79
// - 세로형: 푸터가 0.891 에서 시작, 이름 글자 윗선이 약 0.898
const TEXT_SAFE_BOTTOM: Record<LayoutType, number> = { 'strip-4': 0.893, 'grid-2x2': 0.79 };
// 헤더 제목(가운데 57% 폭)을 가리지 않도록 헤더 높이 안에서는 양끝에만 둔다
const HEADER_BOTTOM: Record<LayoutType, number> = { 'strip-4': 250 / 3400, 'grid-2x2': 220 / 2120 };

const jitter = (range: number) => (Math.random() * 2 - 1) * range;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * ✨ 마법 자동 꾸미기
 * 컷 중앙(얼굴)을 가리지 않도록 헤더 양끝·컷 사이 틈·모서리에 6~8개의 스티커를 감각적인 각도로 배치한다.
 * 누를 때마다 후보 중 일부가 바뀌어 조금씩 다른 결과가 나온다.
 */
export function generateMagicStickers(layout: LayoutType, mode: ShootMode): PlacedSticker[] {
  const spots = MAGIC_SPOTS[layout] ?? MAGIC_SPOTS['strip-4'];
  const pools = MAGIC_POOLS[mode] ?? MAGIC_POOLS.friends;
  const used = new Set<string>();
  const stamp = Date.now().toString(36);
  const result: PlacedSticker[] = [];

  // 마지막 포인트(accent) 하나는 가끔 생략해 6~8개 사이에서 변주
  const skipIndex = Math.random() < 0.35 ? spots.length - 1 : -1;

  spots.forEach((spot, index) => {
    if (index === skipIndex) return;
    const candidates = pools[spot.role].filter((id) => !used.has(id) && STICKER_MAP.has(id));
    if (candidates.length === 0) return;
    // 첫 후보(모드 대표 스티커)를 55% 확률로, 나머지는 무작위로 선택
    const pick =
      Math.random() < 0.55 ? candidates[0] : candidates[Math.floor(Math.random() * candidates.length)];
    used.add(pick);

    const asset = STICKER_MAP.get(pick)!;
    // 세로로 긴 스티커는 살짝 줄이고, 가로로 긴 말풍선은 자리 폭을 그대로 사용
    const aspectFix = asset.aspectRatio < 0.9 ? 0.86 : 1;
    const widthRatio = clamp(spot.w * aspectFix * (1 + jitter(0.06)), 0.06, 0.5);
    const rotation = Math.round(spot.rot + jitter(5));

    // 회전까지 고려한 스티커의 실제 차지 범위(프레임 대비 비율)
    const geo = LAYOUT_GEOMETRIES[layout];
    const rad = (Math.abs(rotation) * Math.PI) / 180;
    const wPx = widthRatio * geo.width;
    const hPx = wPx / asset.aspectRatio;
    const halfW = (wPx * Math.cos(rad) + hPx * Math.sin(rad)) / 2 / geo.width;
    const halfH = (wPx * Math.sin(rad) + hPx * Math.cos(rad)) / 2 / geo.height;

    // 프레임 밖으로 잘리지 않고, 아래쪽 이름·문구 영역도 침범하지 않도록 중심 좌표를 보정
    const x = clamp(spot.x + jitter(0.008), halfW + 0.006, 1 - halfW - 0.006);
    let y = clamp(spot.y + jitter(0.004), halfH + 0.004, TEXT_SAFE_BOTTOM[layout] - halfH);
    // 헤더 안에 놓인 스티커가 가운데 제목(좌우 21.5% 안쪽)에 닿으면 사진 쪽으로 내리지 않고 그대로 양끝에 붙인다
    const inHeader = y - halfH < HEADER_BOTTOM[layout];
    const safeX = inHeader ? (x < 0.5 ? Math.min(x, 0.2 - halfW) : Math.max(x, 0.8 + halfW)) : x;
    if (inHeader) y = Math.max(y, halfH + 0.004);

    result.push({
      instanceId: `magic-${stamp}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      stickerId: pick,
      x: clamp(safeX, halfW + 0.006, 1 - halfW - 0.006),
      y,
      widthRatio,
      rotation,
      flipX: false,
    });
  });

  return result;
}
