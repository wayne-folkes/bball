// Instant replays: a rolling recording of the last few seconds, which plays to decide, and how to play them back.
// No rendering and no DOM here, so it runs in Node for tests; main.js and stage.js do the showing.
import { DT, ARC, TARGET, hoopDist, signature } from './sim.js';

export const SECONDS = 5;
const N = Math.round(SECONDS / DT);
const STATES = ['run', 'jump', 'shoot', 'dunk', 'steal', 'trick', 'stumble', 'down'];
const PHASES = ['tip', 'play', 'scored', 'inbound', 'over'];
const MODES = ['dead', 'held', 'shot', 'pass', 'lob', 'loose'];
// Everything the renderer and the Baller rig read off a player, as plain numbers.
const NUM = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'face', 't', 'wait', 'T', 'kind', 'hangT', 'trickN', 'turbo', 'sigK', 'hit'];
const FLAGS = ['oop', 'slammed', 'fire', 'sprint', 'shove', 'partyShot'];
const PS = NUM.length + 2;                  // + state code + flag bits
const GS = 14;                              // phase, phaseT, scorer, offense, winner, ball x y z, mode, holder, shooter, time, partyShot, inbounder
const KEEP = new Set(['release', 'lob', 'dunkStart', 'signature', 'dunk', 'oop', 'swish', 'rim', 'block', 'score', 'land', 'bounce', 'catch', 'steal', 'shove', 'ankles', 'finale', 'struck']);

export const LONG = ARC + 1.6;              // a 2 from this far out is worth seeing again whenever it drops
const GAP = { winner: 0, party: 0, oop: 6, big: 7, dunk: 14, deep: 10 };     // game seconds since the last replay
const id = (o) => (o ? o.id : -1);

// A ring buffer of the last SECONDS of sim frames. Frames are numbered from the start of the game; frame n sits in slot n % N.
export class Recorder {
  constructor(players = 6) {
    this.np = players; this.p = new Float64Array(N * players * PS); this.g = new Float64Array(N * GS);
    this.ev = Array.from({ length: N }, () => []); this.n = 0;
  }
  reset() { this.n = 0; }
  get oldest() { return Math.max(0, this.n - N); }
  has(i) { return i >= this.oldest && i < this.n; }

  push(g, events = []) {
    const s = this.n % N, b = g.ball;
    for (let k = 0; k < this.np; k++) {
      const p = g.players[k], o = (s * this.np + k) * PS, a = this.p;
      for (let j = 0; j < NUM.length; j++) a[o + j] = +p[NUM[j]] || 0;
      a[o + NUM.length] = Math.max(0, STATES.indexOf(p.state));
      let f = 0; for (let j = 0; j < FLAGS.length; j++) if (p[FLAGS[j]]) f |= 1 << j;
      a[o + NUM.length + 1] = f;
    }
    const o = s * GS, a = this.g;
    a[o] = Math.max(0, PHASES.indexOf(g.phase)); a[o + 1] = g.phaseT; a[o + 2] = id(g.scorer); a[o + 3] = g.offense; a[o + 4] = g.winner;
    a[o + 5] = b.x; a[o + 6] = b.y; a[o + 7] = b.z; a[o + 8] = Math.max(0, MODES.indexOf(b.mode)); a[o + 9] = id(b.holder); a[o + 10] = id(b.shooter); a[o + 11] = g.time; a[o + 12] = +!!b.partyShot; a[o + 13] = id(g.inbounder);
    const list = this.ev[s]; list.length = 0;
    for (const e of events) if (KEEP.has(e.type)) list.push({ type: e.type, pid: id(e.p), vid: id(e.victim || e.to), pts: e.pts, swing: e.swing, team: e.team, kind: e.kind, d: e.type === 'release' ? hoopDist(e.p) : 0 });
    this.n++;
  }

  events(i) { return this.has(i) ? this.ev[i % N] : []; }
  // The newest frame at or before `from` holding an event that matches.
  find(from, test, back = N) {
    for (let i = Math.min(from, this.n - 1); i >= Math.max(this.oldest, from - back); i--) if (this.events(i).some(test)) return i;
    return -1;
  }

  // Write the moment h (a fractional frame number) into a stand-in game `v` that the stage can draw like the real one.
  // Like the live loop, x is the newer frame and px the older one, with alpha saying how far between them we are.
  fill(v, h) {
    const lo = this.oldest, hi = this.n - 1, i1 = Math.min(hi, Math.max(lo + 1, Math.ceil(h))), i0 = i1 - 1, alpha = Math.min(1, Math.max(0, h - i0));
    const s0 = i0 % N, s1 = i1 % N, a = this.p, st = NUM.length;
    for (let k = 0; k < this.np; k++) {
      const p = v.players[k], o0 = (s0 * this.np + k) * PS, o1 = (s1 * this.np + k) * PS;
      for (let j = 0; j < st; j++) p[NUM[j]] = a[o1 + j];
      p.px = a[o0]; p.py = a[o0 + 1]; p.pz = a[o0 + 2];
      p.state = STATES[a[o1 + st]];
      if (a[o0 + st] === a[o1 + st] && a[o1 + 7] >= a[o0 + 7]) p.t = a[o0 + 7] + (a[o1 + 7] - a[o0 + 7]) * alpha, p.T = a[o0 + 9] + (a[o1 + 9] - a[o0 + 9]) * alpha;     // smooth clocks for slow motion
      const f = a[o1 + st + 1]; for (let j = 0; j < FLAGS.length; j++) p[FLAGS[j]] = !!(f & (1 << j));
    }
    const g0 = s0 * GS, g1 = s1 * GS, G = this.g, b = v.ball, who = (n) => (n >= 0 ? v.players[n] : null);
    v.phase = PHASES[G[g1]]; v.phaseT = G[g1 + 1]; v.scorer = who(G[g1 + 2]); v.offense = G[g1 + 3]; v.winner = G[g1 + 4]; v.time = G[g1 + 11]; v.inbounder = who(G[g1 + 13]);
    b.px = G[g0 + 5]; b.py = G[g0 + 6]; b.pz = G[g0 + 7]; b.x = G[g1 + 5]; b.y = G[g1 + 6]; b.z = G[g1 + 7];
    b.mode = MODES[G[g1 + 8]]; b.holder = who(G[g1 + 9]); b.shooter = who(G[g1 + 10]); b.partyShot = !!G[g1 + 12];
    return alpha;
  }
}

// A stand-in game for drawing replays: the live game's people and crews, with positions from the tape.
export function standIn(g) {
  return {
    players: g.players.map((p) => ({ id: p.id, team: p.team, idx: p.idx, def: p.def, inp: p.inp, px: p.x, py: p.y, pz: p.z, stats: p.stats })),
    ball: { x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, mode: 'dead', holder: null, shooter: null },
    crews: g.crews, humans: [], party: [0, 0], score: g.score, style: g.style, events: [], log: [], mvp: g.mvp,
    phase: 'play', phaseT: 0, scorer: null, offense: 0, winner: -1, finale: g.finale, forWin: -1, time: 0, lineup: false, podium: false, replay: true,
  };
}

// Is this bucket worth a replay? s describes it; lastAt is the game time of the last one.
export function judge(s, lastAt = -1e9) {
  const kind = s.winner ? 'winner' : s.swing ? 'party' : s.oop ? 'oop' : s.dunk ? 'dunk' : s.deep && (s.far >= LONG || s.late) ? 'deep' : null;
  if (!kind || s.time - lastAt < GAP[kind === 'dunk' && s.big ? 'big' : kind]) return null;
  return kind;
}

// Facts about a 'score' event, read off the game right after the step that made it.
export function describe(g, e, rec) {
  const p = e.p, dunk = p.state === 'dunk' && !!p.slammed, sc = g.score;
  const rel = dunk || !rec ? -1 : rec.find(rec.n - 1, (x) => x.type === 'release' && x.pid === p.id, 3 / DT);
  const far = rel < 0 ? (dunk ? 0 : hoopDist(p)) : rec.events(rel).find((x) => x.type === 'release' && x.pid === p.id).d;
  return {
    dunk, big: dunk && signature(p), oop: dunk && !!p.oop, far, deep: !dunk && far > ARC, swing: !!e.swing, time: g.time,
    winner: g.phase === 'over' && g.winner === e.team,
    late: Math.max(sc[0], sc[1]) >= TARGET - 4 && Math.abs(sc[0] - sc[1]) <= 2,
  };
}

// How to show it: which frames, where to slow down, who the camera follows. key is the frame the bucket counted on.
// tail: seconds to keep rolling after it. Returns null when the tape doesn't hold enough of the play.
export function plan(rec, key, pid, how, tail = how === 'shot' ? 0.95 : 0.85) {
  const S = 1 / DT, mine = (type, by = 'pid') => (x) => x.type === type && x[by] === pid;
  let start, slow, focusFrom = -1;
  if (how === 'shot') {
    const rel = rec.find(key, mine('release'), 3 * S);
    if (rel < 0) return null;
    start = rel - 1.4 * S; focusFrom = rel;
    slow = [[rel - 0.2 * S, rel + 0.35 * S], [key - 0.35 * S, key + 0.45 * S]];
  } else if (how === 'oop') {
    const lob = rec.find(key, mine('lob', 'vid'), 3 * S);
    start = (lob < 0 ? key - 1.5 * S : lob - 1.0 * S);
    slow = [[key - 0.75 * S, key + 0.45 * S]];
  } else {
    const go = rec.find(key, mine('dunkStart'), 3 * S);
    start = (go < 0 ? key - 1.2 * S : go) - 1.3 * S;
    slow = [[key - 0.5 * S, key + 0.45 * S]];
  }
  start = Math.max(rec.oldest + 1, Math.round(start));
  const end = Math.min(rec.n - 1, Math.round(key + tail * S));
  if (!(key > start && end - start >= S)) return null;
  return { start, end, key, pid, how, slow, focusFrom, hx: rec.g[(key % N) * GS + 5] };
}

// Playback speed at frame h: full speed for the run-up, slow motion through the moment itself.
export const SLOW = 0.35;
export function speedAt(pl, h) {
  const ramp = 0.25 / DT, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let w = 0;
  for (const [a, b] of pl.slow) w = Math.max(w, ss(a - ramp, a, h) * (1 - ss(b, b + ramp, h)));
  return 1 - (1 - SLOW) * w;
}

// Real seconds a plan takes to play, for tests and for timing things around it.
export function length(pl, step = 1 / 120) {
  let h = pl.start, t = 0;
  while (h < pl.end && t < 60) { h += step / DT * speedAt(pl, h); t += step; }
  return t;
}
