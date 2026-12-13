import { useRef, useState, type PointerEvent } from 'react';
import { Check, Minus, Move, Plus, RotateCcw } from 'lucide-react';
import { LAYOUT_GEOMETRIES, type CapturedPhoto, type LayoutType } from '../types/photobooth';
import { Modal } from './Modal';

type Photos = (CapturedPhoto | null)[];
type Props = {
  photos: Photos;
  layout: LayoutType;
  initial: number;
  close: () => void;
  apply: (photos: Photos) => void;
};

// 확대 중심과 원본 잘림 위치를 일치시키면 합성 엔진의 정규화 좌표와 동일하다.
export function cropStyle(photo: CapturedPhoto) {
  const position = ((photo.panX ?? 0)+1)*50 + '% ' + ((photo.panY ?? 0)+1)*50 + '%';
  return {objectPosition:position, transformOrigin:position, transform:'scale('+(photo.zoom ?? 1)+')'};
}

const limit = (v:number) => Math.max(-1, Math.min(1,v));

export function PhotoCropModal({photos, initial, layout, close, apply}: Props) {
  const [draft, setDraft] = useState(photos);
  const [index, setIndex] = useState(initial);
  const photo = draft[index]!;
  const slot = LAYOUT_GEOMETRIES[layout].slots[index];
  const zoom = photo.zoom ?? 1;
  const drag = useRef<{id:number; x:number; y:number; dx:number; dy:number; px:number; py:number} | null>(null);
  function adjust(values: Partial<CapturedPhoto>) {
    setDraft(all => all.map((p,i) => i===index && p ? {...p,...values} : p));
  }
  function begin(e:PointerEvent<HTMLDivElement>) {
    if (drag.current || e.button !== 0) return;
    const img = e.currentTarget.querySelector('img')!;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const {width, height} = e.currentTarget.getBoundingClientRect();
    const scale = Math.max(width/img.naturalWidth,height/img.naturalHeight)*zoom;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {id:e.pointerId, x:e.clientX, y:e.clientY, px:photo.panX ?? 0, py:photo.panY ?? 0,
      dx:(img.naturalWidth*scale-width)/2, dy:(img.naturalHeight*scale-height)/2};
  }
  function move(e:PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    adjust({panX:d.dx > .1 ? limit(d.px-(e.clientX-d.x)/d.dx) : 0,
      panY:d.dy > .1 ? limit(d.py-(e.clientY-d.y)/d.dy) : 0});
  }
  function end(e:PointerEvent) { if (drag.current?.id === e.pointerId) drag.current = null; }
  function scaleBy(delta:number) {
    adjust({zoom:Math.max(1,Math.min(2,Math.round((zoom+delta)*100)/100))});
  }
  return <Modal title="사진 위치·크기 맞추기" variant="crop" close={close}>
    <div className="crop-nav">
      {draft.map((p,i) => <button key={i} disabled={!p} aria-pressed={index===i}
        onClick={() => setIndex(i)}>{i+1}컷</button>)}
    </div>
    <div className="crop-window" role="group" tabIndex={0} aria-label={(index+1)+'컷 사진 이동. 드래그하거나 방향키로 조절하세요.'}
      style={{aspectRatio:slot.width+'/'+slot.height}}
      onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onKeyDown={e => {
        const x = Number(e.key==='ArrowRight') - Number(e.key==='ArrowLeft');
        const y = Number(e.key==='ArrowDown') - Number(e.key==='ArrowUp');
        if (!x && !y) return;
        e.preventDefault();
        adjust({panX:limit((photo.panX ?? 0)-x*.1),panY:limit((photo.panY ?? 0)-y*.1)});
      }}>
      <img draggable={false} src={photo.dataUrl} alt={(index+1)+'컷 인화 영역'} style={cropStyle(photo)}/>
    </div>
    <div className="hint"><Move size={16}/>사진을 끌어 얼굴 위치를 맞춰 주세요.</div>
    <div className="crop-scale">
      <button className="icon" disabled={zoom<=1} aria-label="사진 축소" onClick={() => scaleBy(-.1)}><Minus/></button>
      <input type="range" aria-label="사진 확대 배율" min="1" max="2" step=".01" value={zoom}
        onChange={e => adjust({zoom:e.target.valueAsNumber})}/>
      <button className="icon" disabled={zoom>=2} aria-label="사진 확대" onClick={() => scaleBy(.1)}><Plus/></button>
      <output>{Math.round(zoom*100)}%</output>
    </div>
    <div className="pair">
      <button className="secondary" onClick={() => adjust({panX:0,panY:0,zoom:1})}><RotateCcw size={16}/>가운데 초기화</button>
      <button className="primary" onClick={() => {apply(draft);close();}}><Check size={17}/>적용하기</button>
    </div>
  </Modal>;
}
