import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Download, Film, Image, RefreshCw, Share2, Sparkles, Stamp } from 'lucide-react';
import { drawRandomFortune } from '../data/hyohaengContent';
import { exportAnimated4Cut, exportPhotoboothImage } from '../engine/canvasComposer';
import { soundEffects } from '../engine/soundEffects';
import { getInAppBrowserInfo } from '../utils/inAppBrowser';
import { InAppBanner } from './InAppBanner';
import { LAYOUT_GEOMETRIES, type ComposeOptions, type GraduationFortune } from '../types/photobooth';
import { Modal } from './Modal';

type Output = Awaited<ReturnType<typeof exportPhotoboothImage>>;
type Animation = Awaited<ReturnType<typeof exportAnimated4Cut>>;
interface Props {
  design: ComposeOptions;
  fortune?: GraduationFortune;
  setFortune: (value: GraduationFortune) => void;
  update: (change: Partial<ComposeOptions>) => void;
  reset: () => void;
}

export function PrintResultScreen({design, fortune, setFortune, update, reset}: Props) {
  const [result, setResult] = useState<{input:ComposeOptions; image:Output}>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loop, setLoop] = useState(false);
  const [gif, setGif] = useState<{input:ComposeOptions; image:Animation}>();
  const [gifFailed, setGifFailed] = useState(false);
  const [gifAttempt, setGifAttempt] = useState(0);
  const [saving, setSaving] = useState('');
  const [opening, setOpening] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [printed, setPrinted] = useState(false);
  const capsuleTimer = useRef<number | undefined>(undefined);
  const still = result?.input === design ? result.image : undefined;
  const animation = gif?.input === design ? gif.image : undefined;
  const image = loop ? animation : still;
  const stamp = design.meta.fortuneStamp;
  const geo = LAYOUT_GEOMETRIES[design.layout];

  useEffect(() => {
    let live = true;
    setFailed(false);
    const timer = window.setTimeout(() => {
      exportPhotoboothImage(design).then(output => {
        if (live) setResult({input:design, image:output});
      }).catch(() => {if (live) setFailed(true);});
    }, 30);
    return () => {live = false; window.clearTimeout(timer);};
  }, [design, attempt]);

  const hasPrint = !!result;
  useEffect(() => {
    if (!hasPrint) return;
    soundEffects.playPrintSlide();
    const timer = window.setTimeout(() => {
      setPrinted(true);
      soundEffects.playFanfare();
      void confetti({particleCount:84, spread:86, origin:{y:.59}, colors:['#e4b659','#9181ef','#ef9d91','#648ad7'],
        disableForReducedMotion:true, zIndex:12});
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1310);
    return () => window.clearTimeout(timer);
  }, [hasPrint]);
  useEffect(() => {
    if (!loop || animation) return;
    let live = true;
    setGifFailed(false);
    const timer = window.setTimeout(async () => {
      try {
        const output = await exportAnimated4Cut(design);
        if (live) setGif({input:design, image:output});
      } catch { if (live) setGifFailed(true); }
    }, 60);
    return () => {live = false; window.clearTimeout(timer);};
  }, [loop, animation, design, gifAttempt]);
  useEffect(() => () => window.clearTimeout(capsuleTimer.current), []);

  function draw() {
    setOpening(true);
    soundEffects.playSparkle();
    capsuleTimer.current = window.setTimeout(() => {
      const next = drawRandomFortune(fortune?.id);
      setFortune(next);
      if (stamp) update({meta:{...design.meta, fortuneStamp:next.badge}});
      setOpening(false);
      soundEffects.playFanfare();
    }, 700);
  }
  function save() {
    if (!image) return;
    if (getInAppBrowserInfo().isIOS || !('download' in HTMLAnchorElement.prototype)) {
      setSaving('사진을 길게 누른 뒤 ‘사진에 저장’ 또는 ‘이미지 저장’을 골라 주세요.');
      return;
    }
    const a = document.createElement('a');
    try {
      const url = URL.createObjectURL(image.blob);
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      a.href = url; a.download = image.fileName;
      document.body.appendChild(a); a.click();
    } catch { setSaving('사진을 길게 눌러 기기에 저장해 주세요.'); }
    finally { a.remove(); }
  }
  async function share() {
    if (!image) return;
    setSharing(true);
    try {
      const candidates = [{blob:image.blob, name:image.fileName}];
      if (!loop && still?.shareBlob && still.shareBlob !== image.blob) {
        candidates.unshift({blob:still.shareBlob,name:still.shareFileName});
      }
      for (const {blob,name} of candidates) {
        try {
          const files = [new File([blob],name,{type:blob.type})];
          if (!navigator.share || (navigator.canShare && !navigator.canShare({files}))) continue;
          await navigator.share({files,title:'효행초 졸업네컷'});
          return;
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') return;
        }
      }
      setSaving('바로 공유하기 어려워요. 길게 눌러 저장한 뒤 카카오톡에서 보내 주세요.');
    } finally {setSharing(false);}
  }
  return <div className="result-body">
    <div className="seg result-switch">
      <button aria-pressed={!loop} onClick={() => setLoop(false)}><Image size={17}/>완성된 네컷</button>
      <button aria-pressed={loop} disabled={!printed || opening || sharing} onClick={() => setLoop(true)}><Film size={17}/>움직이는 네컷</button>
    </div>
    <div className="printer">
      {loop ? <div className="gif-paper">
        {animation && <button className="large-print" onClick={() => setSaving('움직이는 사진을 길게 눌러 저장해 주세요.')}>
          <img src={animation.dataUrl} alt="움직이는 졸업네컷 GIF 크게 보기"/>
        </button>}
      </div> : <>
        <div className="slot"/>
        <div className="paper" style={{aspectRatio:geo.width+'/'+geo.height}}>
          {result && <button className="large-print" disabled={!image} aria-label="인화된 졸업네컷 크게 보기"
            onClick={() => setSaving('사진을 길게 눌러 사진첩에 저장할 수 있어요.')}>
            <img className={printed?'':'printing'} src={result.image.dataUrl} alt="인화된 졸업네컷"/>
          </button>}
        </div>
      </>}
      {!image && <div className="progress" role="status">{(loop ? gifFailed : failed) ?
        <button className="secondary" onClick={() => loop ? setGifAttempt(n => n+1) : setAttempt(n => n+1)}>
          {loop ? '움직이는 사진 만들기' : '인화'} 실패 · 다시 시도</button>
        : <><span className="spinner"/>{loop ? '움직이는 네컷을 만들고 있어요' : '사진을 인화하고 있어요'}</>}</div>}
    </div>
    <div className="start">
      <button className="primary" disabled={!image || opening || sharing} onClick={save}><Download/>{loop ? '움직이는 네컷(GIF) 저장' : '고화질 사진 저장'}</button>
      <button className="secondary" disabled={!image || opening || sharing} onClick={share}><Share2 size={19}/>{loop ? '움직이는 네컷 공유' : '카카오톡·가족에게 공유'}</button>
    </div>
    <p className="hint">{loop ? 'GIF에는 네 장의 사진과 학급·이름이 담겨요. 스티커와 부적은 정지 사진에만 남아요.' : '사진을 누르면 크게 보고 길게 눌러 저장할 수 있어요.'}</p>
    <InAppBanner hasPhotos/>
    <section className="fortune">
      <small>2027 · 중학교 응원 캡슐</small>
      {opening ? <div className="opening" role="status"><i/>행운을 열고 있어요…</div> :
        fortune ? <div className="ticket" key={fortune.id} aria-live="polite">
          <h3>{fortune.emoji} {fortune.title}</h3><p>{fortune.message}</p><strong>행운의 아이템 · {fortune.luckyItem}</strong>
          <button className="toggle" role="switch" aria-checked={!!stamp} onClick={() => {
            setLoop(false);
            update({meta:{...design.meta, fortuneStamp: stamp ? undefined : fortune.badge}});
          }}><Stamp size={18}/>사진에 ‘{fortune.badge}’ 찍기<i/></button>
          <button className="text-btn" onClick={draw}><RefreshCw size={15}/>다시 뽑기</button>
        </div> :
        <button className="draw" onClick={draw}><i/>행운 부적 뽑기<Sparkles size={19}/></button>}
    </section>
    <button className="text-btn" onClick={reset}><RefreshCw size={16}/>새로운 포즈로 한 장 더 찍기</button>
    {saving && image && <Modal variant="save" title="길게 눌러 사진첩에 저장하기" close={() => setSaving('')}>
      <p>{saving}</p><img src={image.dataUrl} alt={loop ? '저장용 움직이는 졸업네컷 GIF' : '저장용 고화질 졸업네컷'}/>
    </Modal>}
  </div>;
}
