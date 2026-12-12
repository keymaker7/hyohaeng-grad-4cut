import { useId } from 'react';
import type { ShootMode } from '../types/photobooth';

function Iris({x, y, angle, scale = 1}: {x: number; y: number; angle: number; scale?: number}) {
  return <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
    <path d="M1 0Q8 27 -1 66M2 53Q-16 31 -15 12Q0 28 2 53M3 43Q4 11 18 6Z" stroke="#35786f" fill="#53978a" strokeWidth="2"/>
    <path d="M0 2Q-23 1 -19 -12Q-12 -16 -6 -9Q-12 -28 0 -30Q11 -32 6 -9Q20 -23 21 -11Q22 -3 0 2" fill="#8870da"/>
    <path d="M-1 1Q-10 -19 0 -23Q9 -21 2 -1L0 0Q23 -13 23 3Q17 15 1 3Q-9 14 -21 7Q-27 -7 -1 1" fill="#b7a1ff"/>
    <path d="M0 -3Q19 10 6 15Q-11 20 -11 10Q-8 0 0 -3" fill="#6852ba"/>
    <path d="M0 -3L4 7L-4 5Z" fill="#ffe085"/>
  </g>;
}

function Star({x,y,r=5}: {x:number; y:number; r?:number}) {
  return <path transform={`translate(${x} ${y}) scale(${r/10})`} d="M0 -12Q1 -1 10 0Q1 1 0 12Q-1 1 -10 0Q-1 -1 0 -12"/>;
}

// 학교의 상징을 담은 졸업식 기념 일러스트
export function HeroArt() {
  const id = useId();
  return <svg className="hero-art" viewBox="0 0 440 190" aria-hidden="true" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id={id+'sky'} x2="0.95" y2="0.4">
        <stop stopColor="#fff2d5"/><stop offset=".48" stopColor="#ffeddb"/><stop offset="1" stopColor="#bbc7fa"/>
      </linearGradient>
      <linearGradient id={id+'cap'} x2=".5" y2="1"><stop stopColor="#394878"/><stop offset="1" stopColor="#132041"/></linearGradient>
      <pattern id={id+'windows'} width="13" height="16" patternUnits="userSpaceOnUse">
        <rect x="3" y="2" width="8" height="10" fill="#859dc7"/><path d="M7 2v10M3 6h8" stroke="#fff0d6"/>
      </pattern>
    </defs>
    <path fill={`url(#${id}sky)`} d="M0 0H440V190H0Z"/>
    <g fill="#fffbf3" opacity=".8">
      <path d="M440 44Q419 30 406 48Q386 38 382 59H440M12 0Q42 16 46 0"/>
      {Array.from({length:39}, (_,i) => <circle key={i} cx={(i*79+37)%438} cy={(i*i*17+13)%186} r={i%3*.7+.65}/>)}
      <Star x={394} y={82} r={8}/><Star x={428} y={26}/><Star x={267} y={24}/>
    </g>
    <g stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity=".9">
      {[0,60,120].map(a => <path key={a} transform={`translate(228 42) rotate(${a})`} d="M-10 0H10M-8 -3L-5 0 -8 3M8 -3L5 0 8 3"/>)}
    </g>
    <path fill="#c3c9df" d="M0 177Q43 139 108 171Q166 140 196 147Q260 92 316 145Q406 102 440 115V190H0"/>
    <path fill="#8caeaa" d="M0 161Q26 147 44 173Q90 190 153 169Q191 143 235 159Q377 156 440 121V190H0Z"/>
    <g transform="translate(146 139)">
      <path d="M0 10H147V57H0" fill="#ffd5aa"/>
      <path d="M1 14H147V57H1Z" fill={`url(#${id}windows)`}/>
      <path d="M-5 12L1 5H147L150 12ZM-1 28H149V32H-1" fill="#fef2db"/>
      <path d="M54 52V6L72 -7L90 6V52Z" fill="#efad89"/>
      <path d="M49 6L72 -11L95 6" stroke="#535d8b" strokeWidth="5" fill="none"/>
      <circle cx="72" cy="8" r="7" fill="#fffaec"/><path d="M72 3V8L76 10M72 -12V-30" fill="none" stroke="#5e6890" strokeWidth="1.5"/>
      <path d="M72 -30Q82 -35 90 -29L90 -21Q82 -27 72 -22" fill="#956ac4"/><path d="M62 50V26Q72 16 82 26V50" fill="#7d87a5"/>
    </g>
    <path d="M0 174Q16 157 57 179Q100 174 110 182Q182 168 238 188Q386 131 440 148V190H0" fill="#fffaf2"/>
    <g fill="#cb852a"><Star x={251} y={72} r={8}/><Star x={196} y={27}/><Star x={164} y={136}/></g>
    <g transform="translate(325 109) rotate(8)" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-45 100Q-71 25 -15 15Q61 1 68 92" fill={`url(#${id}cap)`}/>
      <path d="M-16 55L7 95L24 51" fill="#fff5da"/>
      <path d="M-34 48L7 89L43 37" fill="none" stroke="#f4b443" strokeWidth="8"/>
      <path d="M-46 49Q-74 46 -74 17Q-71 7 -62 22Q-64 5 -56 10L-47 27" fill="#28345d" stroke="#152344" strokeWidth="2"/>
      <path d="M-59 -1Q-57 -57 -2 -59Q58 -60 63 -4L72 13L62 12Q65 20 68 22L56 21Q42 48 7 50L-4 56L-6 49L-23 51L-20 44Q-40 44 -52 25L-64 25L-57 15L-68 14Z" fill="#fffcf2" stroke="#29334b" strokeWidth="2"/>
      <path d="M-51 18Q-19 46 19 35Q56 27 60 0L63 16L54 17Q39 45 4 47L-2 50L-4 43L-16 46L-14 40Q-39 38 -51 18" fill="#f4e6d5"/>
      <ellipse cx="-29" cy="0" rx="5.7" ry="8" fill="#1b203a"/><circle cx="-30" cy="-3" r="2" fill="white"/>
      <path d="M12 1Q18 -10 26 0" stroke="#1b203a" strokeWidth="4.5" fill="none"/>
      <g fill="#ffa99a"><ellipse cx="-42" cy="12" rx="9" ry="5"/><ellipse cx="34" cy="10" rx="10" ry="5"/></g>
      <path d="M-20 14Q-7 -6 7 13Q4 28 -6 29Q-17 29 -20 14" fill="#ed8127" stroke="#86451b" strokeWidth="1.5"/>
      <path d="M-22 13Q-8 -8 7 12Q-3 12 -11 20Q-14 15 -22 13" fill="#ffce42" stroke="#ac661e" strokeWidth="1.4"/>
      <path d="M-55 -23L-51 -55Q-9 -77 44 -58L50 -29Q-6 -45 -55 -23" fill={`url(#${id}cap)`} stroke="#182340" strokeWidth="2"/>
      <path d="M-54 -29Q-6 -50 48 -34" fill="none" stroke="#f2c461" strokeWidth="2"/>
      <path d="M-83 -55L-12 -87L75 -66L-1 -38Z" fill="#303d67" stroke="#19294a" strokeWidth="3"/>
      <path d="M-78 -55L-12 -84L68 -66" fill="none" stroke="#6b78a1" strokeWidth="2"/>
      <path d="M-7 -60L56 -54L65 -20" fill="none" stroke="#f8bc3e" strokeWidth="3"/>
      <path d="M64 -22Q59 -16 62 -3L74 -6Q73 -16 67 -22" fill="#ffb732"/>
      <circle cx="65" cy="-21" r="4" fill="#ffe295"/><ellipse cx="-7" cy="-61" rx="6" ry="3" fill="#ffcf59"/>
      <Iris x={53} y={41} angle={-19} scale={.78}/><Iris x={92} y={35} angle={42} scale={.88}/><Iris x={72} y={25} angle={17} scale={.83}/>
      <path d="M32 51L66 60L100 49L68 106Z" fill="#f5be80"/><path d="M32 51L77 70L68 106Z" fill="#ffebbe"/>
      <path d="M30 74Q14 68 22 57Q31 49 51 66Q64 78 53 89Q33 104 14 85" fill="#2f406e"/>
      <path d="M56 78L41 67Q38 84 56 81Q74 91 78 71Z" fill="#ea7964"/>
    </g>
    <Iris x={8} y={178} angle={-19} scale={.64}/><Iris x={422} y={170} angle={23} scale={.88}/>
  </svg>;
}

export function Backdrop() {
  return <div className="backdrop" aria-hidden="true">
    <svg viewBox="0 0 1440 970" preserveAspectRatio="xMidYMid slice">
      <g fill="#ffdb95">
        {Array.from({length:88},(_,i)=><Star key={i} x={i*269%1440} y={(i*i*41+101)%970} r={i%7===0 ? 7 : 1+i%3}/>)}
      </g>
      <g stroke="#e7c98e" strokeWidth="1" opacity=".25" fill="none">
        <ellipse cx="710" cy="500" rx="920" ry="344" transform="rotate(-24 710 500)"/>
        <ellipse cx="710" cy="510" rx="910" ry="350" transform="rotate(-24 710 510)"/>
        <circle cx="720" cy="486" r="573"/>
      </g>
      {[0,1].map(i=><g key={i} transform={i ? 'translate(1440 810) rotate(165) scale(1.1)' : 'translate(22 147) rotate(-13)'} fill="none" stroke="#c5a66f" opacity=".33" strokeWidth="1.7">
        <path d="M-120 -80C-60 20 200 263 243 124C273 22 53 127 173 215S435 190 471 200"/>
        <path d="M-120 -73C-60 30 197 268 247 131C284 29 56 127 169 219S435 209 471 209"/>
        <g transform="translate(250 117)" fill="#f9d590"><Star x={0} y={0} r={18}/></g>
      </g>)}
    </svg>
  </div>;
}

export function ModeArt({mode}: {mode: ShootMode}) {
  return <svg width="46" height="36" aria-hidden="true" viewBox="0 0 50 40" stroke="#263450" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
    {mode === 'friends' && [0,1].map(i => <g key={i} transform={i ? 'translate(33 23) rotate(17)' : 'translate(17 17) rotate(-18)'}>
      <circle r="13" fill={i ? '#ffdb70' : '#a99bed'}/><path d="M-5 -3V0M5 -3V0M-5 4Q0 10 5 4"/>
    </g>)}
    {mode === 'family' && <><path d="M25 36C-16 16 13 -6 25 10C37 -6 66 16 25 36" fill="#ff958e"/><path d="M14 13L19 16L15 19M36 13L31 16L35 19M21 20Q25 25 29 20"/><path d="M5 5L8 8M43 8L46 4"/></>}
    {mode === 'teacher' && <><path d="M4 14Q13 10 25 16Q36 10 46 14V35Q34 32 25 37Q16 32 4 35Z" fill="#88cdb1"/><path d="M7 11Q18 9 25 15Q32 9 43 11V31Q32 29 25 35Q18 29 7 31Z" fill="#fff5da"/><path d="M25 15V34M11 18L20 20M11 23L20 25M30 25L39 22"/><path d="M34 8Q24 4 28 15Q34 22 40 15Q44 4 34 8" fill="#fc8874"/><path d="M34 8Q33 2 39 3"/></>}
    {mode === 'solo' && <><path d="M10 17V28Q24 38 39 28V17" fill="#506795"/><path d="M2 14L24 4L48 14L25 24Z" fill="#819bdb"/><path d="M25 14L42 17V26" /><path d="M42 23Q37 26 39 32H45Q46 26 42 23" fill="#ffc65e"/></>}
  </svg>;
}
