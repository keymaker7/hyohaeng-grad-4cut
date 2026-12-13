import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Copy, FlipHorizontal2, Maximize2, Minus, Plus, RotateCcw, RotateCw, Trash2 } from 'lucide-react';
import { LAYOUT_GEOMETRIES, type ComposeOptions, type PlacedSticker } from '../types/photobooth';
import { getStickerById } from '../stickers/graduationStickers';
import { composePhotoboothCanvas } from '../engine/canvasComposer';

const clamp = (v: number, max = 1, min = 0) => Math.min(max, Math.max(min, v));
const angle = (deg: number) => ((deg % 360 + 540) % 360) - 180;
export const instanceId = () => Math.random().toString(36).slice(2) + Date.now();

type Selection = {
  select: (id?: string) => void;
  selected?: PlacedSticker;
  change: (s: PlacedSticker) => void;
};

export function StickerControls({selected: s, change, select, replace, stickers}: Selection & {
  stickers: PlacedSticker[]; replace: (items: PlacedSticker[]) => void;
}) {
  if (!s) return <p className="hint">스티커를 누르면 크기와 방향을 바꿀 수 있어요.</p>;
  const resize = (d: number) => change({...s, widthRatio:clamp(s.widthRatio + d, .5,.06)});
  return <div className="tools" role="group" aria-label="스티커 편집">
    <button aria-label="크기 줄이기" disabled={s.widthRatio <= .06} onClick={() => resize(-.03)}><Minus/>작게</button>
    <button aria-label="크기 늘리기" disabled={s.widthRatio >= .5} onClick={() => resize(.03)}><Plus/>크게</button>
    <button aria-label="왼쪽으로 회전" onClick={() => change({...s,rotation:angle(s.rotation-15)})}><RotateCcw/>왼쪽</button>
    <button aria-label="오른쪽으로 회전" onClick={() => change({...s,rotation:angle(s.rotation+15)})}><RotateCw/>오른쪽</button>
    <button disabled={getStickerById(s.stickerId)?.flippable === false} onClick={() => change({...s,flipX:!s.flipX})}><FlipHorizontal2/>반전</button>
    <button onClick={() => {
      const copy = {...s, instanceId:instanceId(), x:s.x+(s.x>.8?-.09:.09), y:s.y+(s.y>.85?-.05:.05)};
      replace([...stickers, copy]); select(copy.instanceId);
    }}><Copy/>복제</button>
    <button className="danger" onClick={() => {replace(stickers.filter(t => t!==s)); select();}}><Trash2/>삭제</button>
  </div>;
}

type Gesture = {
  pointer: number; original: PlacedSticker; startX: number; startY: number;
  action: 'move' | 'scale' | 'rotate'; rect: DOMRect;
};

function release(canvas?: HTMLCanvasElement | null) {
  if (canvas) { canvas.width = 0; canvas.height = 0; }
}

export function StickerStage({design, change, select, selected, expanded}: Selection & {design:ComposeOptions; expanded:boolean}) {
  const {layout, photos, themeId, filterId, meta, stickers} = design;
  const shape = LAYOUT_GEOMETRIES[layout];
  const board = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  const drag = useRef<Gesture | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const box = board.current!.parentElement!;
    // 크기 단위 cqh가 없는 iOS에서도 같은 좌표계를 쓴다.
    function measure() {
      const available = box.clientWidth - (expanded ? 44 : 0);
      const fitted = Math.min(available, box.clientHeight*shape.width/shape.height);
      setWidth(Math.max(1, expanded ? available : fitted));
    }
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(box);
    window.addEventListener('resize',measure);
    return () => {observer?.disconnect();window.removeEventListener('resize',measure);};
  }, [shape, expanded]);
  useEffect(() => {
    const host = base.current;
    return () => release(host?.querySelector('canvas'));
  }, []);
  useEffect(() => {
    let live = true;
    setError(false);
    setLoading(true);
    // 타이핑 중 불필요한 합성을 줄이고, 늦게 도착한 이전 배경은 버린다.
    const id = window.setTimeout(async () => {
      try {
        const canvas = await composePhotoboothCanvas({layout, photos, themeId, filterId, meta,
          stickers: [], excludeStickers:true, scale:.55});
        if (!live || !base.current) { release(canvas); return; }
        release(base.current.querySelector('canvas'));
        base.current.replaceChildren(canvas);
      } catch { if (live) setError(true); }
      finally { if (live) setLoading(false); }
    }, 65);
    return () => { live = false; window.clearTimeout(id); };
  }, [layout, photos, themeId, filterId, meta, retry]);

  function begin(e: PointerEvent, s: PlacedSticker, action: Gesture['action']) {
    e.stopPropagation();
    if (drag.current || !board.current || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    // 작은 화면에서 넓힌 터치 영역끼리 겹치면 손가락에 가장 가까운 중심을 고른다.
    if (action === 'move') {
      let distance = Infinity;
      for (const node of board.current.querySelectorAll<HTMLElement>('.decal')) {
        const r = node.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) continue;
        const d = Math.hypot(e.clientX-r.left-r.width/2, e.clientY-r.top-r.height/2);
        if (d <= distance) {
          s = stickers.find(item => item.instanceId === node.dataset.sticker) ?? s;
          distance = d;
        }
      }
    }
    select(s.instanceId);
    drag.current = {original:s, pointer:e.pointerId, action, startX:e.clientX, startY:e.clientY, rect:board.current.getBoundingClientRect()};
  }

  function move(e: PointerEvent) {
    const g = drag.current;
    if (!g || g.pointer !== e.pointerId) return;
    const {original:s, startX, startY, rect} = g;
    if (g.action === 'move') {
      change({...s, x:clamp(s.x+(e.clientX-startX)/rect.width), y:clamp(s.y+(e.clientY-startY)/rect.height)});
      return;
    }
    const cx = rect.left + s.x*rect.width, cy = rect.top + s.y*rect.height;
    if (g.action === 'scale') {
      const ratio = Math.hypot(e.clientX-cx, e.clientY-cy) / Math.max(1, Math.hypot(startX-cx, startY-cy));
      change({...s, widthRatio:clamp(s.widthRatio * ratio, .5, .06)});
    } else {
      const delta = Math.atan2(e.clientY-cy, e.clientX-cx) - Math.atan2(startY-cy, startX-cx);
      change({...s, rotation:angle(s.rotation+delta*180/Math.PI)});
    }
  }
  function end(e: PointerEvent) { if (drag.current?.pointer === e.pointerId) drag.current = null; }

  return <div ref={board} className="board" role="group" aria-label="졸업네컷 미리보기"
    style={{width, height:width*shape.height/shape.width}}
    onPointerDown={() => select()} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
    <div ref={base} className="base"/>
    <div className="decals" aria-hidden="true">
      {stickers.map(s => {
        const asset = getStickerById(s.stickerId);
        if (!asset) return null;
        return <img key={s.instanceId} draggable={false} src={asset.dataUrl} alt=""
          style={{left:s.x*100+'%', top:s.y*100+'%', width:s.widthRatio*100+'%', aspectRatio:String(asset.aspectRatio),
            transform:'translate(-50%, -50%) rotate('+s.rotation+'deg)'+(s.flipX && asset.flippable !== false ? ' scaleX(-1)' : '')}}/>;
      })}
    </div>
    <div className="hit-layer">
      {stickers.map(s => {
        const asset = getStickerById(s.stickerId);
        if (!asset) return null;
        return <button key={s.instanceId} data-sticker={s.instanceId} aria-label={asset.name} className="decal" aria-pressed={selected === s}
          style={{left:s.x*100+'%', top:s.y*100+'%', width:s.widthRatio*width, height:s.widthRatio*width/asset.aspectRatio,
            transform:'translate(-50%, -50%) rotate('+s.rotation+'deg)'}}
          onPointerDown={e => begin(e,s,'move')} onClick={e => {if (!e.detail) select(s.instanceId);}}
          onKeyDown={e => {
            const dx = Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
            const dy = Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
            if (!dx && !dy) return;
            e.preventDefault(); change({...s,x:clamp(s.x+dx*.015),y:clamp(s.y+dy*.015)});
          }}/>;
      })}
    </div>
    {selected && <div className="handles" style={{left:selected.x*100+'%', top:selected.y*100+'%',
      width:selected.widthRatio*100+'%', aspectRatio:String(getStickerById(selected.stickerId)?.aspectRatio ?? 1),
      transform:'translate(-50%, -50%) rotate('+selected.rotation+'deg)'}}>
      <button aria-label="드래그로 회전" onPointerDown={e => begin(e,selected,'rotate')}><RotateCw size={15}/></button>
      <button aria-label="드래그로 크기 변경" onPointerDown={e => begin(e,selected,'scale')}><Maximize2 size={14}/></button>
    </div>}
    {loading && <span className="spinner" aria-label="미리보기 갱신 중"/>}
    {error && <button className="retry" onClick={() => setRetry(v => v+1)}>미리보기 다시 불러오기</button>}
  </div>;
}
