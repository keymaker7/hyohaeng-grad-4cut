# 효행초등학교 졸업네컷 (2026.12.31) 3인 합동 고도화 명세서 (UPGRADE_SPEC.md)

3인 합동 검토에서 도출된 **12가지 현장 개선 항목(P0~P2 전체)**을 충돌 없이 완벽하게 구현하기 위한 에이전트별 파일 소유권 및 인터페이스 명세입니다.

---

## 1. 대장 (Antigravity) 담당 (완료 및 병렬 진행)
- `src/types/photobooth.ts` 업데이트 완료:
  - `CapturedPhoto`에 `panX?: number` (`-1..1`), `panY?: number` (`-1..1`), `zoom?: number` (`1..2`) 추가
  - `StickerAsset`에 `flippable?: boolean` (한글 글자/말풍선 스티커 반전 실수 방지) 추가
- `src/utils/inAppBrowser.ts` 작성 완료:
  - `getInAppBrowserInfo()`, `openInExternalBrowser(url?)`, `copyCurrentUrl(url?)` 제공
- `index.html`, `public/favicon.svg`, `public/apple-touch-icon.png`, `public/og-card.png`:
  - 카카오톡·e알리미·하이클래스 링크 공유용 Open Graph 대표 카드 이미지(1200×630) 및 학사모 독수리 파비콘 적용 (⚠️ 클로드·코덱스는 `index.html` 및 `public/*` 수정 금지!)

---

## 2. 직원 1: 클로드 (Claude `w1:p2`) 고도화 담당 파일
> ⚠️ 소유 파일만 수정할 것:
> - `src/stickers/graduationStickers.ts`
> - `src/frames/frameThemes.ts`
> - `src/engine/animatedGifExporter.ts` (신규 생성)
> - `src/engine/canvasComposer.ts`
> - `src/hooks/useCamera.ts`

### 클로드 구현 체크리스트
1. **글자형 스티커 반전 방지 & 2×2 자동 꾸미기 이름 보호 영역 (`src/stickers/graduationStickers.ts`)**:
   - 한글 텍스트가 중심인 말풍선(`msg-*`), 명찰(`nameplate`), 실링 스탬프(`stamp-1231`), 제10회 엠블럼(`emblem-10th`), 대나무 배지(`bamboo-badge`), 금메달(`gold-medal`), 트로피(`trophy`), 가랜드(`garland`) 등 좌우반전 시 글자가 거꾸로 보이는 스티커에 `flippable: false` 명시 (독수리·꽃창포·학사모·꽃다발·폭죽·리본·하트·반짝이·왕관·날개·선글라스 등 그림 스티커는 `flippable: true`).
   - `generateMagicStickers(layout, mode)`에서 특히 `grid-2x2` 하단(`y > 0.79`) 학급·이름·타임캡슐 텍스트 영역을 절대 침범하지 않도록 스티커 배치 좌표를 사진 모서리/상단/중앙 교차부 안전지대로 조정!
2. **2×2 행운 부적 스탬프 여백 보정 (`src/frames/frameThemes.ts`)**:
   - `grid-2x2` 푸터에서 `fortuneStamp`가 하단 교훈(`당당하게 · 바르게 · 조화롭게`)과 너무 붙지 않도록 위치·크기·여백을 깔끔하게 다듬기.
3. **컷별 사진 위치·확대 구도 조절 (`panX`, `panY`, `zoom`) 반영 (`src/engine/canvasComposer.ts`)**:
   - `CapturedPhoto`를 슬롯에 그릴 때 `panX` (`-1..1`, 기본 `0`), `panY` (`-1..1`, 기본 `0`), `zoom` (`1..2`, 기본 `1`)을 정확히 적용!
   - 수학 규칙 (UI CSS `object-fit: cover` / 미리보기와 100% 일치해야 함):
     ```ts
     const z = Math.min(2, Math.max(1, photo.zoom ?? 1));
     const px = Math.min(1, Math.max(-1, photo.panX ?? 0));
     const py = Math.min(1, Math.max(-1, photo.panY ?? 0));
     // 기본 cover 크롭 폭·높이 baseSw, baseSh 계산 후:
     const sw = baseSw / z;
     const sh = baseSh / z;
     const sx = ((srcW - sw) / 2) * (1 + px);
     const sy = ((srcH - sh) / 2) * (1 + py);
     ```
   - `asset.flippable === false`인 스티커는 혹시 `placed.flipX`가 넘어와도 반전하지 않도록 방어.
4. **iOS 메모리 최적화·웹폰트 타임아웃 캐시·카톡 공유용 경량 JPEG (`src/engine/canvasComposer.ts`)**:
   - 스티커 이미지 캐시(영구 유지 가능)와 촬영/업로드 사진 이미지 캐시(최대 8장 LRU)를 분리하고, `export function clearPhotoImageCache(): void`를 export하여 새 촬영 시 이전 사진 메모리를 완전히 비울 수 있게 할 것!
   - `ensureFonts`: 타임아웃(예: 1.8~2.0초)이 한 번이라도 발생하면 세션 플래그(`fontLoadTimedOut = true`)를 기록해 학교 와이파이가 느릴 때 매 타이핑마다 2초씩 멈추지 않고 즉시 시스템 폰트로 렌더링할 것!
   - `exportPhotoboothImage(options)` 반환 타입을 확장(기존 필드 100% 유지!):
     ```ts
     export async function exportPhotoboothImage(options: ComposeOptions): Promise<{
       dataUrl: string;
       blob: Blob;          // 고화질 원본 PNG Blob (저장용)
       fileName: string;    // 효행초_졸업네컷_20261231_HHMMSS.png
       shareBlob: Blob;     // 카톡 빠른 전송용 고화질 JPEG (quality 0.92, 흰 배경 보장)
       shareFileName: string; // 효행초_졸업네컷_20261231_HHMMSS.jpg
     }>
     ```
   - `toDataURL` / `toBlob` 추출이 끝난 임시 원본 캔버스는 반환 직전 `canvas.width = 0; canvas.height = 0;`으로 iOS WebKit 백킹 메모리를 즉시 반환!
5. **실제 저장·공유 가능한 '움직이는 졸업네컷' 애니메이션 GIF 생성기 (`src/engine/animatedGifExporter.ts` 생성 및 `canvasComposer.ts`에서 re-export)**:
   - 외부 패키지 설치 없이 순수 TypeScript로 깔끔하고 빠른 **GIF89a 인코더(256색 양자화 + LZW + Netscape 무한 루프 확장)** 구현!
   - `export async function exportAnimated4Cut(options: ComposeOptions): Promise<{ blob: Blob; dataUrl: string; fileName: string }>` (파일명: `효행초_움직이는졸업네컷_20261231_HHMMSS.gif`, `canvasComposer.ts`에서도 동일 이름으로 re-export!).
   - 각 프레임(4컷, 컷당 약 580ms 딜레이)은 선택한 프레임 테마 색상의 깔끔한 미니 폴라로이드/필름 테두리(가로 약 560~600px) 안에 각 컷 사진(`panX/panY/zoom` 및 `filterId` 적용!)과 상단 `HYOHAENG 2026.12.31` · 하단 `학급/이름 + 컷 번호(1/4~4/4)`가 들어간 진짜 인생네컷 움짤이어야 함! 아이폰 사진첩 길게 눌러 저장(`dataUrl`)과 갤럭시 다운로드·카톡 파일 공유(`blob`, `image/gif`) 모두 완벽 작동!
6. **카메라 일시정지/검은 화면 방어·고화소 리사이즈·HEIC 친절 안내 (`src/hooks/useCamera.ts`)**:
   - 전화 수신·제어센터·화면 전환 후 돌아왔을 때 `video.paused`이거나 트랙이 살아있는데 재생이 멈춘 경우 자동 `video.play()` 복구 시도, 그리고 `captureFrame()`에서 `videoWidth === 0` 또는 `readyState < 2`이면 검은 프레임을 찍지 않고 `null`을 반환해 재시도 안내가 뜨게 할 것.
   - `fileToPhotoDataUrl(file)`: 48MP+ 초고화소 사진 디코딩 시 메모리 급증을 줄이도록 개선하고, 디코딩 실패(갤럭시 HEIC/HEIF 등) 시 오류 메시지에 `"열 수 없는 사진 형식(HEIC 등)이에요. 갤러리에서 JPG/PNG 사진을 골라 주세요."`를 명확히 담을 것.

---

## 3. 직원 2: 코덱스 (Codex `w1:p3`) 고도화 담당 파일
> ⚠️ 소유 파일만 수정할 것 (`package.json`, `index.html`, `src/stickers`, `src/frames`, `src/engine`, `src/hooks` 수정 금지):
> - `src/index.css`
> - `src/App.tsx`
> - `src/components/*` (신규 컴포넌트 추가 자유: 예 `ErrorBoundary.tsx`, `PhotoCropModal.tsx`, `InAppBanner.tsx` 등)

### 코덱스 구현 체크리스트
1. **스마트폰 시스템 뒤로가기(`popstate`) & 새로고침 이탈 방지 & 반·이름 유지 리셋 (`src/App.tsx`, `src/index.css`)**:
   - 단계 이동(`landing` → `shooting` → `editor` → `result`) 시 `history.pushState`를 연동하고 `popstate` 이벤트에서 앱이 꺼지지 않고 이전 단계(또는 촬영 사진이 있을 때 확인 모달)로 안전하게 이동하도록 구현.
   - 촬영/업로드한 사진이 1장이라도 있을 때 브라우저 새로고침/탭 닫기 시 `beforeunload` 경고 연결 + `html, body`에 `overscroll-behavior-y: contain`을 적용해 모바일 당겨서 새로고침 사고 방지.
   - `ErrorBoundary` 컴포넌트로 전체 앱을 감싸 예기치 못한 구형 브라우저 예외 시에도 흰 화면 대신 친절한 복구 버튼을 보여줄 것.
   - `"새로운 포즈로 한 장 더 찍기"`(새로 시작) 실행 시 사진·스티커·운세만 비우고 사용자가 입력해 둔 **`학급(className)`, `이름(participantNames)`, `회차(editionLabel)`, `선택한 프레임/레이아웃/모드`는 그대로 유지**해 연속 촬영 편의성 극대화 (+ `clearPhotoImageCache()` 호출로 이전 사진 메모리 정리!).
   - `upload()` 실패 시 파일 오류가 있으면 HEIC 안내를 포함한 친절한 문구 표시.
2. **카카오톡 등 인앱 브라우저 원탭 탈출 배너 (`src/utils/inAppBrowser.ts` 활용)**:
   - `getInAppBrowserInfo().isInApp`일 때 상단(및 촬영/저장 안내 영역)에 다정한 배너/버튼 표시:
     - `canAutoOpenExternal`이면 **[🌐 사파리·크롬으로 바로 열기]** 버튼(`openInExternalBrowser()`) 제공!
     - 수동 전환이 필요한 환경(iOS 인스타/네이버 등)이면 **[주소 복사]**(`copyCurrentUrl()`) + `"우측 상단 ··· 메뉴에서 '다른 브라우저로 열기'를 눌러 주세요"` 안내 표시!
3. **컷별 사진 위치·확대 구도 조절 UI (`ShootingScreen.tsx` 및 필요 시 `StudioEditorScreen` 진입 전/편집 모달)**:
   - 세로 3:4 앨범 사진을 넣었을 때 이마나 턱이 잘리지 않도록, 찍거나 불러온 컷을 선택했을 때 **[✥ 사진 위치·크기 맞추기]**(또는 미리보기 위에서 손가락 드래그로 `panX`/`panY` 이동 + 확대 슬라이더 `zoom 1.0~2.0` + `[가운데 초기화]`) 기능을 직관적으로 제공!
   - 라이브 뷰파인더/미리보기에서도 `panX`, `panY`, `zoom`이 즉시 반영되어 보이고, `camera.error`가 있을 때 클로드의 원인별 한국어 안내 문구(`camera.error`)를 그대로 노출할 것.
4. **소형 폰(360px·iPhone SE) 스티커 확대 편집 & 구형 아이폰(`cqh`/`<dialog>`) 완벽 호환 (`StickerStage.tsx`, `StudioEditorScreen.tsx`, `Modal.tsx`, `index.css`)**:
   - 구형 iOS 15 Safari 대응: `cqh` 미지원 브라우저에서도 `.board` 크기가 0이 되지 않도록 안전한 CSS/JS 크기 계산 폴백(`@supports` 또는 `ResizeObserver` 컨테이너 치수 계산) 적용, 그리고 `Modal.tsx`에서 `HTMLDialogElement.prototype.showModal` 미지원 시 안전한 오버레이 `div[role="dialog"]` 폴백 제공!
   - 소형 화면 편집성 대폭 강화:
     - 스티커 최소 터치 히트 영역 `44×44px` 이상 보장 & 회전/크기 핸들 터치 영역 확대(36~40px 히트박스).
     - `확대(전체 보기)` 모드일 때 세로 네컷을 **넓직하게 키워(예: 가로 폭 2~2.4배 확대 + 상/중/하 부드러운 스크롤 또는 구간 이동 버튼 `상단 / 중단 / 하단`)** 작은 폰에서도 학부모님이 손가락으로 스티커를 정교하게 붙일 수 있게 개선!
     - 새 스티커 추가 시 사진 슬롯 정중앙(얼굴 위치)을 피해 슬롯 모서리/경계 근처에 놓이도록 초기 좌표 개선.
     - 선택된 스티커의 `getStickerById(s.stickerId)?.flippable === false`이면 `[반전]` 버튼을 `disabled` 처리(글자 뒤집힘 방지!).
     - `StickerStage`에서 미리보기 `<canvas>` 교체 직전 기존 `canvas` 요소가 있으면 `oldCanvas.width = 0; oldCanvas.height = 0;`으로 iOS 메모리 즉시 해제!
     - iPhone SE 등 낮은 화면(`max-height: 640px`)에서도 하단 `[졸업네컷 인화하기]` 버튼이 잘리지 않도록 `.editor` 레이아웃 유연화.
5. **결과 화면 저장 최우선 배치 · 갤럭시 Blob 다운로드 · 실제 '움직이는 네컷 GIF' 저장·공유 (`PrintResultScreen.tsx`)**:
   - **레이아웃 순서 개선**: 인화된 사진 바로 아래에 **[📥 고화질 사진 저장]** & **[📤 카카오톡·가족에게 공유]** 버튼을 최우선 배치하고, 그 아래에 **'2027 중학교 응원 캡슐(행운 부적 뽑기)'**을 배치해 어르신·학부모님이 저장 버튼을 즉시 찾을 수 있게 개선!
   - **갤럭시 대용량 다운로드 해결**: `<a download>` 저장 시 `data:` URL 대신 `URL.createObjectURL(image.blob)`을 사용하고 클릭 후 메모리 해제(`setTimeout(() => URL.revokeObjectURL(url), 10000)`).
   - **카톡 빠른 공유**: `navigator.share` 호출 시 정지 사진은 용량이 가볍고 전송이 빠른 `image.shareBlob`(`image.shareFileName`, JPEG)을 우선 사용(실패 시 PNG `image.blob` 폴백).
   - **실제 움직이는 네컷(GIF) 저장·공유**: 상단 탭에서 `[움직이는 네컷]`을 선택하면 `exportAnimated4Cut(design)`으로 실제 애니메이션 GIF를 생성해 보여주고, 저장/공유 버튼이 **[📥 움직이는 네컷(GIF) 저장]** / **[📤 움직이는 네컷 공유]**로 동작해 아이폰(길게 눌러 사진첩 저장 모달 `gif.dataUrl` 지원!)과 갤럭시·카톡 모두에서 실제 움직이는 움짤 파일로 간직할 수 있게 구현!
6. **선생님용 QR 포스터 전자칠판 모드 & A4 인쇄 보강 (`TeacherQrModal.tsx`, `index.css`)**:
   - `[📋 주소 복사]` 버튼(`copyCurrentUrl(url)` + 복사 완료 피드백) 및 교실 TV·전자칠판에 꽉 차게 띄우는 **[📺 전자칠판 전체화면 표시]** 모드(전체화면 토글 또는 입력폼 숨김 크게 보기) 추가!
   - `@media print`에 `@page { size: A4 portrait; margin: 10mm; }` 명시해 A4 1장에 깔끔하게 출력 보장.
