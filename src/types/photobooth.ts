// 효행초등학교 제10회 졸업네컷 (2026.12.31) 공통 타입 및 레이아웃 기하 계약
// 대장(Antigravity), 클로드(코어 엔진·에셋), 코덱스(전체 UI)가 공유하는 단일 진실 공급원(SSOT)

export type AppStep = 'landing' | 'shooting' | 'editor' | 'result';

export type LayoutType = 'strip-4' | 'grid-2x2';

export type ShootMode = 'friends' | 'family' | 'teacher' | 'solo';

export type FrameThemeId =
  | 'hyohaeng-royal'     // 효행 클래식 네이비 & 골드 (졸업장·금박 엠블럼 감성)
  | 'iris-dream'         // 교화 꽃창포 라벤더 & 파스텔 드림
  | 'winter-1231'        // 12월 31일 윈터 스노우 & 연말 카운트다운
  | 'chalkboard-memory'  // 6학년 교실 칠판 & 분필 낙서 감성
  | 'y2k-highteen'       // 초6 인기 Y2K 하이틴 포꾸·탑로더 체크 감성
  | 'bamboo-eagle';      // 교목 대나무 & 교조 독수리 비상 민트·포레스트

export type PhotoFilterId =
  | 'original'
  | 'soft-glow'
  | 'warm-film'
  | 'winter-cool'
  | 'retro-mono';

export type StickerCategory =
  | 'hyohaeng'    // 효행초 상징 (독수리, 꽃창포, 대나무, 학교 명찰, 12.31 스탬프)
  | 'graduation'  // 졸업 필수템 (학사모, 졸업장, 꽃다발, 메달, 폭죽)
  | 'message'     // 초6 유행 말풍선 & 부모님·선생님 감사 배지
  | 'deco';       // 포꾸·탑로더 꾸미기 파츠 (리본, 반짝이, 하트, 왕관 등)

export interface PhotoSlotRect {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius: number;
}

export interface LayoutGeometry {
  id: LayoutType;
  label: string;
  subLabel: string;
  width: number;
  height: number;
  headerHeight: number;
  footerY: number;
  footerHeight: number;
  slots: PhotoSlotRect[];
}

// 에디터 DOM 미리보기와 고해상도 캔버스 합성이 100% 동일한 비율을 쓰도록 고정된 좌표계
export const LAYOUT_GEOMETRIES: Record<LayoutType, LayoutGeometry> = {
  'strip-4': {
    id: 'strip-4',
    label: '인생네컷 세로형',
    subLabel: '클래식 4컷 필름 스트립',
    width: 1200,
    height: 3400,
    headerHeight: 250,
    footerY: 3030,
    footerHeight: 370,
    slots: [
      { index: 0, x: 84, y: 250, width: 1032, height: 665, borderRadius: 20 },
      { index: 1, x: 84, y: 947, width: 1032, height: 665, borderRadius: 20 },
      { index: 2, x: 84, y: 1644, width: 1032, height: 665, borderRadius: 20 },
      { index: 3, x: 84, y: 2341, width: 1032, height: 665, borderRadius: 20 },
    ],
  },
  'grid-2x2': {
    id: 'grid-2x2',
    label: '포토카드 2×2형',
    subLabel: '카톡·인스타 공유 최적 비율',
    width: 1600,
    height: 2120,
    headerHeight: 220,
    footerY: 1730,
    footerHeight: 390,
    slots: [
      { index: 0, x: 76, y: 220, width: 704, height: 725, borderRadius: 24 },
      { index: 1, x: 820, y: 220, width: 704, height: 725, borderRadius: 24 },
      { index: 2, x: 76, y: 985, width: 704, height: 725, borderRadius: 24 },
      { index: 3, x: 820, y: 985, width: 704, height: 725, borderRadius: 24 },
    ],
  },
};

export interface CapturedPhoto {
  id: string;
  slotIndex: number;
  dataUrl: string;
  capturedAt: number;
  source: 'camera' | 'upload' | 'sample';
  /** 컷 내부 가로 구도 이동 (-1: 왼쪽 끝 ~ 0: 중앙 ~ +1: 오른쪽 끝) */
  panX?: number;
  /** 컷 내부 세로 구도 이동 (-1: 위쪽/머리 쪽 ~ 0: 중앙 ~ +1: 아래쪽) */
  panY?: number;
  /** 컷 내부 확대 배율 (1.0 ~ 2.0, 기본 1.0) */
  zoom?: number;
}

export interface StickerAsset {
  id: string;
  name: string;
  category: StickerCategory;
  /** 순수 SVG 마크업 문자열 (viewBox 포함, 독립 렌더링 가능) */
  svg: string;
  /** img src나 Canvas Image 로 바로 쓸 수 있는 data:image/svg+xml;utf8,... 또는 base64 URL */
  dataUrl: string;
  /** 프레임 가로 대비 기본 너비 비율 (예: 0.16 ~ 0.28) */
  defaultWidthRatio: number;
  /** 가로/세로 종횡비 (width / height, 기본 1) */
  aspectRatio: number;
  /** 좌우 반전 허용 여부 (한글 말풍선·명찰·스탬프 등 글자 중심 스티커는 false, 기본 true) */
  flippable?: boolean;
}

export interface PlacedSticker {
  instanceId: string;
  stickerId: string;
  /** 프레임 전체 가로 기준 중심 X 정규화 좌표 (0.0 ~ 1.0) */
  x: number;
  /** 프레임 전체 세로 기준 중심 Y 정규화 좌표 (0.0 ~ 1.0) */
  y: number;
  /** 프레임 전체 가로 대비 스티커 가로 크기 비율 (0.06 ~ 0.50) */
  widthRatio: number;
  /** 회전 각도 (도 단위, -180 ~ 180) */
  rotation: number;
  /** 좌우 반전 여부 */
  flipX?: boolean;
}

export interface FrameTheme {
  id: FrameThemeId;
  name: string;
  badge: string;
  description: string;
  /** UI 썸네일/칩 미리보기용 색상 */
  previewBg: string;
  previewAccent: string;
  textColor: string;
  subTextColor: string;
  slotBorderColor: string;
  fontStyle: 'serif' | 'handwriting' | 'display' | 'sans';
}

export interface PhotoFilterOption {
  id: PhotoFilterId;
  name: string;
  description: string;
  /** CSS & Canvas ctx.filter 호환 필터 문자열 */
  cssFilter: string;
}

export interface CustomTextMeta {
  /** 졸업 회차 표기 (기본: '제10회 졸업식') */
  editionLabel: string;
  /** 학급 표기 (예: '6학년 1반', '6학년 졸업생') */
  className: string;
  /** 학생/가족 이름 또는 닉네임 (예: '김효행 · 엄마 · 아빠') */
  participantNames: string;
  /** 프레임 하단에 각인될 타임캡슐 한 줄 메시지 */
  capsuleMessage: string;
  /** 뽑은 졸업 행운 부적 짧은 스탬프 (선택 각인) */
  fortuneStamp?: string;
}

export interface ComposeOptions {
  layout: LayoutType;
  themeId: FrameThemeId;
  filterId: PhotoFilterId;
  photos: (CapturedPhoto | null)[];
  stickers: PlacedSticker[];
  meta: CustomTextMeta;
  /** 스티커를 제외하고 배경+사진+텍스트만 그릴지 여부 (에디터 라이브 배경용) */
  excludeStickers?: boolean;
  /** 미리보기용 저해상도 배율 (기본 1.0 = 원본 초고해상도, 0.5 = 에디터 프리뷰용) */
  scale?: number;
}

export interface PoseMissionSet {
  mode: ShootMode;
  label: string;
  emoji: string;
  description: string;
  /** 4개 컷 각각의 촬영 포즈 미션 */
  cuts: [string, string, string, string];
  /** 추천 타임캡슐 기본 문구 */
  defaultMessage: string;
}

export interface GraduationFortune {
  id: string;
  title: string;
  badge: string;
  emoji: string;
  message: string;
  luckyItem: string;
}

export interface UseCameraReturn {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isReady: boolean;
  isStarting: boolean;
  error: string | null;
  isInAppBrowser: boolean;
  facingMode: 'user' | 'environment';
  isMirrored: boolean;
  startCamera: (facing?: 'user' | 'environment') => Promise<void>;
  stopCamera: () => void;
  toggleFacingMode: () => Promise<void>;
  toggleMirror: () => void;
  captureFrame: () => string | null;
  createSamplePhotos: (mode?: ShootMode) => Promise<CapturedPhoto[]>;
  fileToPhotoDataUrl: (file: File) => Promise<string>;
}
