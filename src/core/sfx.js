/** Small synthesised sound effects, so the prototype needs no audio files. */
let ctx = null;

function audioCtx() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { at = 0, dur = 0.12, type = 'sine', vol = 0.15, slideTo = null } = {}) {
  const c = audioCtx();
  if (!c) return;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  pop: () => tone(660, { dur: 0.08, slideTo: 880 }),
  tap: () => tone(520, { dur: 0.05, vol: 0.08 }),
  boing: () => tone(300, { dur: 0.25, type: 'triangle', slideTo: 150 }),
  step: () => tone(180, { dur: 0.04, vol: 0.05, type: 'triangle' }),
  chime: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.09, dur: 0.25 })),
  whee: () => tone(900, { dur: 1.1, type: 'triangle', vol: 0.12, slideTo: 300 }),
  fanfare: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.12, dur: 0.3, type: 'triangle' })),
};

/**
 * Browsers block sound until the user taps. Call this from a tap handler:
 * it starts the audio context with a silent sound (needed on iPhone).
 */
export function unlockAudio() {
  const c = audioCtx();
  if (!c) return;
  try {
    const buffer = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.connect(c.destination);
    src.start(0);
  } catch {
    // ignore
  }
}
