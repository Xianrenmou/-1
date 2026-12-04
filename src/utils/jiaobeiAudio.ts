interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

interface WoodVoiceSpec {
  clickFreq: number;
  clickGain: number;
  thudFreq: number;
  thudGain: number;
  thudDecay: number;
  bodyFreq: number;
  bodyGain: number;
  bodyDecay: number;
  pan: number;
}

// Cup 0: deeper, warmer/duller wood knock (偏闷)
// Cup 1: crisper, slightly brighter wood clack (稍亮)
const WOOD_VOICES: [WoodVoiceSpec, WoodVoiceSpec] = [
  {
    clickFreq: 680,
    clickGain: 0.34,
    thudFreq: 146,
    thudGain: 0.44,
    thudDecay: 0.062,
    bodyFreq: 375,
    bodyGain: 0.24,
    bodyDecay: 0.034,
    pan: -0.18,
  },
  {
    clickFreq: 1380,
    clickGain: 0.38,
    thudFreq: 184,
    thudGain: 0.28,
    thudDecay: 0.048,
    bodyFreq: 725,
    bodyGain: 0.36,
    bodyDecay: 0.029,
    pan: 0.18,
  },
];

let sharedCtx: AudioContext | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;
let sharedMasterGain: GainNode | null = null;
let unlockedByGesture = false;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as WindowWithWebkitAudio).webkitAudioContext ||
    null
  );
}

export function isWebAudioSupported(): boolean {
  return getAudioContextConstructor() !== null;
}

export function isAudioUnlocked(): boolean {
  return unlockedByGesture && sharedCtx?.state === 'running';
}

function ensureAudioGraph(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new Ctor();
    sharedMasterGain = null;
    sharedNoiseBuffer = null;
  }

  if (!sharedMasterGain) {
    const compressor = sharedCtx.createDynamicsCompressor();
    compressor.threshold.value = -2;
    compressor.knee.value = 4;
    compressor.ratio.value = 12;
    compressor.attack.value = 0.001;
    compressor.release.value = 0.06;

    const master = sharedCtx.createGain();
    master.gain.value = 2.1;

    master.connect(compressor);
    compressor.connect(sharedCtx.destination);
    sharedMasterGain = master;
  }

  if (!sharedNoiseBuffer) {
    const length = Math.max(1, Math.floor(sharedCtx.sampleRate * 0.055));
    const buffer = sharedCtx.createBuffer(1, length, sharedCtx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      // Decay the raw burst slightly to mimic crisp physical contact noise
      const env = Math.pow(1 - i / length, 1.4);
      channel[i] = (Math.random() * 2 - 1) * env;
    }
    sharedNoiseBuffer = buffer;
  }

  return sharedCtx;
}

/**
 * Unlocks/resumes Web Audio strictly inside a direct user click/tap gesture.
 * Returns true if the context is running or actively resuming from that gesture.
 */
export async function unlockAudioOnClick(): Promise<boolean> {
  const ctx = ensureAudioGraph();
  if (!ctx) return false;

  unlockedByGesture = true;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }

  return ctx.state === 'running';
}

/**
 * Synthesizes a dry, short wooden impact against an aged wooden table.
 * @param index 0 for duller/warmer cup (偏闷), 1 for brighter cup (稍亮)
 * @param level 1.0 for primary table touchdown, ~0.24 for light settle tap
 * @param delaySeconds optional offset from current audio clock
 */
export function playWoodImpact(
  index: 0 | 1,
  level = 1,
  delaySeconds = 0,
): void {
  if (!unlockedByGesture) return;
  const ctx = sharedCtx;
  const master = sharedMasterGain;
  const noiseBuffer = sharedNoiseBuffer;
  if (!ctx || !master || !noiseBuffer || ctx.state !== 'running') return;

  const base = WOOD_VOICES[index];
  const jitter = 0.96 + Math.random() * 0.08;
  const start = ctx.currentTime + Math.max(0, delaySeconds);
  const clampedLevel = Math.max(0.05, Math.min(1, level));

  const outputNode: AudioNode =
    typeof ctx.createStereoPanner === 'function'
      ? (() => {
          const panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(base.pan, start);
          panner.connect(master);
          return panner;
        })()
      : master;

  // 1. Short bandpass-filtered wood-on-wood contact click
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = noiseBuffer;

  const clickFilter = ctx.createBiquadFilter();
  clickFilter.type = 'bandpass';
  clickFilter.frequency.setValueAtTime(base.clickFreq * jitter, start);
  clickFilter.Q.setValueAtTime(2.5, start);

  const clickGain = ctx.createGain();
  const clickPeak = Math.max(0.001, base.clickGain * clampedLevel);
  clickGain.gain.setValueAtTime(0.0001, start);
  clickGain.gain.linearRampToValueAtTime(clickPeak, start + 0.0015);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.024);

  noiseSrc.connect(clickFilter);
  clickFilter.connect(clickGain);
  clickGain.connect(outputNode);
  noiseSrc.start(start);
  noiseSrc.stop(start + 0.032);

  // 2. Aged wooden tabletop hollow low thud (lowpassed triangle, rapid pitch settle)
  const thudOsc = ctx.createOscillator();
  thudOsc.type = 'triangle';
  const thudTargetFreq = base.thudFreq * jitter;
  thudOsc.frequency.setValueAtTime(thudTargetFreq * 1.45, start);
  thudOsc.frequency.exponentialRampToValueAtTime(thudTargetFreq, start + 0.011);

  const thudLowpass = ctx.createBiquadFilter();
  thudLowpass.type = 'lowpass';
  thudLowpass.frequency.setValueAtTime(340, start);

  const thudGain = ctx.createGain();
  const thudPeak = Math.max(0.001, base.thudGain * clampedLevel);
  thudGain.gain.setValueAtTime(0.0001, start);
  thudGain.gain.linearRampToValueAtTime(thudPeak, start + 0.0018);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, start + base.thudDecay);

  thudOsc.connect(thudLowpass);
  thudLowpass.connect(thudGain);
  thudGain.connect(outputNode);
  thudOsc.start(start);
  thudOsc.stop(start + base.thudDecay + 0.01);

  // 3. Hardwood crescent cup body knock (tightly damped bandpass triangle)
  const bodyOsc = ctx.createOscillator();
  bodyOsc.type = 'triangle';
  const bodyTargetFreq = base.bodyFreq * jitter;
  bodyOsc.frequency.setValueAtTime(bodyTargetFreq * 1.24, start);
  bodyOsc.frequency.exponentialRampToValueAtTime(bodyTargetFreq, start + 0.008);

  const bodyBandpass = ctx.createBiquadFilter();
  bodyBandpass.type = 'bandpass';
  bodyBandpass.frequency.setValueAtTime(bodyTargetFreq * 1.15, start);
  bodyBandpass.Q.setValueAtTime(1.6, start);

  const bodyGain = ctx.createGain();
  const bodyPeak = Math.max(0.001, base.bodyGain * clampedLevel);
  bodyGain.gain.setValueAtTime(0.0001, start);
  bodyGain.gain.linearRampToValueAtTime(bodyPeak, start + 0.0012);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, start + base.bodyDecay);

  bodyOsc.connect(bodyBandpass);
  bodyBandpass.connect(bodyGain);
  bodyGain.connect(outputNode);
  bodyOsc.start(start);
  bodyOsc.stop(start + base.bodyDecay + 0.01);
}

/**
 * Very light, dry bamboo-on-bamboo / wood click inside the cylinder while rocking.
 * Kept short (~18ms) so it never rings like a bell or clicks like plastic dice.
 */
export function playBambooRattleTick(intensity = 1): void {
  if (!unlockedByGesture) return;
  const ctx = sharedCtx;
  const master = sharedMasterGain;
  const noiseBuffer = sharedNoiseBuffer;
  if (!ctx || !master || !noiseBuffer || ctx.state !== 'running') return;

  try {
    const start = ctx.currentTime;
    const jitter = 0.9 + Math.random() * 0.2;
    const level = Math.max(0.1, Math.min(1, intensity));

    const outputNode: AudioNode =
      typeof ctx.createStereoPanner === 'function'
        ? (() => {
            const panner = ctx.createStereoPanner();
            panner.pan.setValueAtTime(0.32, start);
            panner.connect(master);
            return panner;
          })()
        : master;

    // 1. Short dry bamboo contact transient
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(1120 * jitter, start);
    noiseFilter.Q.setValueAtTime(2.1, start);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, start);
    noiseGain.gain.linearRampToValueAtTime(0.11 * level, start + 0.0012);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.016);

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(outputNode);
    noiseSrc.start(start);
    noiseSrc.stop(start + 0.022);

    // 2. Ultra-short damped hollow bamboo resonance (~18ms, no sustain)
    const woodOsc = ctx.createOscillator();
    woodOsc.type = 'triangle';
    const baseFreq = 560 * jitter;
    woodOsc.frequency.setValueAtTime(baseFreq * 1.18, start);
    woodOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.86, start + 0.006);

    const woodFilter = ctx.createBiquadFilter();
    woodFilter.type = 'bandpass';
    woodFilter.frequency.setValueAtTime(baseFreq, start);
    woodFilter.Q.setValueAtTime(1.8, start);

    const woodGain = ctx.createGain();
    woodGain.gain.setValueAtTime(0.0001, start);
    woodGain.gain.linearRampToValueAtTime(0.13 * level, start + 0.001);
    woodGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.019);

    woodOsc.connect(woodFilter);
    woodFilter.connect(woodGain);
    woodGain.connect(outputNode);
    woodOsc.start(start);
    woodOsc.stop(start + 0.025);
  } catch {
    // Audio failure must never interrupt drawing
  }
}

/**
 * Quiet, brief dry friction brush as the bamboo slip slides past the wooden cylinder rim.
 * Intentionally softer than the rattle ticks.
 */
export function playCylinderRimBrush(): void {
  if (!unlockedByGesture) return;
  const ctx = sharedCtx;
  const master = sharedMasterGain;
  if (!ctx || !master || ctx.state !== 'running') return;

  try {
    const start = ctx.currentTime;
    const dur = 0.068;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const brushBuf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = brushBuf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const u = i / sampleCount;
      // Gentle dry slide envelope
      const env = Math.sin(Math.PI * Math.pow(u, 0.75));
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = brushBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1320, start);
    filter.frequency.exponentialRampToValueAtTime(860, start + dur);
    filter.Q.setValueAtTime(1.1, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.065, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const outputNode: AudioNode =
      typeof ctx.createStereoPanner === 'function'
        ? (() => {
            const panner = ctx.createStereoPanner();
            panner.pan.setValueAtTime(0.28, start);
            panner.connect(master);
            return panner;
          })()
        : master;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(outputNode);
    src.start(start);
    src.stop(start + dur + 0.008);
  } catch {
    // Audio failure must never interrupt drawing
  }
}

/**
 * Crisp, close, dry "ta" when the lightweight bamboo slip contacts the wooden table.
 */
export function playSlipDeskTap(level = 1): void {
  if (!unlockedByGesture) return;
  const ctx = sharedCtx;
  const master = sharedMasterGain;
  const noiseBuffer = sharedNoiseBuffer;
  if (!ctx || !master || !noiseBuffer || ctx.state !== 'running') return;

  try {
    const start = ctx.currentTime;
    const jitter = 0.95 + Math.random() * 0.1;
    const clampedLevel = Math.max(0.1, Math.min(1, level));

    const outputNode: AudioNode =
      typeof ctx.createStereoPanner === 'function'
        ? (() => {
            const panner = ctx.createStereoPanner();
            panner.pan.setValueAtTime(-0.04, start);
            panner.connect(master);
            return panner;
          })()
        : master;

    // 1. Crisp dry surface contact transient
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(1220 * jitter, start);
    clickFilter.Q.setValueAtTime(2.1, start);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.0001, start);
    clickGain.gain.linearRampToValueAtTime(0.23 * clampedLevel, start + 0.0012);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.015);

    noiseSrc.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(outputNode);
    noiseSrc.start(start);
    noiseSrc.stop(start + 0.022);

    // 2. Dry wooden tabletop knock ("嗒")
    const deskOsc = ctx.createOscillator();
    deskOsc.type = 'triangle';
    const deskFreq = 220 * jitter;
    deskOsc.frequency.setValueAtTime(deskFreq * 1.4, start);
    deskOsc.frequency.exponentialRampToValueAtTime(deskFreq * 0.78, start + 0.007);

    const deskLp = ctx.createBiquadFilter();
    deskLp.type = 'lowpass';
    deskLp.frequency.setValueAtTime(760, start);

    const deskGain = ctx.createGain();
    deskGain.gain.setValueAtTime(0.0001, start);
    deskGain.gain.linearRampToValueAtTime(0.25 * clampedLevel, start + 0.0012);
    deskGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.028);

    deskOsc.connect(deskLp);
    deskLp.connect(deskGain);
    deskGain.connect(outputNode);
    deskOsc.start(start);
    deskOsc.stop(start + 0.035);

    // 3. Light crisp bamboo body click
    const slipOsc = ctx.createOscillator();
    slipOsc.type = 'triangle';
    const slipFreq = 710 * jitter;
    slipOsc.frequency.setValueAtTime(slipFreq * 1.2, start);
    slipOsc.frequency.exponentialRampToValueAtTime(slipFreq, start + 0.005);

    const slipBp = ctx.createBiquadFilter();
    slipBp.type = 'bandpass';
    slipBp.frequency.setValueAtTime(slipFreq, start);
    slipBp.Q.setValueAtTime(1.7, start);

    const slipGain = ctx.createGain();
    slipGain.gain.setValueAtTime(0.0001, start);
    slipGain.gain.linearRampToValueAtTime(0.16 * clampedLevel, start + 0.001);
    slipGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.019);

    slipOsc.connect(slipBp);
    slipBp.connect(slipGain);
    slipGain.connect(outputNode);
    slipOsc.start(start);
    slipOsc.stop(start + 0.025);
  } catch {
    // Audio failure must never interrupt drawing
  }
}
