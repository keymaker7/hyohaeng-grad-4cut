import { useLayoutEffect, useRef, useState } from 'react';
import { Check, Crop, Expand, Minimize2, Printer, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import { CAPSULE_MESSAGE_PRESETS } from '../data/hyohaengContent';
import { FRAME_THEMES, PHOTO_FILTERS } from '../frames/frameThemes';
import { GRADUATION_STICKERS, STICKER_CATEGORIES, generateMagicStickers } from '../stickers/graduationStickers';
import { soundEffects } from '../engine/soundEffects';
import { LAYOUT_GEOMETRIES, type ComposeOptions, type PlacedSticker, type ShootMode, type StickerAsset, type StickerCategory } from '../types/photobooth';
import { PhotoCropModal } from './PhotoCropModal';
import { StickerControls, StickerStage, instanceId } from './StickerStage';

const tabs = ['프레임', '스티커', '사진 필터', '타임캡슐'];
interface Props {
  mode: ShootMode;
  design: ComposeOptions;
  update: (change: Partial<ComposeOptions>) => void;
  done: () => void;
}

export function StudioEditorScreen({mode, design, update, done}: Props) {
  const [tab, setTab] = useState(0);
  const [category, setCategory] = useState<StickerCategory>('hyohaeng');
  const [expanded, setExpanded] = useState(false);
  const [cropping, setCropping] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState(0);
  const [selection, select] = useState<string>();
  const [restore, setRestore] = useState<PlacedSticker[]>();
  const {stickers, layout, meta} = design;
  const selected = stickers.find(s => s.instanceId === selection);
  function jump(fraction:number, smooth=true) {
    const el = viewport.current;
    if (!el) return;
    const top = el.scrollHeight*fraction - el.clientHeight/2;
    if (smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.scrollTo({top,behavior:'smooth'});
    } else el.scrollTop = top;
  }
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => jump(expanded ? selected?.y ?? 0 : 0, false));
    return () => cancelAnimationFrame(frame);
  }, [expanded]);

  function place(asset:StickerAsset) {
    const id = instanceId();
    const shape = LAYOUT_GEOMETRIES[layout];
    const n = stickers.length % 8;
    const slot = shape.slots[n%4];
    const right = layout === 'strip-4' ? n%2===1 : slot.index%2===1;
    const w = asset.defaultWidthRatio;
    const h = w*shape.width/asset.aspectRatio/shape.height;
    const x = right ? 1-w/2-.012 : w/2+.012;
    const y = Math.max(h/2+.01, Math.min((slot.y+(n>=4 ? slot.height : 0))/shape.height,shape.footerY/shape.height-h/2-.012));
    replace([...stickers,{instanceId:id,stickerId:asset.id,x,y,widthRatio:w,rotation:0}]);
    select(id);
    soundEffects.playTick();
  }
  function replace(items: PlacedSticker[]) {
    setRestore(stickers);
    update({stickers: items});
  }
  function change(next: PlacedSticker) {
    update({stickers:stickers.map(s => s.instanceId === next.instanceId ? next : s)});
  }
  function decorate(items: PlacedSticker[]) {
    select(undefined);
    replace(items);
    if (items.length) soundEffects.playSparkle();
  }
  const fields = [
    ['editionLabel','졸업 회차',16], ['className','학급',16], ['participantNames','이름 또는 별명',24],
    ['capsuleMessage','미래의 나에게 한마디',42],
  ] as const;
  return <div className={'studio'+(expanded?' expanded':'')}>
    <div className="stage">
      <div className="workspace" ref={viewport} onPointerDown={e => {if (e.target === e.currentTarget) select(undefined);}}
        onScroll={e => {
          const el = e.currentTarget;
          const travel = el.scrollHeight - el.clientHeight;
          if (travel > 0) setSection(Math.round(Math.max(0,Math.min(1,el.scrollTop/travel))*2));
        }}>
        <StickerStage {...{design, selected, change, select, expanded}}/>
      </div>
      {!expanded && <div className="stage-buttons">
        <button className="zoom" aria-label="미리보기 확대 편집" onClick={() => setExpanded(true)}><Expand size={18}/>확대</button>
        <button aria-label="사진 위치·크기 맞추기" onClick={() => setCropping(true)}><Crop size={18}/>구도</button>
      </div>}
      {expanded ? <nav className="magic-bar jumps" aria-label="사진 구간 이동">
        {['상단','중단','하단'].map((label,i) => <button key={label} aria-pressed={i === section} onClick={() => jump(i/2)}>{label}</button>)}
      </nav> : <div className="magic-bar">
        <button onClick={() => decorate(generateMagicStickers(layout, mode))}><Sparkles size={16}/>마법 자동 꾸미기</button>
        <button disabled={!stickers.length} onClick={() => decorate([])}><RotateCcw size={15}/>스티커 초기화</button>
        {restore && <button aria-label="이전 스티커 배치 복원" onClick={() => {select(undefined); update({stickers:restore});setRestore(undefined);}}><Undo2 size={18}/></button>}
      </div>}
    </div>
    <div className="control-slot"><StickerControls {...{selected, select, change, replace, stickers}}/></div>
    {!expanded && <>
      <nav className="tabs" aria-label="꾸미기 종류">{tabs.map((label,i) => <button key={i} aria-pressed={tab === i}
        onClick={() => {setTab(i); select(undefined);}}>{label}</button>)}</nav>
      <div className="drawer" key={tab}>
        {tab===0 && <div className="themes">{FRAME_THEMES.map(t => <button key={t.id} title={t.description}
          aria-pressed={t.id === design.themeId} onClick={() => update({themeId:t.id})}>
          <span style={{background:t.previewBg, color:t.previewAccent}}><i/><i/><i/><i/>
            {t.id === design.themeId && <b className="check"><Check size={13}/></b>}
          </span>{t.name}
        </button>)}</div>}
        {tab===1 && <>
          <div className="categories">{STICKER_CATEGORIES.map(c => <button key={c.id} aria-pressed={category === c.id}
            onClick={() => setCategory(c.id)}>{c.label}</button>)}</div>
          <div className="palette">{GRADUATION_STICKERS.filter(s => s.category === category).map(asset =>
            <button key={asset.id} aria-label={asset.name+' 추가'} title={asset.name} onClick={() => place(asset)}>
              <img draggable={false} src={asset.dataUrl} alt=""/></button>
          )}</div>
        </>}
        {tab===2 && <div className="filters">{PHOTO_FILTERS.map(f =>
          <button key={f.id} aria-pressed={design.filterId === f.id} onClick={() => update({filterId:f.id})} title={f.description}>
            <img src={design.photos[0]?.dataUrl} alt="" style={{filter:f.cssFilter}}/>{f.name}
          </button>)}</div>}
        {tab===3 && <div className="capsule">
          {fields.map(([key,label,max]) => <label key={key}>{label}<input value={meta[key]} placeholder={label} maxLength={max}
            onChange={e => update({meta:{...meta, [key]:e.target.value}})}/></label>)}
          {CAPSULE_MESSAGE_PRESETS.map(group => <section key={group.category}>
            <h4>{group.category}</h4>
            {group.items.map(item => <button key={item} aria-pressed={meta.capsuleMessage === item}
              onClick={() => update({meta:{...meta, capsuleMessage:item}})}>{item}</button>)}
          </section>)}
        </div>}
      </div>
    </>}
    <footer>{expanded ? <button className="primary" onClick={() => setExpanded(false)}><Minimize2/>꾸미기 도구로 돌아가기</button>
      : <button className="primary" onClick={done}><Printer/>졸업네컷 인화하기</button>}</footer>
    {cropping && <PhotoCropModal layout={layout} photos={design.photos} initial={0}
      close={() => setCropping(false)} apply={photos => update({photos})}/>}
  </div>;
}
