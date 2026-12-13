import { useEffect, useRef, useState } from 'react';
import { Camera, Check, ChevronRight, Crop, FlipHorizontal2, ImagePlus, Images, Layers, Plus, RefreshCw, Shuffle, SwitchCamera, Timer, X } from 'lucide-react';
import { LAYOUT_GEOMETRIES, type CapturedPhoto, type LayoutType, type ShootMode, type UseCameraReturn } from '../types/photobooth';
import { POSE_MISSIONS } from '../data/hyohaengContent';
import { soundEffects } from '../engine/soundEffects';
import { InAppBanner } from './InAppBanner';
import { cropStyle, PhotoCropModal } from './PhotoCropModal';

interface Props {
  camera: UseCameraReturn;
  mode: ShootMode;
  photos: (CapturedPhoto | null)[];
  layout: LayoutType;
  paused: boolean;
  autoStart: boolean;
  pick: (i: number | null) => void;
  onPhotos: (photos: (CapturedPhoto | null)[]) => void;
  done: () => void;
}

export function ShootingScreen({camera, mode, photos, layout, autoStart, paused, pick, onPhotos, done}: Props) {
  const empty = photos.findIndex(p => !p);
  const full = empty === -1;
  const [focus, setFocus] = useState(full ? 0 : empty);
  const [review, setReview] = useState(full);
  const [cropping, setCropping] = useState(false);
  const [timer, setTimer] = useState(3);
  const [sequence, setSequence] = useState<number[]>([]);
  const [count, setCount] = useState(0);
  const tick = useRef<number | undefined>(undefined);
  const [flash, setFlash] = useState(0);
  const [issue, setIssue] = useState('');
  const [missions, setMissions] = useState([0,1,2,3]);
  const slot = LAYOUT_GEOMETRIES[layout].slots[0];
  const active = sequence.length > 0;
  const current = photos[focus];
  const previewing = !!current && review;
  const live = camera.isReady && !previewing;
  const poses = POSE_MISSIONS[mode].cuts;
  const pose = poses[missions[focus]].replace(/^\d컷:\s*/, '');
  const pending = [0,1,2,3].map(i => (i+focus)%4).filter(i => !photos[i]);
  // 즉시 촬영을 선택해도 연속 촬영에서는 다음 포즈를 준비할 시간을 준다.
  const interval = timer || 3;
  const lastPhotos = useRef(photos);

  function cancel() {
    window.clearTimeout(tick.current);
    setSequence([]);
    setCount(0);
  }
  function start() {
    setReview(false);
    setIssue('');
    if (!camera.isReady && !camera.isStarting) {
      void camera.startCamera().catch(() => setIssue('카메라 권한을 확인해 주세요.'));
    }
  }

  useEffect(() => {
    if (!autoStart) return;
    const id = window.setTimeout(start, 0);
    return () => window.clearTimeout(id);
  }, [autoStart]);

  // 앨범에서 바꾼 경우에만 선택 위치를 다시 맞춘다.
  useEffect(() => {
    const changed = photos.findIndex((p,i) => p?.source === 'upload' && p.id !== lastPhotos.current[i]?.id);
    lastPhotos.current = photos;
    if (changed < 0) return;
    setFocus(full ? changed : empty);
    setReview(full);
  }, [photos, full, empty]);

  function begin(queue: number[]) {
    if (!live || paused || active || !queue.length) return;
    setIssue('');
    setFocus(queue[0]);
    if (queue.length === 1 && timer === 0) {
      capture(queue);
      return;
    }
    setSequence(queue);
    setCount(interval);
  }

  function capture(queue: number[]) {
    // '지금 바로 찍기'를 누르면 해당 컷의 자동 셔터 예약부터 취소한다.
    window.clearTimeout(tick.current);
    if (paused || document.hidden || !camera.isReady || !queue.length) return cancel();
    const [index, ...rest] = queue;
    let dataUrl: string | null = null;
    try { dataUrl = camera.captureFrame(); } catch { /* 아래에서 교체 방법도 안내한다. */ }
    if (!dataUrl) {
      cancel(); setIssue('촬영이 멈췄어요. 다시 찍거나 앨범에서 골라 주세요.'); return;
    }
    const next = photos.slice();
    next[index] = { id: 'shot-' + Date.now(), dataUrl, capturedAt: Date.now(), source: 'camera', slotIndex: index };
    onPhotos(next);
    soundEffects.playShutter();
    setFlash(n => n + 1);
    setSequence(rest);
    setCount(rest.length ? interval : 0);
    // 한 장 촬영과 연속 촬영의 마지막 컷은 방금 찍은 사진에서 멈춘다.
    setFocus(rest[0] ?? index);
    setReview(rest.length === 0);
  }
  // 카메라 훅이 다시 렌더링되어도 예약된 초는 한 번만 흐른다.
  const shootNow = useRef(capture);
  shootNow.current = capture;
  useEffect(() => {
    if (!active) return;
    if (paused || !camera.isReady) { cancel(); return; }
    const onHide = () => { if (document.hidden) cancel(); };
    document.addEventListener('visibilitychange', onHide);
    if (count === 1) soundEffects.playFinalBeep();
    else soundEffects.playTick();
    tick.current = window.setTimeout(() => {
      if (document.hidden) return cancel();
      if (count > 1) setCount(count - 1);
      else shootNow.current(sequence);
    }, 1000);
    return () => { window.clearTimeout(tick.current); document.removeEventListener('visibilitychange', onHide); };
  }, [sequence, count, paused, active, camera.isReady]);

  return <div className="shoot-body">
    {!previewing && !active && !live && <InAppBanner hasPhotos={photos.some(Boolean)}/>}
    <div className="director">
      <div aria-live="polite"><small>POSE {focus+1} / 4</small>
        <strong>{previewing ? (focus+1) + '컷 · 이 사진이 마음에 드나요?' : pose}</strong>
      </div>
      {!previewing && <button className="icon" aria-label="다른 포즈 추천" disabled={active} onClick={() =>
        setMissions(missions.map((m,i) => i===focus ? (m+1+Math.floor(Math.random()*3))%4 : m))
      }><Shuffle/></button>}
    </div>
    <div className={'finder ' + layout} style={{aspectRatio: slot.width + ' / ' + slot.height}}>
      <video autoPlay playsInline muted ref={camera.videoRef} style={{transform: camera.isMirrored ? 'scaleX(-1)' : undefined, opacity: live ? 1 : 0}} />
      {previewing && <img src={current.dataUrl} style={cropStyle(current)} alt={focus+1+'컷 미리보기'}/>}
      {live && <>
        <div className="sight"/><div className="camera-actions">
          <button className="icon" disabled={active} aria-pressed={camera.isMirrored} aria-label="좌우 반전" onClick={camera.toggleMirror}><FlipHorizontal2/></button>
          <button className="icon" disabled={active} aria-label={camera.facingMode === 'user' ? '후면 카메라로 전환' : '전면 카메라로 전환'}
            onClick={() => void camera.toggleFacingMode().catch(() => setIssue('카메라를 전환할 수 없어요.'))}><SwitchCamera/></button>
        </div>
      </>}
      {!previewing && !live && <div className="camera-help">
        {camera.isStarting ? <><span className="spinner"/>카메라 연결 중…</> : <>
          <Camera size={30}/>
          <strong>{camera.error ? '카메라를 열지 못했어요' : '카메라 또는 앨범을 선택하세요'}</strong>
          <p>{camera.error || (camera.isInAppBrowser ? '촬영하려면 Safari나 Chrome에서 열어 주세요.' : '남은 칸만 찍어서 채울 수도 있어요.')}</p>
          <button className="chip" onClick={start}>{camera.error ? '다시 연결' : '카메라 켜기'}</button>
        </>}
      </div>}
      {active && <b className="count" key={focus+'-'+count} role="status">{count}</b>}
      {!!flash && <div key={'flash-'+flash} className="flash"/>}
    </div>
    {issue && <p className="error" role="alert">{issue}</p>}
    <div className="shoot-actions">
      {active ? <div className="count-actions">
        <button className="primary" onClick={() => capture(sequence)}><Camera size={19}/>지금 바로 찍기</button>
        <button className="secondary" onClick={cancel}><X size={18}/>촬영 멈추기</button>
      </div> : previewing ? <>
        {full ? <button className="primary" onClick={done}><Check/>4컷 꾸미러 가기<ChevronRight className="right"/></button>
          : <button className="primary next-cut" onClick={() => {setFocus(pending[0]); start();}}>
            <Check size={20}/>이 사진 사용 · 다음 컷({pending[0]+1}컷) 찍기
          </button>}
        <div className="review-actions">
          <button className="secondary" onClick={start}><RefreshCw size={17}/>이 컷 다시 찍기</button>
          <button className="secondary" onClick={() => setCropping(true)}><Crop size={17}/>사진 위치·크기 맞추기</button>
        </div>
      </> : live ? <>
        <div className="camera-options seg" role="group" aria-label="촬영 타이머">
          <Timer size={18}/>
          {[0,3,5].map(n => <button key={n} aria-pressed={timer === n} onClick={() => setTimer(n)}>
            {n ? n+'초' : '즉시(0초)'}
          </button>)}
        </div>
        <button className="primary single-shot" onClick={() => begin([focus])}><Camera size={21}/>한 장 찍고 확인하기</button>
        {pending.length >= 2 && <button className="secondary burst-shot" onClick={() => begin(pending)}>
          <Layers size={19}/>남은 {pending.length}컷 연속 바로 찍기
          <span>컷당 {interval}초</span>
        </button>}
      </> : !full && <button className="primary" onClick={() => pick(null)}><Images/>앨범으로 빈칸 채우기</button>}
      {!active && !previewing && current && <button className="text-btn" onClick={() => {setReview(true); setIssue('');}}>
        기존 사진으로 돌아가기
      </button>}
    </div>
    <div className="film-row">{photos.map((photo, i) =>
      <button key={i} disabled={active} aria-pressed={focus === i} aria-label={(i+1)+'컷 '+(photo ? '확인 및 교체' : '빈칸 선택')}
        onClick={() => {setFocus(i); setReview(!!photo); setIssue('');}}>
        {photo ? <img src={photo.dataUrl} style={cropStyle(photo)} alt=""/> : <Plus size={21}/>}
        <span>{i+1}</span>
      </button>)}</div>
    <p className="hint">{active ? '촬영이 끝날 때까지 카메라를 봐 주세요.' : '사진을 누르면 다시 찍거나 교체할 수 있어요.'}</p>
    {!active && <button className="text-btn" onClick={() => pick(focus)}><ImagePlus size={19}/>{focus+1}컷 앨범에서 {current ? '교체' : '선택'}</button>}
    {cropping && current && <PhotoCropModal photos={photos} layout={layout} initial={focus}
      close={() => setCropping(false)} apply={onPhotos}/>}
  </div>;
}
