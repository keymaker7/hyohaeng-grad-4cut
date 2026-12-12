// 효행초등학교 졸업네컷 — Web Audio API 합성 효과음 (외부 mp3 없음)
// - iOS/Android 는 사용자의 첫 터치 이후에만 소리가 나므로, 첫 입력에서 AudioContext 를 자동으로 깨운다.
// - 모든 소리는 오실레이터 + 노이즈 버퍼로 즉석 합성한다.

type AudioContextCtor = typeof AudioContext;

const MUTE_STORAGE_KEY = 'hyohaeng-4cut-muted';
const MASTER_VOLUME = 0.55;

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = false;
let unlockBound = false;

// 저장된 음소거 설정 복원 (시크릿 모드 등 저장소 접근 실패는 무시)
try {
  if (typeof localStorage !== 'undefined') muted = localStorage.getItem(MUTE_STORAGE_KEY) === '1';
} catch {
  /* 무시 */
}

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** AudioContext 를 필요할 때 만들고, 잠겨 있으면 깨운다 */
function ensureContext(): AudioContext | null {
  if (!audioCtx) {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = muted ? 0 : MASTER_VOLUME;
      masterGain.connect(audioCtx.destination);
    } catch {
      audioCtx = null;
      return null;
    }
  }
  if (audioCtx.state !== 'running') {
    // iOS 는 'interrupted' 상태도 있음 (전화·백그라운드 복귀)
    audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

/** 첫 터치/클릭/키 입력에서 무음 버퍼를 재생해 모바일 오디오 잠금을 해제 */
function unlock(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, 22050);
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    /* 무시 */
  }
}

function bindUnlockListeners(): void {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const opts: AddEventListenerOptions = { capture: true, passive: true };
  // 한 번으로 끝내지 않고 계속 듣는다: 백그라운드 복귀 후 다시 잠기는 iOS 대응
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown'] as const) {
    window.addEventListener(type, unlock, opts);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && audioCtx && audioCtx.state !== 'running') {
      audioCtx.resume().catch(() => undefined);
    }
  });
}
bindUnlockListeners();

/** 2초짜리 화이트 노이즈 버퍼 (셔터·인화 소리용, 한 번만 생성) */
function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    const length = Math.floor(ctx.sampleRate * 2);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

interface ToneOptions {
  type?: OscillatorType;
  /** 시작 시각 (현재 시각 기준 초) */
  at?: number;
  duration: number;
  volume?: number;
  attack?: number;
  /** 끝날 때의 주파수 (미끄러지는 음) */
  slideTo?: number;
  /** 로우패스 차단 주파수 (금관 느낌 등) */
  lowpass?: number;
  detune?: number;
}

/** 엔벨로프가 있는 단일 음 */
function tone(ctx: AudioContext, freq: number, o: ToneOptions): void {
  if (!masterGain) return;
  const t0 = ctx.currentTime + (o.at ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const vol = o.volume ?? 0.3;
  const attack = o.attack ?? 0.005;

  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + o.duration);
  if (o.detune) osc.detune.setValueAtTime(o.detune, t0);

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + o.duration);

  if (o.lowpass) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(o.lowpass, t0);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(masterGain);
  osc.start(t0);
  osc.stop(t0 + o.duration + 0.05);
}

interface NoiseOptions {
  at?: number;
  duration: number;
  volume?: number;
  filterType?: BiquadFilterType;
  frequency?: number;
  /** 끝날 때의 필터 주파수 */
  sweepTo?: number;
  q?: number;
  attack?: number;
}

/** 필터를 거친 노이즈 한 덩어리 */
function noise(ctx: AudioContext, o: NoiseOptions): void {
  if (!masterGain) return;
  const t0 = ctx.currentTime + (o.at ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = o.filterType ?? 'bandpass';
  filter.frequency.setValueAtTime(o.frequency ?? 2000, t0);
  if (o.sweepTo) filter.frequency.exponentialRampToValueAtTime(o.sweepTo, t0 + o.duration);
  filter.Q.value = o.q ?? 0.8;
  const gain = ctx.createGain();
  const vol = o.volume ?? 0.3;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack ?? 0.004));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + o.duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  // 매번 다른 지점에서 시작해 기계적인 반복감을 줄인다
  src.start(t0, Math.random() * 1.5);
  src.stop(t0 + o.duration + 0.05);
}

/** 음소거가 아니고 오디오를 쓸 수 있을 때만 실행 */
function play(fn: (ctx: AudioContext) => void): void {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx || !masterGain) return;
  try {
    fn(ctx);
  } catch {
    /* 소리는 실패해도 앱 흐름을 막지 않는다 */
  }
}

export const soundEffects = {
  /** 카운트다운 3·2 "똑" */
  playTick(): void {
    play((ctx) => {
      tone(ctx, 880, { type: 'triangle', duration: 0.11, volume: 0.32 });
      tone(ctx, 1760, { type: 'sine', duration: 0.05, volume: 0.1 });
    });
  },

  /** 카운트다운 마지막 "띵!" (한 옥타브 위, 조금 길게) */
  playFinalBeep(): void {
    play((ctx) => {
      tone(ctx, 1318.5, { type: 'triangle', duration: 0.3, volume: 0.36 });
      tone(ctx, 2637, { type: 'sine', duration: 0.22, volume: 0.12 });
    });
  },

  /** 카메라 셔터 "찰칵" (셔터막 두 번 + 낮은 몸통 울림) */
  playShutter(): void {
    play((ctx) => {
      noise(ctx, { duration: 0.035, volume: 0.55, filterType: 'highpass', frequency: 3200, attack: 0.001 });
      tone(ctx, 190, { type: 'square', duration: 0.05, volume: 0.16, slideTo: 90, lowpass: 900 });
      noise(ctx, { at: 0.075, duration: 0.06, volume: 0.5, filterType: 'bandpass', frequency: 2200, q: 0.9, attack: 0.001 });
      tone(ctx, 130, { at: 0.075, type: 'square', duration: 0.07, volume: 0.14, slideTo: 60, lowpass: 700 });
      noise(ctx, { at: 0.14, duration: 0.09, volume: 0.1, filterType: 'highpass', frequency: 5200 });
    });
  },

  /** 스티커·마법 꾸미기 "샤라랑" */
  playSparkle(): void {
    play((ctx) => {
      // 도-미-솔-도-미 펜타토닉 상행 + 살짝 어긋난 배음으로 반짝임
      const notes = [1046.5, 1318.5, 1568, 2093, 2637, 3136];
      notes.forEach((f, i) => {
        tone(ctx, f, { at: i * 0.055, type: 'sine', duration: 0.32, volume: 0.17 });
        tone(ctx, f * 2, { at: i * 0.055 + 0.012, type: 'triangle', duration: 0.16, volume: 0.05, detune: 9 });
      });
      noise(ctx, { duration: 0.42, volume: 0.035, filterType: 'highpass', frequency: 7000 });
    });
  },

  /** 인화기에서 사진이 "지이잉—" 밀려 나오는 소리 (약 1.6초) */
  playPrintSlide(): void {
    play((ctx) => {
      // 종이가 롤러를 스치는 소리
      noise(ctx, { duration: 1.5, volume: 0.16, filterType: 'bandpass', frequency: 900, sweepTo: 1700, q: 1.4, attack: 0.08 });
      // 모터 윙 소리
      tone(ctx, 92, { type: 'sawtooth', duration: 1.5, volume: 0.1, slideTo: 124, lowpass: 520, attack: 0.08 });
      tone(ctx, 184, { type: 'square', duration: 1.5, volume: 0.03, slideTo: 248, lowpass: 900, attack: 0.08 });
      // 톱니가 넘어가는 잔 클릭
      for (let i = 0; i < 12; i++) {
        noise(ctx, { at: 0.1 + i * 0.115, duration: 0.02, volume: 0.07, filterType: 'highpass', frequency: 2600, attack: 0.001 });
      }
      // 다 나왔을 때 "탁"
      noise(ctx, { at: 1.52, duration: 0.07, volume: 0.3, filterType: 'lowpass', frequency: 1400, attack: 0.001 });
      tone(ctx, 150, { at: 1.52, type: 'sine', duration: 0.1, volume: 0.2, slideTo: 70 });
    });
  },

  /** 완성 축하 팡파르 "빠바밤~!" */
  playFanfare(): void {
    play((ctx) => {
      // 금관 느낌: 톱니파 + 로우패스, 살짝 어긋난 두 대를 겹친다
      const brass = (freq: number, at: number, duration: number, volume = 0.17) => {
        tone(ctx, freq, { at, type: 'sawtooth', duration, volume, lowpass: 2400, attack: 0.02 });
        tone(ctx, freq, { at, type: 'sawtooth', duration, volume: volume * 0.6, lowpass: 2000, attack: 0.02, detune: 8 });
      };
      const G4 = 392;
      const C5 = 523.25;
      const E5 = 659.25;
      const G5 = 783.99;
      const C6 = 1046.5;
      brass(G4, 0, 0.14);
      brass(C5, 0.15, 0.14);
      brass(E5, 0.3, 0.14);
      brass(G5, 0.45, 0.3);
      brass(E5, 0.78, 0.13);
      // 마지막 화음을 길게
      brass(C5, 0.93, 0.95, 0.12);
      brass(E5, 0.93, 0.95, 0.12);
      brass(G5, 0.93, 0.95, 0.13);
      brass(C6, 0.93, 0.95, 0.14);
      // 심벌 + 반짝이
      noise(ctx, { at: 0.93, duration: 0.9, volume: 0.1, filterType: 'highpass', frequency: 6000, attack: 0.002 });
      [2093, 2637, 3136, 4186].forEach((f, i) => {
        tone(ctx, f, { at: 1.0 + i * 0.07, type: 'sine', duration: 0.4, volume: 0.07 });
      });
    });
  },

  /** 음소거 설정 (다음 접속에도 유지) */
  setMuted(value: boolean): void {
    muted = value;
    if (masterGain && audioCtx) {
      masterGain.gain.setValueAtTime(value ? 0 : MASTER_VOLUME, audioCtx.currentTime);
    }
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, value ? '1' : '0');
    } catch {
      /* 무시 */
    }
  },

  isMuted(): boolean {
    return muted;
  },
};
