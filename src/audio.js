// Every sound is synthesised, so there are no audio files to load.
let ac, master, music, crowdGain, noiseBuf, timer, nextT = 0, stepN = 0, bpm = 92, muted = false;

export function startAudio() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(comp);
  music = ac.createGain(); music.gain.value = 0.34; music.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Constant crowd murmur; hype turns it up.
  const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 780; f.Q.value = 0.6;
  crowdGain = ac.createGain(); crowdGain.gain.value = 0.015; src.connect(f).connect(crowdGain).connect(master); src.start();
  nextT = ac.currentTime + 0.1;
  timer = setInterval(schedule, 40);
}
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.03); }
export const setBpm = (b) => { bpm = b; };
export const setMusicLevel = (v) => { if (music) music.gain.setTargetAtTime(v, ac.currentTime, 0.2); };
export const setHype = (h) => { if (crowdGain) crowdGain.gain.setTargetAtTime(0.012 + h * 0.16, ac.currentTime, h > 0.5 ? 0.06 : 0.5); };

function env(out, t, peak, attack, decay) {
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); g.connect(out); return g;
}
function tone(f1, f2, dur, peak, type = 'sine', t = ac.currentTime, out = master) {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
  o.connect(env(out, t, peak, 0.004, dur)); o.start(t); o.stop(t + dur + 0.05);
}
function noise(type, f1, f2, dur, peak, t = ac.currentTime, out = master, q = 1) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
  s.connect(f).connect(env(out, t, peak, 0.005, dur)); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

const SFX = {
  dribble: () => { tone(150, 62, 0.09, 0.32); noise('lowpass', 900, 200, 0.05, 0.12); },
  bounce: () => { tone(170, 70, 0.11, 0.3); },
  swish: () => { noise('bandpass', 2600, 5200, 0.24, 0.5, undefined, master, 0.8); },
  chain: () => { for (let i = 0; i < 7; i++) tone(2600 + Math.random() * 2600, 2200, 0.07, 0.07, 'square', ac.currentTime + i * 0.024); noise('highpass', 4000, 6500, 0.22, 0.24); },
  rim: () => { tone(430, 405, 0.3, 0.26, 'triangle'); tone(1130, 1090, 0.2, 0.13, 'square'); tone(120, 60, 0.1, 0.3); },
  slam: () => { tone(120, 34, 0.45, 0.95); noise('lowpass', 1500, 120, 0.32, 0.6); tone(520, 390, 0.4, 0.22, 'triangle'); },
  pass: () => { noise('bandpass', 900, 1700, 0.11, 0.22); },
  squeak: () => { tone(1500 + Math.random() * 500, 2300, 0.07, 0.06, 'sawtooth'); },
  swipe: () => { noise('bandpass', 1200, 2600, 0.12, 0.2); },
  block: () => { tone(210, 70, 0.17, 0.8); noise('lowpass', 2600, 300, 0.12, 0.6); },
  thud: () => { tone(95, 40, 0.24, 0.75); noise('lowpass', 500, 90, 0.2, 0.45); },
  steal: () => { tone(660, 990, 0.09, 0.16, 'square'); },
  fire: () => { noise('lowpass', 300, 2600, 0.7, 0.6); tone(110, 440, 0.6, 0.28, 'sawtooth'); },
  party: () => { [262, 330, 392, 523, 659].forEach((f, i) => tone(f, f, 0.24, 0.17, 'square', ac.currentTime + i * 0.075)); },
  whistle: () => { for (let i = 0; i < 2; i++) tone(2350, 2300, 0.15 + i * 0.25, 0.14, 'square', ac.currentTime + i * 0.2); },
  move: () => { tone(520, 640, 0.05, 0.1, 'square'); },
  ok: () => { tone(392, 392, 0.09, 0.16, 'square'); tone(587, 587, 0.18, 0.16, 'square', ac.currentTime + 0.09); },
  rumble: () => { noise('lowpass', 110, 170, 5, 0.75); noise('bandpass', 420, 520, 4.4, 0.08); },
};
export function sfx(name) { if (ac && !muted) SFX[name](); }

// Boom-bap loop, scheduled a little ahead of the clock.
const KICK = [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0], BASS = [55, 0, 0, 55, 0, 0, 65.4, 0, 0, 0, 73.4, 0, 0, 0, 49, 0];
const CHORDS = [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [146.8, 220, 261.6, 349.2], [164.8, 196, 246.9, 293.7]];
function schedule() {
  if (!ac || ac.state !== 'running') return;
  if (nextT < ac.currentTime - 0.3) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.14) {
    const s = stepN % 16, bar = Math.floor(stepN / 16) % 4, beat = 60 / bpm / 4, t = nextT + (s % 2 ? beat * 0.22 : 0);
    if (KICK[s] || (bar === 3 && s === 14)) tone(130, 42, 0.2, 0.95, 'sine', t, music);
    if (s === 4 || s === 12) { noise('bandpass', 1900, 1300, 0.15, 0.7, t, music, 0.7); tone(210, 150, 0.09, 0.35, 'triangle', t, music); }
    if (s % 2 === 0 || s === 7) noise('highpass', 8200, 8200, s === 14 ? 0.13 : 0.035, 0.2, t, music);
    if (BASS[s]) tone(BASS[s] * (bar === 1 ? 0.794 : bar === 3 ? 0.749 : 1), BASS[s] * 0.99, beat * 2.2, 0.5, 'triangle', t, music);
    if (s === 0 || s === 11) for (const f of CHORDS[bar]) tone(f, f * 0.998, s ? 0.22 : 0.6, 0.075, 'triangle', t, music);
    nextT += beat; stepN++;
  }
}
