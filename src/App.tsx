import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, QrCode, Volume2, VolumeX, X } from 'lucide-react';
import { HYOHAENG_SCHOOL_INFO as school, POSE_MISSIONS } from './data/hyohaengContent';
import type { AppStep, CapturedPhoto, ComposeOptions, GraduationFortune, ShootMode } from './types/photobooth';
import { useCamera } from './hooks/useCamera';
import { soundEffects } from './engine/soundEffects';
import { LandingScreen } from './components/LandingScreen';
import { ShootingScreen } from './components/ShootingScreen';
import { StudioEditorScreen } from './components/StudioEditorScreen';
import { PrintResultScreen } from './components/PrintResultScreen';
import { TeacherQrModal } from './components/TeacherQrModal';
import { Backdrop } from './components/Artwork';
import { dismissModal, Modal } from './components/Modal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InAppBanner } from './components/InAppBanner';
import { clearPhotoImageCache } from './engine/canvasComposer';

const titles = { landing: school.schoolName, shooting: '촬영 부스', editor: '꾸미기 스튜디오', result: '나의 졸업네컷' };
const steps: AppStep[] = ['landing', 'shooting', 'editor', 'result'];
function initialDesign(): ComposeOptions {
  return {
    photos: [null, null, null, null], stickers: [], layout: 'strip-4',
    themeId: 'hyohaeng-royal', filterId: 'original',
    meta: { editionLabel: school.defaultEdition, participantNames: '', className: school.classPresets[school.classPresets.length - 1],
      capsuleMessage: POSE_MISSIONS.friends.defaultMessage },
  };
}

export default function App() {
  return <ErrorBoundary><Booth/></ErrorBoundary>;
}

function Booth() {
  const [step, setStep] = useState<AppStep>('landing');
  const [mode, setMode] = useState<ShootMode>('friends');
  const [design, setDesign] = useState(initialDesign);
  const [fortune, setFortune] = useState<GraduationFortune>();
  const [muted, setMuted] = useState(() => soundEffects.isMuted());
  const [modal, setModal] = useState<'qr' | 'reset'>();
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [autoStart, setAutoStart] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const target = useRef<number | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const camera = useCamera();
  const update = (change: Partial<ComposeOptions>) => setDesign(d => ({ ...d, ...change }));
  const hasPhotos = design.photos.some(Boolean);
  const session = useRef(Date.now().toString(36));
  const resetting = useRef(false);
  const route = (page: AppStep, qr = false) => ({booth:session.current, page, qr});

  useEffect(() => {
    history.replaceState(route('landing'), '');
    const restore = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => { history.scrollRestoration = restore; };
  }, []);

  // iOS 15 초기 버전은 주소창이 차지하는 높이를 100vh에 포함한다.
  useEffect(() => {
    if (window.CSS?.supports('height', '100dvh')) return;
    const root = document.documentElement;
    function measure() {
      root.style.setProperty('--viewport-height', window.innerHeight + 'px');
    }
    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
      root.style.removeProperty('--viewport-height');
    };
  }, []);

  useEffect(() => {
    if (!hasPhotos) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasPhotos]);

  useEffect(() => {
    function onPop(event: PopStateEvent) {
      const state = event.state;
      if (resetting.current) {
        resetting.current = false;
        history.replaceState(route('landing'), '');
        return;
      }
      if (modal === 'qr') { setModal(undefined); return; }
      if (busy || dismissModal()) {
        history.pushState(route(step), '');
        return;
      }
      if (state?.booth !== session.current || !steps.includes(state.page)) {
        history.replaceState(route(step), '');
        return;
      }
      if (state.qr) { setModal('qr'); return; }
      const next: AppStep = state.page;
      if (next === 'landing' && hasPhotos) {
        history.pushState(route(step), '');
        setModal('reset');
        return;
      }
      if ((next === 'editor' || next === 'result') && !design.photos.every(Boolean)) {
        history.replaceState(route(step), '');
        return;
      }
      show(next);
    }
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  });

  useEffect(() => {
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [step]);

  function show(next: AppStep, start = false) {
    if (step === 'shooting') camera.stopCamera();
    setNotice('');
    setAutoStart(start);
    setStep(next);
  }
  function go(next: AppStep, start = false) {
    // 앨범·샘플에서 편집기로 직행해도 뒤로 가면 사진 교체가 가능하다.
    for (let i = steps.indexOf(step)+1; i <= steps.indexOf(next); i++) {
      history.pushState(route(steps[i]), '');
    }
    show(next, start);
  }
  function reset() {
    clearPhotoImageCache();
    setDesign(d => ({...d, photos:[null,null,null,null], stickers:[], meta:{...d.meta, fortuneStamp:undefined}}));
    setFortune(undefined);
    setModal(undefined);
    resetting.current = true;
    session.current = Date.now().toString(36);
    history.go(-steps.indexOf(step));
    show('landing');
  }
  function pick(slot: number | null) {
    target.current = slot;
    if (!picker.current) return;
    picker.current.multiple = slot === null;
    picker.current.click();
  }

  // 여러 장을 순서대로 줄여서 휴대폰 메모리 사용량을 낮춘다.
  async function upload(files: File[]) {
    if (!files.length) return;
    const slot = target.current;
    const photos = [...design.photos];
    const indices = slot === null ? [0, 1, 2, 3].filter(i => !photos[i]) : [slot];
    const count = Math.min(indices.length, files.length);
    let failure = '';
    for (let j = 0; j < count; j++) {
      setBusy('사진 불러오는 중 · ' + (j + 1) + ' / ' + count);
      try {
        const dataUrl = await camera.fileToPhotoDataUrl(files[j]);
        const i = indices[j];
        photos[i] = { dataUrl, id: 'album-' + Date.now() + '-' + i, capturedAt: Date.now(), source: 'upload', slotIndex: i };
      } catch (error) {
        failure = error instanceof Error && /[가-힣]/.test(error.message) ? error.message : '사진을 열 수 없어요.';
      }
    }
    update({ photos });
    setBusy('');
    if (step === 'landing' && photos.some(Boolean)) go(photos.every(Boolean) ? 'editor' : 'shooting');
    if (failure) setNotice(failure.includes('HEIC') ? failure : failure+' HEIC 사진은 JPG나 PNG로 바꿔 주세요.');
    else if (files.length > count) setNotice('빈칸 수만큼 앞에서부터 ' + count + '장을 넣었어요.');
    else setNotice('');
  }

  async function sample() {
    setBusy('샘플 사진을 준비하고 있어요');
    try {
      const photos = await camera.createSamplePhotos(mode);
      update({ photos });
      go('editor');
    } catch { setNotice('샘플을 불러오지 못했어요. 다시 시도해 주세요.'); }
    finally { setBusy(''); }
  }

  return <>
    <Backdrop />
    <main className={'booth ' + step}>
      <header className="topbar">
        {step === 'landing' ? <span className="brand"><Camera size={21} /></span>
          : <button className="icon" onClick={() => history.back()} disabled={!!busy}
              aria-label={step === 'editor' ? '촬영 부스로 돌아가 사진 교체' : step === 'result' ? '다시 꾸미기' : '입장 화면으로 돌아가기'}><ArrowLeft /></button>}
        <h1 ref={title} tabIndex={-1}>{titles[step]}</h1>
        {step === 'landing' && <button className="teacher" onClick={() => {
          history.pushState(route('landing', true), ''); setModal('qr');
        }}><QrCode size={16}/>선생님용 QR</button>}
        <button className="icon" aria-label={muted ? '소리 켜기' : '소리 끄기'} onClick={() => {
          soundEffects.setMuted(!muted);
          setMuted(!muted);
          if (muted) soundEffects.playTick();
        }}>{muted ? <VolumeX/> : <Volume2/>}</button>
      </header>
      <input ref={picker} type="file" hidden accept="image/*" onChange={e => {
        const files = Array.from(e.currentTarget.files ?? []);
        e.currentTarget.value = '';
        void upload(files);
      }}/>
      {notice && <div className="notice" role="status">{notice}<button className="icon" aria-label="안내 닫기" onClick={() => setNotice('')}><X/></button></div>}
      {step === 'landing' && <InAppBanner/>}
      {step === 'landing' && <LandingScreen {...{design, update, mode}} selectMode={m => {
        setMode(m);
        update({meta: {...design.meta, capsuleMessage: POSE_MISSIONS[m].defaultMessage}});
      }} shoot={() => go('shooting', true)} album={() => pick(null)} sample={sample}/>}
      {step === 'shooting' && <ShootingScreen {...{camera, autoStart, mode, pick}} paused={!!modal || !!busy}
        photos={design.photos} layout={design.layout} onPhotos={(photos: (CapturedPhoto | null)[]) => update({photos})}
        done={() => go('editor')}/>}
      {step === 'editor' && <StudioEditorScreen {...{design, mode, update}} done={() => go('result')}/>}
      {step === 'result' && <PrintResultScreen {...{design, fortune, setFortune, update}} reset={() => setModal('reset')}/>}
      {busy && <div className="loading" role="status"><span className="spinner"/>{busy}</div>}
    </main>
    {modal === 'qr' && <TeacherQrModal close={() => history.back()}/>}
    {modal === 'reset' && <Modal title="처음으로 돌아갈까요?" close={() => setModal(undefined)}>
      <p>사진·스티커·행운 부적은 지우고 반과 이름, 프레임 설정은 그대로 둘게요. 간직할 사진은 먼저 저장해 주세요.</p>
      <div className="pair"><button className="secondary" onClick={() => setModal(undefined)}>계속 만들기</button>
        <button className="primary" onClick={reset}>새로 시작</button></div>
    </Modal>}
  </>;
}
