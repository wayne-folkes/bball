// Sound: recorded effects, four music loops and a crowd that follows the game. See assets/CREDITS.md for sources.
const DIR = new URL('../assets/', import.meta.url).href;
// name: [files, volume, pitch wobble]. Several files means a different one each time.
const SFX = {
  dribble: [['dribble1', 'dribble2', 'dribble3', 'dribble4'], 0.62, 0.05], bounce: [['bounce'], 0.7, 0.08], chain: [['chain'], 0.9, 0.06],
  rim: [['rim1', 'rim2'], 0.8, 0.04], slam: [['slam'], 1, 0.02], pass: [['pass'], 0.4, 0.1], catch: [['catch'], 0.45, 0.08], squeak: [['squeak1', 'squeak2', 'squeak3'], 0.2, 0.12], swipe: [['swipe'], 0.45, 0.1],
  block: [['block'], 1, 0.04], thud: [['thud'], 0.9, 0.06], steal: [['steal'], 0.7, 0.05], fire: [['fire'], 0.9, 0], party: [['party'], 0.9, 0], whistle: [['whistle'], 0.5, 0.01], move: [['move'], 0.6, 0.03], ok: [['ok'], 0.6, 0],
  count: [['count'], 0.85, 0], go: [['go'], 0.7, 0], rumble: [['rumble'], 0.55, 0.03], cheer: [['cheer', 'cheer2'], 0.75, 0.05], roar: [['roar'], 1, 0.03], ooh: [['ooh'], 0.42, 0.06],
};
// [beats a minute, bars in the loop]. Each file is one bar of run-up, the loop, then one bar over. Built by tools/loops.py.
export const TRACKS = { oldschool: [90, 32], funky: [90, 24], flow: [94, 24], style: [86, 24] };
export const loopPoints = (name) => { const [bpm, bars] = TRACKS[name], bar = 240 / bpm; return [bar, bar * (bars + 1)]; };      // seconds into the file

let ac, master, music, duck, crowd, bed, muted = false, level = 0.34, want = null, playing = null;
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
  master = gain(muted ? 0 : 0.85, limit); duck = gain(1, master); music = gain(level, duck); crowd = gain(0.05, master);
  for (const n of new Set(Object.values(SFX).flatMap((s) => s[0]))) load(`sfx/${n}.mp3`).then((b) => { ready[n] = b; });
  load('sfx/bed.mp3').then((b) => { if (!b) return; bed = ac.createBufferSource(); bed.buffer = b; bed.loop = true; bed.loopStart = 0.06; bed.loopEnd = b.duration - 0.06; bed.connect(crowd); bed.start(0, 0.06); });
  if (want) setTrack(want);
}

export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.85, ac.currentTime, 0.03); }
export const setMusicLevel = (v) => { level = v; if (music) music.gain.setTargetAtTime(v, ac.currentTime, 0.2); };
export const setHype = (h) => { if (crowd) crowd.gain.setTargetAtTime(0.07 + h * 0.34, ac.currentTime, h > 0.5 ? 0.08 : 0.6); };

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

export function sfx(name) {
  if (!ac || muted) return;
  const [files, vol, wob] = SFX[name], b = ready[files[Math.floor(Math.random() * files.length)]];
  if (!b) return;
  const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = b; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * wob; g.gain.value = vol * (0.9 + Math.random() * 0.2); s.connect(g).connect(master); s.start();
  if (name === 'slam' || name === 'roar' || name === 'block') { duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(0.45, t, 0.03); duck.gain.setTargetAtTime(1, t + 0.7, 0.5); }      // the music steps back for the big ones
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
