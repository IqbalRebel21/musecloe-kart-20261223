// audio.js — tiny WebAudio synth: engine hum, item jingles, countdown beeps.
// Everything is generated; no audio files, no network.

let ctx = null, engineOsc = null, engineGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch (e) { ctx = null; }
}

export function setEngine(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.06);
  engineGain.gain.setTargetAtTime(muted || !racing ? 0 : 0.035 + speedRatio * 0.03, t, 0.09);
}

function tone(freq, dur, type = 'square', vol = 0.08, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  beep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.1); },
  pickup() { tone(660, 0.09); tone(880, 0.09, 'square', 0.08, 0.07); tone(1320, 0.14, 'square', 0.08, 0.14); },
  boost() { tone(220, 0.45, 'sawtooth', 0.09, 0, 980); },
  rocket() { tone(1200, 0.4, 'sawtooth', 0.07, 0, 300); },
  spin() { tone(900, 0.55, 'triangle', 0.1, 0, 160); },
  shield() { tone(520, 0.25, 'sine', 0.1, 0, 1040); },
  lap() { tone(784, 0.12); tone(1046, 0.2, 'square', 0.09, 0.11); },
  fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.22, 'square', 0.09, i * 0.13)); },
  click() { tone(740, 0.06, 'square', 0.05); },
};

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }
