// audio.js — every sound is synthesised with WebAudio. No audio files.
// The context is created on the first user gesture, so headless screenshot
// runs stay silent and never throw.

let ctx = null;
let noiseBuffer = null;

export function initAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    const length = ctx.sampleRate * 1.2;
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return { playKick, playWhistle, playCheer, playBounce };
  } catch (err) {
    return null;
  }
}

function ensureRunning() {
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

// Short low thump for a kick or a shot. Power 0..1 sets the volume.
export function playKick(power) {
  if (!ctx) return;
  ensureRunning();
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
  gain.gain.setValueAtTime(0.25 + 0.45 * power, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.18);
}

// A referee whistle: count short blasts (1 = kick-off, 3 = full time).
export function playWhistle(count) {
  if (!ctx) return;
  ensureRunning();
  for (let i = 0; i < count; i++) {
    const start = ctx.currentTime + i * 0.28;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, start);
    osc.frequency.setValueAtTime(2650, start + 0.05);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
    gain.gain.setValueAtTime(0.12, start + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.26);
  }
}

// Crowd eruption: filtered noise swelling up, then fading over seconds.
export function playCheer() {
  if (!ctx || !noiseBuffer) return;
  ensureRunning();
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(0.35, t + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 2.8);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
  src.stop(t + 3.0);
}

// Soft tick when the ball bounces off a post or a player at speed.
export function playBounce() {
  if (!ctx) return;
  ensureRunning();
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(320, t);
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.09);
}
