// Sound: recorded effects, a music loop for each court, the crowd, and the MC on top. See assets/CREDITS.md for sources.
const DIR = new URL('../assets/', import.meta.url).href;
// name: [files, volume, pitch wobble]. Several files means a different one each time.
const SFX = {
  dribble: [['dribble1', 'dribble2', 'dribble3', 'dribble4'], 0.62, 0.05], bounce: [['bounce'], 0.7, 0.08], chain: [['chain'], 0.9, 0.06],
  rim: [['rim1', 'rim2'], 0.8, 0.04], slam: [['slam'], 1, 0.02], pass: [['pass'], 0.4, 0.1], catch: [['catch'], 0.45, 0.08], squeak: [['squeak1', 'squeak2', 'squeak3'], 0.2, 0.12], swipe: [['swipe'], 0.45, 0.1],
  block: [['block'], 1, 0.04], thud: [['thud'], 0.9, 0.06], steal: [['steal'], 0.7, 0.05], fire: [['fire'], 0.9, 0], party: [['party'], 0.9, 0], whistle: [['whistle'], 0.5, 0.01], move: [['move'], 0.6, 0.03], ok: [['ok'], 0.6, 0],
  count: [['count'], 0.85, 0], go: [['go'], 0.7, 0], rumble: [['rumble'], 0.55, 0.03], cheer: [['cheer', 'cheer2'], 0.75, 0.05], roar: [['roar'], 1, 0.03], ooh: [['ooh'], 0.42, 0.06],
  groan: [['groan1', 'groan2'], 0.7, 0.06], whoa: [['whoa1', 'whoa2'], 0.8, 0.05], claps: [['claps'], 0.5, 0.05], stomp: [['stomp'], 0.5, 0],
};
const CROWD = new Set(['cheer', 'roar', 'ooh', 'groan', 'whoa', 'claps', 'stomp']);      // these drop back while the MC is talking
// [beats a minute, bars in the loop]. Each file is one bar of run-up, the loop, then one bar over. Built by tools/loops.py.
export const TRACKS = { oldschool: [90, 32], funky: [90, 24], flow: [94, 24], style: [86, 24], wozzie: [95, 24], impala: [100, 24], mountains: [87, 24], sax: [88, 32], spheres: [93, 24] };
export const loopPoints = (name) => { const [bpm, bars] = TRACKS[name], bar = 240 / bpm; return [bar, bar * (bars + 1)]; };      // seconds into the file

let ac, master, music, duck, under, stands, crowd, bed, mic, muted = false, level = 0.34, want = null, playing = null;
const buf = new Map();
const load = (path) => { if (!buf.has(path)) buf.set(path, fetch(DIR + path).then((r) => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)).catch((e) => { console.warn('Sound missing', e.message); buf.delete(path); return null; })); return buf.get(path); };
const ready = {};

export function startAudio() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  const limit = ac.createDynamicsCompressor(); limit.threshold.value = -8; limit.ratio.value = 6; limit.attack.value = 0.003; limit.release.value = 0.18; limit.connect(ac.destination);
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  master = gain(muted ? 0 : 0.85, limit); under = gain(1, master); duck = gain(1, under); music = gain(level, duck); stands = gain(1, master); crowd = gain(0.05, stands); mic = gain(1.15, master);
  for (const n of new Set(Object.values(SFX).flatMap((s) => s[0]))) load(`sfx/${n}.mp3`).then((b) => { ready[n] = b; });
  load('sfx/bed.mp3').then((b) => { if (!b) return; bed = ac.createBufferSource(); bed.buffer = b; bed.loop = true; bed.loopStart = 0.06; bed.loopEnd = b.duration - 0.06; bed.connect(crowd); bed.start(0, 0.06); });
  if (want) setTrack(want);
}

export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.85, ac.currentTime, 0.03); }
export const setMusicLevel = (v) => { level = v; if (music) music.gain.setTargetAtTime(v, ac.currentTime, 0.2); };
export const setHype = (h) => { if (crowd) crowd.gain.setTargetAtTime(0.07 + h * 0.34, ac.currentTime, h > 0.5 || h === 0 ? 0.08 : 0.6); };      // up in a flash, down slowly, and gone at once when everyone holds their breath

// Swap tunes with a short crossfade. The loop sits inside the file, so it never clicks at the seam.
export async function setTrack(name) {
  want = name;
  if (!ac || playing?.name === name) return;
  const b = await load(`music/${name}.mp3`);
  if (!b || want !== name || playing?.name === name) return;
  const src = ac.createBufferSource(), g = ac.createGain(), [from, to] = loopPoints(name), t = ac.currentTime;
  src.buffer = b; src.loop = true; src.loopStart = from; src.loopEnd = to;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.25); src.connect(g).connect(music); src.start(t, from);
  if (playing) { const old = playing; old.g.gain.setTargetAtTime(0, t, 0.12); old.src.stop(t + 0.8); buf.delete(`music/${old.name}.mp3`); }      // decoded tunes are big, so keep one
  playing = { name, src, g };
}

// loud: 1 as recorded. delay: seconds from now.
const later = new Set();
export function sfx(name, loud = 1, delay = 0) {
  if (!ac || muted) return;
  const [files, vol, wob] = SFX[name], b = ready[files[Math.floor(Math.random() * files.length)]];
  if (!b) return;
  const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = b; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * wob; g.gain.value = vol * loud * (0.9 + Math.random() * 0.2); s.connect(g).connect(CROWD.has(name) ? stands : master); s.start(t + delay);
  if (delay) { later.add(s); s.onended = () => later.delete(s); }
  if (name === 'slam' || name === 'roar' || name === 'block') { duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(0.45, t, 0.03); duck.gain.setTargetAtTime(1, t + 0.7, 0.5); }      // the music steps back for the big ones
}

// The MC's recordings for one game. The last game's are let go, all but the ones this game needs too.
let lines = new Map();
export function readyLines(ids) {
  if (!ac) return;
  lines = new Map(ids.map((id) => [id, lines.get(id) ?? null]));
  for (const [id, b] of lines) if (!b) load(`mc/${id}.mp3`).then((d) => { buf.delete(`mc/${id}.mp3`); if (d && lines.has(id)) lines.set(id, d); });
}
// Say one. The music drops right back and the crowd a little, until just after the last word. Returns how long it takes, or 0 if it can't be heard.
let speech = null;
export function speak(id) {
  const b = lines.get(id); if (!ac || muted || !b) return 0;
  cut();
  const s = speech = ac.createBufferSource(), t = ac.currentTime; s.buffer = b; s.connect(mic); s.start();
  for (const [g, low] of [[under, 0.3], [stands, 0.55]]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(low, t, 0.05); g.gain.setTargetAtTime(1, t + b.duration + 0.1, 0.35); }
  return b.duration;
}
// The game was paused or left: cut the MC off, and anything the crowd was about to do.
export function hush() { cut(); for (const s of later) s.stop(); later.clear(); }
function cut() {
  if (!speech) return;
  try { speech.stop(); } catch { /* already finished */ }
  speech = null; const t = ac.currentTime; for (const g of [under, stands]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(1, t, 0.1); }
}

// Doors closing: the subway's two-note chime, a falling major third, synthesised so no recording is needed.
// Bell-like partials with a quick strike and a ringing tail.
export function chime(delay = 0) {
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay, out = ac.createGain(); out.gain.value = 0.22; out.connect(master);
  [[784, 0], [622.3, 0.42]].forEach(([f, at]) => {
    const t = t0 + at, g = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.012); g.gain.exponentialRampToValueAtTime(0.25, t + 0.35); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    g.connect(out);
    for (const [k, v] of [[1, 1], [2, 0.32], [3, 0.12], [4.2, 0.05]]) {
      const o = ac.createOscillator(), a = ac.createGain(); o.type = 'sine'; o.frequency.value = f * k; a.gain.value = v;
      o.connect(a).connect(g); o.start(t); o.stop(t + 1.25);
    }
  });
}

// The winning shot's noises are synthesised too: shaped hiss for wind, fire and thunder, bell tones for ice.
let hiss;
function noise(t, secs, type, from, to, q, vol, env) {
  if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; s.loop = true;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + secs);
  g.gain.setValueAtTime(0.0001, t); for (const [at, v] of env) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v * vol), t + at * secs);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 2); s.stop(t + secs);
}
function tone(t, secs, type, from, to, vol) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + secs);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + secs); o.connect(g).connect(master); o.start(t); o.stop(t + secs);
}
const loud = () => !!ac && !muted;
// The ball on its way to win it, rising until it gets there.
export function whoosh(secs = 1.2) { if (loud()) noise(ac.currentTime, secs, 'bandpass', 260, 2200, 1.4, 0.55, [[0.75, 1], [1, 0]]); }
export function erupt() {
  if (!loud()) return; const t = ac.currentTime;
  noise(t, 3, 'lowpass', 900, 110, 0.7, 1.5, [[0.02, 1], [0.3, 0.6], [0.6, 0.45], [1, 0]]); noise(t, 1.8, 'bandpass', 1500, 500, 0.6, 0.4, [[0.03, 1], [1, 0]]); tone(t, 1.6, 'sine', 90, 30, 0.9);
}
export function thunder() {
  if (!loud()) return; const t = ac.currentTime;
  noise(t, 0.16, 'highpass', 2600, 900, 0.5, 0.75, [[0.03, 1], [0.3, 0.35], [0.42, 0.8], [1, 0]]); noise(t + 0.03, 1.7, 'lowpass', 700, 70, 0.8, 1.5, [[0.03, 1], [0.25, 0.4], [0.4, 0.6], [1, 0]]); tone(t, 0.5, 'sine', 120, 36, 0.7);
}
export function ice(first) {
  if (!loud()) return; const t = ac.currentTime;
  if (first) noise(t, 1.6, 'bandpass', 5200, 1300, 0.9, 0.5, [[0.05, 1], [0.5, 0.4], [1, 0]]);
  (first ? [2093, 1760, 1568, 1319, 1047] : [2637, 3136, 3520]).forEach((f, i) => tone(t + i * (first ? 0.07 : 0.03), 0.5, 'triangle', f, f * 0.985, 0.13));
  noise(t, 0.09, 'highpass', 5000, 2500, 0.7, 0.5, [[0.05, 1], [1, 0]]);
}
export function shatter() {
  if (!loud()) return; const t = ac.currentTime;
  noise(t, 0.5, 'highpass', 3600, 1800, 0.7, 0.8, [[0.02, 1], [0.25, 0.35], [1, 0]]); tone(t, 0.12, 'square', 420, 90, 0.16);
  for (let i = 0; i < 12; i++) tone(t + 0.02 + i * i * 0.0055 + Math.random() * 0.03, 0.16 + Math.random() * 0.2, 'triangle', 2300 + Math.random() * 3400, 2100 + Math.random() * 1200, 0.1 * (1 - i / 14));
}
export function splash(first) {
  if (!loud()) return; const t = ac.currentTime;
  if (!first) { noise(t, 0.5, 'bandpass', 1500, 420, 0.7, 0.7, [[0.05, 1], [0.35, 0.4], [1, 0]]); return; }
  noise(t, 0.22, 'lowpass', 1800, 260, 0.8, 1.2, [[0.05, 1], [1, 0]]); noise(t + 0.04, 2.6, 'bandpass', 700, 2400, 0.5, 0.8, [[0.12, 1], [0.45, 0.6], [1, 0]]); tone(t, 0.5, 'sine', 150, 42, 0.6);
}
// Water hitting the camera: a slap, then drips.
export function lens() {
  if (!loud()) return; const t = ac.currentTime;
  noise(t, 0.35, 'lowpass', 2600, 300, 0.9, 1.3, [[0.04, 1], [0.3, 0.4], [1, 0]]); noise(t + 0.05, 1.1, 'highpass', 3800, 2200, 0.6, 0.3, [[0.1, 1], [1, 0]]);
  for (let i = 0; i < 7; i++) { const f = 500 + Math.random() * 700; tone(t + 0.45 + i * 0.2 + Math.random() * 0.12, 0.09, 'sine', f, f * 2.1, 0.11); }
}
export function rocket() { if (loud()) { const f = 700 + Math.random() * 300; tone(ac.currentTime, 0.45, 'sine', f, f * 2.6, 0.06); } }
export function burstBang() {
  if (!loud()) return; const t = ac.currentTime, v = 0.7 + Math.random() * 0.3;
  noise(t, 0.8, 'lowpass', 1100, 90, 0.7, 0.9 * v, [[0.02, 1], [0.3, 0.3], [1, 0]]); tone(t, 0.35, 'sine', 110, 40, 0.4 * v);
}
export function crackers() { if (loud()) for (let i = 0; i < 9; i++) noise(ac.currentTime + i * 0.055 + Math.random() * 0.03, 0.06, 'highpass', 2200, 1200, 0.6, 0.5, [[0.06, 1], [1, 0]]); }
