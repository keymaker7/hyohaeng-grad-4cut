# 효행초등학교 졸업네컷 (2026.12.31) 3인 에이전트 협업 아키텍처

## 학교 및 행사 컨텍스트
- **학교명**: 효행초등학교 (경기도 화성시 봉담읍, 2017년 개교 → 기본 **제10회 졸업식**)
- **졸업식 일자**: **2026년 12월 31일** (`2026. 12. 31.` — 연말 & 새 출발의 특별한 의미!)
- **학교 상징**:
  - 교훈: `당당하게 · 바르게 · 조화롭게`
  - 교화: `꽃창포` (보라/붓꽃)
  - 교목: `대나무` (푸른 성장)
  - 교조: `독수리` (당당한 비상)
- **핵심 가치**: 스마트폰 QR 접속 즉시 촬영/앨범 업로드 가능, 서버 전송 없는 **100% 기기 내(Client-side) 개인정보 안심 처리**, 초6 학생과 학부모·선생님 모두에게 유쾌하고 감동적인 추억 선사.

---

## 파일 소유권 및 인터페이스 계약 (충돌 방지 엄수)

### 1. 대장 (Antigravity) 소유 파일 (작성 완료 — 읽기 전용으로 import)
- `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`
- `src/types/photobooth.ts` — 모든 공통 타입 및 `LAYOUT_GEOMETRIES`
- `src/data/hyohaengContent.ts` — `HYOHAENG_SCHOOL_INFO`, `POSE_MISSIONS`, `CAPSULE_MESSAGE_PRESETS`, `GRADUATION_FORTUNES`, `drawRandomFortune`
- `src/utils/qrGenerator.ts` — `generateBoothQrDataUrl`

### 2. 직원 1: 클로드 (Claude `w1:p2`) 소유 파일 (코어 엔진 & 졸업 그래픽 에셋)
> ⚠️ `src/App.tsx`, `src/index.css`, `src/components/*` 는 코덱스 영역이므로 절대 수정하지 말 것.

1. **`src/stickers/graduationStickers.ts`**
   - `export const STICKER_CATEGORIES: { id: StickerCategory; label: string; emoji: string }[]` (`hyohaeng`: 효행초 상징, `graduation`: 졸업 필수템, `message`: 말풍선·감사, `deco`: 포꾸 파츠)
   - `export const GRADUATION_STICKERS: StickerAsset[]` (최소 24종 고퀄리티 커스텀 SVG 일러스트 스티커:
     - `hyohaeng`: 학사모 쓴 아기 독수리 캐릭터, 꽃창포 부케, 푸른 대나무 배지, `효행초 졸업생` 명찰, `2026.12.31` 기념 실링 스탬프, `제10회 졸업` 금박 엠블럼
     - `graduation`: 입체 학사모(금색 태슬), 빨간 리본 졸업장 두루마리, 풍성한 졸업 꽃다발, `6년 개근·성장` 금메달, 축하 폭죽, 졸업 트로피
     - `message`: 초6 감성 말풍선·타이포 배지 — `"초딩 탈출! 중딩 시동"`, `"우리 우정 포에버"`, `"엄마 아빠 감사합니다"`, `"선생님 사랑해요"`, `"중학교 가서도 연락해!"`, `"잘 자랐다!"`
     - `deco`: 탑로더/포꾸 감성 리본, 반짝이 스파클, 왕관, 하트 스티커, 천사 날개, 픽셀 선글라스)
   - 각 SVG는 `encodeURIComponent` 기반 `data:image/svg+xml;charset=utf-8,...` `dataUrl`로 즉시 `<img>` 및 `Canvas` `drawImage`에서 100% 깨짐 없이 로드되어야 함 (외부 폰트 의존 없이 SVG 도형+한글 시스템/웹폰트 fallback 깔끔하게!).
   - `export function getStickerById(id: string): StickerAsset | undefined`
   - `export function generateMagicStickers(layout: LayoutType, mode: ShootMode): PlacedSticker[]` — 컷 중앙(얼굴 위치)을 가리지 않고 모서리/테두리/헤더 경계에 어울리는 스티커 6~8개를 감각적인 각도로 자동 배치하는 '✨ 마법 자동 꾸미기' 함수!

2. **`src/frames/frameThemes.ts`**
   - `export const FRAME_THEMES: FrameTheme[]` (`FrameThemeId` 6종 모두 포함: `hyohaeng-royal`, `iris-dream`, `winter-1231`, `chalkboard-memory`, `y2k-highteen`, `bamboo-eagle`)
   - `export const PHOTO_FILTERS: PhotoFilterOption[]` (`PhotoFilterId` 5종 모두 포함)
   - `export function getFrameThemeById(id: FrameThemeId): FrameTheme`
   - `export function getPhotoFilterById(id: PhotoFilterId): PhotoFilterOption`
   - `export function drawFrameBackground(ctx: CanvasRenderingContext2D, themeId: FrameThemeId, layout: LayoutType): void` — 단순 단색이 아니라 그라데이션, 금박 테두리, 꽃창포 실루엣, 12.31 눈송이 패턴, 칠판 나무 테두리+분필 가루 질감, Y2K 체크무늬/스파클, 대나무 잎 일러스트 등 진짜 인생네컷 한정판 프레임 수준의 디테일 드로잉!
   - `export function drawFrameHeaderAndFooter(ctx: CanvasRenderingContext2D, themeId: FrameThemeId, layout: LayoutType, meta: CustomTextMeta): void` — 상단 타이틀(`HYOHAENG ELEMENTARY · 2026. 12. 31.` / 회차)과 하단 학급·이름, 타임캡슐 한 줄 편지, 실제 바코드 그래픽 + `20261231-HYOHAENG` 시리얼, 교훈(`당당하게 · 바르게 · 조화롭게`), 선택적 `fortuneStamp` 배지 드로잉!

3. **`src/engine/soundEffects.ts`**
   - Web Audio API 합성 사운드 (외부 mp3 없이 iOS/Android 터치 언락 대응):
   - `export const soundEffects = { playTick(): void; playFinalBeep(): void; playShutter(): void; playSparkle(): void; playPrintSlide(): void; playFanfare(): void; setMuted(muted: boolean): void; isMuted(): boolean; }`

4. **`src/engine/canvasComposer.ts`**
   - `export async function composePhotoboothCanvas(options: ComposeOptions): Promise<HTMLCanvasElement>`
     - `document.fonts?.ready` 대기 (타임아웃 보호 포함)
     - `LAYOUT_GEOMETRIES[options.layout]` 및 `scale` 적용
     - 배경 드로잉 → 각 슬롯 `object-fit: cover` 크롭 + 둥근 모서리 클리핑 + 사진 필터 적용(주의: iOS Safari Canvas는 `ctx.filter` 미지원 버전이 있으므로, `ctx.filter` 지원 여부 체크 후 미지원 시 픽셀 보정 또는 컬러 오버레이/밝기 블렌딩 fallback 반드시 포함!) → 빈 슬롯일 경우 세련된 플레이스홀더 표시 → 헤더/푸터 드로잉 → `!options.excludeStickers` 일 때 `PlacedSticker` 정규화 좌표(`x * width`, `y * height`, `widthRatio * width`, `aspectRatio`, `rotation`, `flipX`)로 정확히 합성!
   - `export async function exportPhotoboothImage(options: ComposeOptions): Promise<{ dataUrl: string; blob: Blob; fileName: string }>`
     - 파일명 예: `효행초_졸업네컷_20261231_${시간}.png`

5. **`src/hooks/useCamera.ts`**
   - `export function useCamera(initialFacing?: 'user' | 'environment'): UseCameraReturn`
   - 모바일 Safari / Android Chrome 호환 (`playsInline`, `muted`, `autoPlay`, 이상적인 해상도 `1280x960` 이상 요청)
   - 카카오톡/인스타그램/네이버 인앱 브라우저 User-Agent 감지 (`isInAppBrowser`)
   - `captureFrame()`: 현재 비디오 프레임을(`isMirrored` 일 경우 좌우반전 그려서) 고화질 JPEG/PNG dataUrl로 캡처
   - `fileToPhotoDataUrl(file: File)`: 갤러리 업로드 이미지를 적절한 최대 크기(1600px)로 리사이즈하여 dataUrl 반환
   - `createSamplePhotos(mode?: ShootMode)`: 카메라가 없는 PC나 빠른 미리보기 체험을 위해, 효행초 졸업 일러스트(독수리·학사모·꽃창포·칠판 추억 장면 4컷)가 예쁘게 그려진 샘플 사진 4장(`CapturedPhoto[]`)을 Canvas로 즉시 생성해 반환!

---

### 3. 직원 2: 코덱스 (Codex `w1:p3`) 소유 파일 (전체 UI/UX 총괄)
> ⚠️ 클로드가 작성하는 `src/stickers/*`, `src/frames/*`, `src/engine/*`, `src/hooks/*` 는 위의 공개 시그니처대로 import만 하고 직접 수정하지 말 것!

- `src/index.css` 및 `src/App.tsx`, `src/components/*` 전체 UI 설계·구현:
  1. **모바일 퍼스트 감성 포토부스 디자인**:
     - 스마트폰 한 손 조작에 최적화된 세련된 UI (실제 성수동 프리미엄 인생네컷 부스에 들어온 듯한 웜 크림 & 딥 네이비 & 골드 포인트, PC 접속 시에도 중앙 모바일 부스 프레임 + 주변 축제 무드 배경으로 멋지게 표현)
     - 한국어 주석 및 직관적이고 다정한 한국어 UX 문구 (학부모님·조부모님도 헤매지 않는 큼직하고 명확한 버튼!)
  2. **Step 1 — 부스 입장 화면 (`LandingScreen`)**:
     - `효행초등학교 2026. 12. 31. 졸업네컷` 스페셜 헤더 & D-Day/기념 배지, 교화(꽃창포)·교조(독수리)·연말 눈꽃 감성 비주얼
     - 촬영 모드 선택 (`단짝 친구와` / `부모님·가족과` / `선생님과 함께` / `나만의 졸업 프로필`)
     - 프레임 레이아웃 선택 (`인생네컷 세로형` vs `포토카드 2×2형` 시각적 아이콘 비교)
     - 우리 반 빠른 선택(`6학년 1반`~`8반` 또는 직접 입력) & 이름 입력
     - 주요 진입 버튼 3종: **[📸 카메라로 4컷 촬영하기]**, **[🖼️ 앨범 사진 4장으로 만들기]** (이미 찍은 졸업식 사진 활용!), **[✨ 샘플 사진으로 미리 체험]**
     - 하단 **🔒 개인정보 안심 배지** ("촬영한 사진은 서버로 전송되지 않으며 내 휴대폰 안에서만 안전하게 만들어집니다") + 우측 상단 **[선생님용 QR 포스터]** 버튼 & 음소거 토글
  3. **Step 2 — 촬영 부스 화면 (`ShootingScreen`)**:
     - 상단 **포즈 디렉터 배너**: 선택한 모드의 현재 컷(`1~4컷`) 포즈 미션 표시 (랜덤 포즈 바꾸기 버튼 포함)
     - 라이브 카메라 뷰파인더 (`playsInline`), 전/후면 카메라 전환, 좌우반전 토글, 타이머(`3초` / `5초` / `수동`) 선택, 자동 4컷 연속 촬영 & 1컷씩 촬영 지원
     - 3·2·1 대형 카운트다운 오버레이 + 경쾌한 사운드(`soundEffects`) + 촬영 순간 화이트 플래시 연출
     - 하단 4컷 필름 슬롯 바: 찍힌 컷 확인, **특정 컷 탭해서 재촬영 또는 앨범 사진으로 교체** 가능! 인앱 브라우저이거나 카메라 권한 거부 시에도 당황하지 않고 즉시 **컷별 사진 선택/앨범 업로드**로 자연스럽게 이어지는 폴백 UI!
  4. **Step 3 — 졸업네컷 꾸미기 스튜디오 (`StudioEditorScreen`)**:
     - 상단 라이브 프리뷰 영역:
       - `composePhotoboothCanvas({ ..., excludeStickers: true, scale: 0.55 })`로 렌더링한 프레임+사진 배경 위에, `LAYOUT_GEOMETRIES[layout]` 비율과 정확히 일치하는 인터랙티브 스티커 오버레이 배치!
       - 스티커 터치/마우스 포인터(`PointerEvents`) 드래그 이동 + 선택된 스티커 모서리 크기/회전 조절 핸들 **AND** 학부모님도 쓰기 쉬운 하단/플로팅 `[크기 -/+] [회전 ↺/↻] [반전 ⇄] [복제] [삭제 ✕]` 미니 컨트롤 바 병행 제공!
       - 원탭 **[✨ 마법 자동 꾸미기]** 버튼 (`generateMagicStickers`) & **[초기화]** 버튼
     - 하단 탭 스튜디오 패널:
       - `[프레임 6종]` (효행 네이비&골드, 꽃창포 드림, 12.31 윈터 스노우, 6학년 칠판, Y2K 하이틴, 대나무&독수리)
       - `[졸업 스티커]` (카테고리 필터: `효행초 상징` / `졸업 필수템` / `말풍선·감사` / `포꾸 파츠`)
       - `[사진 필터 5종]` (`PHOTO_FILTERS`)
       - `[타임캡슐 문구]` (회차·학급·이름 수정, 한 줄 메시지 입력 + `CAPSULE_MESSAGE_PRESETS` 원탭 추천 칩!)
     - **[🖨️ 졸업네컷 인화하기]** 완료 버튼
  5. **Step 4 — 인화 슬롯 & 행운 캡슐 결과 화면 (`PrintResultScreen`)**:
     - 실제 포토부스 출력구에서 사진이 위에서 아래로 스르륵 인화되어 나오는 감성 애니메이션 + `canvas-confetti` 축하 꽃가루 & `soundEffects.playPrintSlide()` / `playFanfare()`!
     - **[🎞️ 완성된 졸업네컷 보기]** ↔ **[⚡ 움직이는 4컷 움짤(루프) 보기]** 전환 토글 (4장의 사진이 실제 인생네컷 QR 영상처럼 통통 튀며 연속 재생되는 뷰!)
     - **🔮 재미 & 의미 요소 — '2027 중학교 응원 행운 캡슐 뽑기'**:
       - 버튼 탭 시 캡슐이 열리며 `drawRandomFortune()`으로 중학교 행운 부적 카드 획득! 원하면 **"이 행운 스탬프를 내 사진 하단에도 찍기"** 토글로 사진에 즉시 반영 가능!
     - 완벽한 모바일 저장 & 공유 UX:
       - **[📥 고화질 이미지 저장]** (`<a download>` + iOS 인앱 브라우저 대비 **[길게 눌러 사진첩에 저장하기]** 전체화면 이미지 모달 안내 지원!)
       - **[📤 카카오톡 / 가족에게 공유하기]** (`navigator.share` 파일 공유 지원 시 네이티브 공유 시트 호출)
       - **[🔄 새로운 포즈로 한 장 더 찍기]**
  6. **선생님용 QR 포스터 모달 (`TeacherQrModal`)**:
     - 졸업식 당일 교실 대형 TV나 전자칠판에 띄워두거나 인쇄할 수 있는 품격 있는 포스터 화면 (`generateBoothQrDataUrl` 사용, 접속 주소 커스텀 입력 가능, 효행초 교훈·날짜·참여 방법 3단계 안내 포함)
