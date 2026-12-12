import { useState } from 'react';
import { Camera, Check, ChevronDown, ChevronRight, Images, ShieldCheck, Sparkles } from 'lucide-react';
import { HYOHAENG_SCHOOL_INFO as school, POSE_MISSIONS } from '../data/hyohaengContent';
import type { ComposeOptions, ShootMode } from '../types/photobooth';
import { HeroArt, ModeArt } from './Artwork';

function anniversary() {
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const days = (Date.parse('2026-12-31') - Date.parse(today)) / 86400000;
  return days === 0 ? 'D-DAY' : days > 0 ? 'D−' + days : 'D+' + (-days);
}

interface Props {
  design: ComposeOptions;
  mode: ShootMode;
  update: (change: Partial<ComposeOptions>) => void;
  selectMode: (m: ShootMode) => void;
  shoot: () => void;
  album: () => void;
  sample: () => void;
}

export function LandingScreen({design: {meta, layout}, update, mode, selectMode, shoot, album, sample}: Props) {
  const [custom, setCustom] = useState(!school.classPresets.some(v => v === meta.className));
  const setClass = (className: string) => update({meta: {...meta, className}});
  return <>
    <section className="hero">
      <HeroArt/>
      <div className="hero-text">
        <div><strong>{school.defaultEdition}</strong><span>{anniversary()}</span></div>
        <h2>졸업네컷</h2>
        <time dateTime="2026-12-31">{school.graduationDate}</time>
      </div>
    </section>
    <div className="entry">
      <section>
        <h3><small>01</small>누구와 찍을까요?</h3>
        <div className="modes">
          {Object.values(POSE_MISSIONS).map(p => <button key={p.mode} aria-pressed={mode === p.mode}
            aria-label={p.label} onClick={() => selectMode(p.mode)}>
            <ModeArt mode={p.mode}/>{{friends:'단짝 친구와',family:'가족과',teacher:'선생님과',solo:'나 혼자'}[p.mode]}
            {mode === p.mode && <i className="check"><Check size={12} strokeWidth={3}/></i>}
          </button>)}
        </div>
      </section>
      <section>
        <h3><small>02</small>사진 모양을 골라 주세요</h3>
        <div className="pair layouts">
          {(['strip-4', 'grid-2x2'] as const).map(id => <button key={id} aria-pressed={layout === id} onClick={() => update({layout:id})}>
            <span className={'film ' + id}><i/><i/><i/><i/></span>
            {id === 'strip-4' ? '세로 네컷' : '포토카드 2×2'}
          </button>)}
        </div>
      </section>
      <section>
        <h3><small>03</small>사진에 남길 이름 <em>선택</em></h3>
        <div className="names">
          <div className="select"><select aria-label="우리 반" value={custom ? 'custom' : meta.className}
            onChange={e => {
              const direct = e.target.value === 'custom';
              setCustom(direct); setClass(direct ? '' : e.target.value);
            }}>
            <option value={school.classPresets[school.classPresets.length - 1]}>우리 반 선택</option>
            {school.classPresets.slice(0, -1).map(name => <option key={name}>{name}</option>)}
            <option value="custom">직접 입력</option>
          </select><ChevronDown size={17}/></div>
          <input aria-label="이름 또는 별명" placeholder="이름 또는 별명" maxLength={24} value={meta.participantNames}
            onChange={e => update({meta:{...meta, participantNames:e.target.value}})} />
          {custom && <input className="direct" autoFocus aria-label="학급 직접 입력" maxLength={16} value={meta.className}
            onChange={e => setClass(e.target.value)} placeholder="학급을 직접 입력해 주세요"/>}
        </div>
      </section>
      <div className="start">
        <button className="primary" onClick={shoot}><Camera/>카메라로 4컷 촬영하기<ChevronRight className="right"/></button>
        <button className="secondary" onClick={album}><Images size={20}/>앨범 사진 4장으로 만들기</button>
        <button className="text-btn" onClick={sample}><Sparkles size={17}/>샘플 사진으로 미리 체험</button>
      </div>
      <p className="privacy"><ShieldCheck size={17}/>사진은 서버로 전송되지 않고 이 기기에서만 처리돼요.</p>
    </div>
  </>;
}
