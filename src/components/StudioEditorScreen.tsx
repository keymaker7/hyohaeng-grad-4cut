import { useState } from 'react';
import { Check, Expand, Minimize2, Printer, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import { CAPSULE_MESSAGE_PRESETS } from '../data/hyohaengContent';
import { FRAME_THEMES, PHOTO_FILTERS } from '../frames/frameThemes';
import { GRADUATION_STICKERS, STICKER_CATEGORIES, generateMagicStickers } from '../stickers/graduationStickers';
import { soundEffects } from '../engine/soundEffects';
import type { ComposeOptions, PlacedSticker, ShootMode, StickerCategory } from '../types/photobooth';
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
  const [selection, select] = useState<string>();
  const [restore, setRestore] = useState<PlacedSticker[]>();
  const {stickers, layout, meta} = design;
  const selected = stickers.find(s => s.instanceId === selection);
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
      <div className="workspace" onPointerDown={e => {if (e.target === e.currentTarget) select(undefined);}}>
        <StickerStage {...{design, selected, change, select}}/>
      </div>
      <button className="icon zoom" aria-label={expanded?'미리보기 축소':'미리보기 확대'} onClick={() => setExpanded(!expanded)}>
        {expanded ? <Minimize2/> : <Expand/>}
      </button>
      <div className="magic-bar">
        <button onClick={() => decorate(generateMagicStickers(layout, mode))}><Sparkles size={16}/>마법 자동 꾸미기</button>
        <button disabled={!stickers.length} onClick={() => decorate([])}><RotateCcw size={15}/>스티커 초기화</button>
        {restore && <button aria-label="이전 스티커 배치 복원" onClick={() => {select(undefined); update({stickers:restore});setRestore(undefined);}}><Undo2 size={18}/></button>}
      </div>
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
            <button key={asset.id} aria-label={asset.name+' 추가'} title={asset.name} onClick={() => {
              const id = instanceId();
              const n = stickers.length%8;
              replace([...stickers,{instanceId:id, stickerId:asset.id, x:n % 2 === 0 ? .25 : .75, y:.18+Math.floor(n/2)*.21,
                widthRatio:asset.defaultWidthRatio, rotation:0}]);
              select(id); soundEffects.playTick();
            }}><img draggable={false} src={asset.dataUrl} alt=""/></button>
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
  </div>;
}
