// audio.js - WORDECHO's little synth: a click for a good link, a chime for an
// echo link, a buzz for a mistake. No audio files; one oscillator, short
// envelopes, created lazily on the first user gesture.

let ctx = null;

function tone(freq, seconds, type, gainPeak, delay = 0) {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  } catch { /* sound is a garnish, never a blocker */ }
}

export const sfx = {
  good: () => tone(660, 0.1, 'sine', 0.08),
  echo: () => { tone(660, 0.12, 'triangle', 0.1); tone(990, 0.18, 'triangle', 0.09, 0.08); },
  bad: () => tone(140, 0.18, 'sawtooth', 0.07),
  over: () => { tone(392, 0.2, 'sine', 0.08); tone(330, 0.2, 'sine', 0.08, 0.16); tone(262, 0.34, 'sine', 0.09, 0.32); },
};
