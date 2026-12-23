// Game rules and physics. No rendering, no DOM: runs headless in Node for tests.
// World: x runs hoop to hoop, z is depth (+z toward the camera), y is up. Units are metres.
import { think } from './ai.js';
import { hitTimes } from './finale.js';
import { mark } from './between.js';

export const DT = 1 / 60;
export const HL = 13, HW = 7;             // half length / half width of the painted court
export const HOOP_X = 11.7, RIM_Y = 3.05;
export const BOARD = { x: 12.14, half: 0.95, y: 3.5 };      // the backboard: how far out, half its width, and the height of its middle
export const INTRO = 2.6, TIP_TIME = INTRO + 2.4;       // crews get introduced, 3-2-1, then the ball goes up
export const TIP_OPEN = TIP_TIME + 0.12, TIP_CLOSE = TIP_TIME + 0.48;
export const SIZE = 1.16;                    // players are drawn this much larger than life
export const ARC = 6.2;                   // beyond this a bucket is worth 2
export const TARGET = 21;
const GRAV = 15;                          // players: snappy hops
const BALL_G = 9.8;
const JUMP_V = 6.3;
export const SHOT_IDEAL = 0.36;           // seconds after take-off that is a perfect release
export const SHOT_MAX = 0.66;
// How far off SHOT_IDEAL a release can be, in seconds either way. Inside `perfect` it earns the bonus; `skill` widens that for each
// point of shooting. Past `close` it is badly off, and by `worst` the timing has halved the chance. People get more room than the CPU.
// A perfect release makes up `lift` of whatever chance was missing (less from way out), and never adds less than `bonus`. `guarded` is how much
// of the window a hand right in the shooter's face takes away.
export const TIMING = {
  human: { perfect: 0.05, skill: 0.003, close: 0.14, worst: 0.3, flat: true, lift: 0.6, bonus: 0.18, guarded: 0.5 },      // flat: anywhere in the perfect window is as good as the middle
  cpu: { perfect: 0.045, skill: 0, close: 0.12, worst: 0.3, flat: false, lift: 0, bonus: 0.14, guarded: 0 },
};
// Passing: a tap is thrown at once. Hold for longer and it is timed: let go inside the window for a hard, accurate ball that is
// tough to pick off. Hold too long and everyone sees it coming. A held pass goes by itself at `max`.
export const PASS = {
  tap: 0.12, ideal: 0.3, window: 0.055, max: 0.5,
  quick: { speed: 15, risk: 1 }, early: { speed: 15, risk: 1 }, perfect: { speed: 19, risk: 0.45 }, late: { speed: 12.5, risk: 1.35 },
};
export const judgePass = (t) => ({ grade: t <= PASS.tap ? 'quick' : Math.abs(t - PASS.ideal) < PASS.window ? 'perfect' : t < PASS.ideal ? 'early' : 'late' });
export const PARTY_TIME = 12;
export const TRICK_T = 0.5;
// Tricks, in the order of p.kind. turbo: what it costs. cool: seconds before the next one, and before a steal. burst: speed out of it.
// ankles: how often it drops a defender in reach. swipe: how open the ball is to a steal during the first move of a possession,
// and during any later one, where 1 is as open as a plain dribble.
export const TRICKS = [
  { name: 'Crossover', turbo: 0.1, cool: 0.6, burst: 1, ankles: 0.34, swipe: [0.5, 1] },                        // quick and cheap, but the ball crosses in front of them
  { name: 'Spin cycle', turbo: 0.34, cool: 1.1, burst: 1.12, ankles: 0.4, swipe: [0, 0.5], through: true },     // shoulders past a body in the way
  { name: 'Behind the back', turbo: 0.2, cool: 0.85, burst: 1.1, ankles: 0.16, swipe: [0, 0], freeze: 0.3 },    // can't be stolen, and leaves them flat-footed for this long
  { name: 'Between the legs', turbo: 0.08, cool: 0.3, burst: 0.7, ankles: 0.12, swipe: [0, 1], sets: 1.5 },     // little by itself: sets up the next one
];
const SET_UP = 2.3;      // how much harder a move bites when it follows between the legs in time
export const setUp = (g, p) => p.setT > g.time;

export const NO_INPUT = { x: 0, z: 0, shoot: false, pass: false, trick: false, turbo: false, special: false };

export const hoopX = (team) => (team === 0 ? HOOP_X : -HOOP_X);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const hoopDist = (p, team = p.team) => Math.hypot(p.x - hoopX(team), p.z);
export const reach = (p) => p.y + p.def.h * 1.27;
export const free = (p) => p.state === 'run';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// humanTeams: one entry per human player, e.g. [] = attract mode, [0] = 1P, [0, 1] = versus, [0, 0] = co-op.
export function createGame(crewA, crewB, humanTeams = [], seed = (Math.random() * 1e9) | 0) {
  const spots = [[-0.51, 0.2], [-5.1, 0], [-3.4, 0.5]];
  const players = [];
  [crewA, crewB].forEach((crew, team) => crew.players.forEach((def, i) => {
    // The tallest player takes the tip.
    const spot = spots[(i + 1) % 3];
    const side = team === 0 ? 1 : -1;
    players.push({
      id: players.length, team, idx: i, def,
      x: spot[0] * side, y: 0, z: spot[1] * side, px: spot[0] * side, py: 0, pz: spot[1] * side,      // px, py, pz: where it was a step ago
      vx: 0, vy: 0, vz: 0, face: side * Math.PI / 2,
      state: 'run', t: 0, hit: 0, hitAt: Infinity, passT: null, cool: 0, setT: 0, flatT: 0, turbo: 1, fire: false, fireMakes: 0, streak: 0,
      inp: NO_INPUT, press: {}, ai: { think: 0, spotT: 0, seenX: 0, seenZ: 0 },
      stats: { pts: 0, dunks: 0, blocks: 0, steals: 0, fga: 0, fgm: 0, deep: 0, deepA: 0, reb: 0, ast: 0, tov: 0, long: 0 },
    });
  }));
  return {
    players, crews: [crewA, crewB], rand: rng(seed),
    humans: humanTeams.map((team, i) => ({
      team, pid: team * 3 + (humanTeams.indexOf(team) === i ? 2 : 0), prev: NO_INPUT,
    })),
    ball: { x: 0, y: 1.4, z: 0, px: 0, py: 1.4, pz: 0, vx: 0, vy: 0, vz: 0, mode: 'dead', partyShot: false, holder: null, t: 0, speed: 15, risk: 1, tried: new Set() },
    score: [0, 0], style: [0, 0], party: [0, 0], tricks: 0,
    tipPress: [null, null], phase: 'tip', phaseT: 0, protect: 0, offense: 0, possT: 0, winner: -1, finale: 'volcano', events: [], time: 0, log: [], run: { team: -1, pts: 0, told: false }, assist: null, lead: -1,
  };
}

const emit = (g, type, data = {}) => g.events.push({ type, ...data });
export const humanOf = (g, p) => g.humans.find((h) => h.pid === p.id);
const setState = (p, state, extra = {}) => { p.state = state; p.t = 0; p.partyShot = false; p.passT = null; Object.assign(p, extra); };

export function addStyle(g, team, n) {
  if (g.party[team] > 0) return;
  const before = g.style[team];
  g.style[team] = clamp(before + n, 0, 100);
  if (before < 100 && g.style[team] >= 100) emit(g, 'partyReady', { team });
}

export function step(g, inputs = []) {
  g.time += DT;
  g.phaseT += DT;
  g.possT += DT;
  // Start the perimeter setup window once per possession, even after a long inbound run.
  if (g.possT <= DT) g.frontAt = null;
  if (g.phase === 'play' && g.frontAt == null && g.ball.holder && g.ball.holder.x * hoopX(g.offense) >= 0) g.frontAt = g.possT;
  g.protect = Math.max(0, g.protect - DT);
  for (const o of [...g.players, g.ball]) { o.px = o.x; o.py = o.y; o.pz = o.z; }
  g.players.forEach(mark);

  if (g.phase === 'tip' && g.phaseT < INTRO) for (const p of g.players) p.face = Math.sign(p.x) * 0.25;      // face the camera
  for (const team of [0, 1]) if (g.party[team] > 0) {
    g.party[team] -= DT;
    if (g.party[team] <= 0) { g.party[team] = 0; emit(g, 'partyEnd', { team }); }
  }

  if (g.phase === 'tip' && g.phaseT > 0.4 && g.phaseT < INTRO && g.humans.some((h, i) => inputs[i]?.shoot && !h.was)) g.phaseT = INTRO;      // seen it: straight to the countdown
  if (g.phase === 'tip') {
    for (const p of g.players) updatePlayer(g, p);
    if (g.phaseT >= TIP_TIME) jumpBall(g, inputs);
    g.humans.forEach((h, i) => {
      h.was = !!inputs[i]?.shoot;
      h.prev = inputs[i] || NO_INPUT; // don't turn a held jump into a shot on the catch
    });
    return;
  }

  gatherInput(g, inputs);
  // A teammate can arm a shot on the same tick, regardless of roster order.
  if (g.phase === 'play') for (const p of g.players) {
    if (!p.press.special || g.style[p.team] < 100 || (p.state !== 'run' && p.state !== 'trick')) continue;
    g.style[p.team] = 0;
    g.party[p.team] = PARTY_TIME;
    emit(g, 'party', { team: p.team });
  }
  for (const p of g.players) updatePlayer(g, p);
  separate(g);
  for (const p of g.players) if (p.state === 'shoot' && p.fair && noAngle(p)) stayFair(p);
  updateBall(g);
  if (g.phase === 'over') strike(g);
}

// The winning bucket's finale reaches the losers one by one. p.hit is how long ago it got to them, 0 for not yet.
function strike(g) {
  for (const p of g.players) {
    if (p.hit > 0) p.hit += DT;
    if (p.hit || !(g.phaseT >= p.hitAt)) continue;
    p.hit = DT; p.vx = p.vz = 0;
    if (g.finale === 'freeze') setState(p, 'run');
    else {
      setState(p, 'down');
      const dx = p.x - g.ball.x, d = Math.max(0.1, Math.hypot(dx, p.z)), v = { volcano: 6, splash: 7 }[g.finale] ?? 2.5;      // blown or washed away from the hoop
      p.vx = dx / d * v; p.vz = p.z / d * v;
      if (g.finale !== 'lightning') p.vy = 3.4;
    }
    emit(g, 'struck', { p, kind: g.finale });
  }
}

// The first fresh tap on JUMP wins. Each crew gets one attempt, including in co-op.
// Keep the toss and tap-back out of loose-ball pickup and rebound accounting.
function jumpBall(g, inputs) {
  const t = g.phaseT, b = g.ball, contact = TIP_TIME + 0.67, catchAt = contact + 0.45;
  if (!g.tipCPU) {
    emit(g, 'tip');
    g.tipCPU = [0, 1].map(team => g.humans.some(h => h.team === team)
      ? Infinity : TIP_OPEN + 0.2 + g.rand() * 0.13);
  }
  for (const team of [0, 1]) {
    const tapped = g.humans.some((h, i) => h.team === team && inputs[i]?.shoot && !h.was);
    if (g.tipPress[team] == null && t <= TIP_CLOSE && (tapped || t >= g.tipCPU[team])) {
      g.tipPress[team] = t;
      const p = g.players[team * 3 + 2];
      setState(p, 'jump');
      p.vy = t < TIP_OPEN ? 4.1 : 5.6;
      emit(g, 'jump', { p });
    }
  }
  if (t < contact) {
    const u = (t - TIP_TIME) / (contact - TIP_TIME);
    b.y = 1.4 + 2.24 * u * (2 - u);
    return;
  }
  if (g.tipWinner == null) {
    const [a, c] = g.tipPress.map(v => v == null ? TIP_CLOSE + DT : v >= TIP_OPEN ? v : Infinity);
    g.tipWinner = a === c ? (g.rand() < 0.5 ? 0 : 1) : a < c ? 0 : 1;
  }
  // If both miss the cue, the center collects the falling ball instead of a phantom tap.
  const missed = !(g.tipPress[g.tipWinner] >= TIP_OPEN);
  const receiver = g.players[g.tipWinner * 3 + (missed ? 2 : 1)];
  const u = Math.min(1, (t - contact) / (missed ? 0.68 : catchAt - contact));
  b.x = receiver.x * u; b.z = receiver.z * u;
  b.y = missed ? 3.64 - 2.24 * u * u : 3.64 - 2.24 * u + 1.6 * u * (1 - u);
  if (u >= 1) {
    g.phase = 'play'; g.phaseT = 0; g.possT = 0; g.protect = 0.8;
    setHolder(g, receiver);
    emit(g, 'tipWon', { team: receiver.team, p: receiver });
  }
}

function gatherInput(g, inputs) {
  for (const p of g.players) {
    const h = humanOf(g, p);
    const prev = h ? h.prev : p.inp;
    const cur = g.phase === 'over' ? NO_INPUT
      : h ? inputs[g.humans.indexOf(h)] || NO_INPUT : think(g, p);
    p.press = {};
    for (const k of ['shoot', 'pass', 'trick', 'special']) p.press[k] = cur[k] && !prev[k];
    p.inp = p === g.inbounder ? inbounding(g, p, cur) : cur;
  }
  g.humans.forEach((h) => { h.prev = g.players[h.pid].inp; });
}

// ---------------------------------------------------------------- inbounds
// After a basket the other crew fetches the ball, walks it out past the baseline and throws it in.
export const inPlace = (g, p) => g.phase === 'inbound' && (dist(p, g.inSpot) < 0.4 || g.phaseT > 2.6);
function inbounding(g, p, cur) {
  const o = g.phase === 'scored' ? g.ball : g.phase === 'inbound' && !inPlace(g, p) ? g.inSpot : null;
  if (!o) return g.phase === 'inbound' ? { ...cur, shoot: false, trick: false, turbo: false } : cur;
  const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), k = d > 0.1 ? Math.min(1, d / 0.8) / d : 0;
  return { ...cur, x: dx * k, z: dz * k, shoot: false, trick: false, turbo: false };
}

// ---------------------------------------------------------------- control hand-off
function giveControl(g, p) {
  if (humanOf(g, p)) return;
  const mates = g.humans.filter((h) => h.team === p.team && g.players[h.pid] !== g.ball.holder);
  if (!mates.length) return;
  mates.sort((a, b) => dist(g.players[a.pid], p) - dist(g.players[b.pid], p));
  mates[0].pid = p.id;
}

function switchDefender(g, p) {
  const h = humanOf(g, p);
  const next = g.players.filter((q) => q.team === p.team && !humanOf(g, q))
    .sort((a, b) => dist(a, g.ball) - dist(b, g.ball))[0];
  if (h && next) { h.pid = next.id; emit(g, 'switch', { p: next }); }
}

// ---------------------------------------------------------------- players
export function maxSpeed(g, p, turbo) {
  let v = 5.5 + p.def.spd * 0.2;
  if (turbo) v *= 1.42;
  if (g.ball.holder === p) v *= 0.94;
  if (p.fire) v *= 1.06;
  return v;
}

function updatePlayer(g, p) {
  p.t += DT;
  p.cool = Math.max(0, p.cool - DT);
  const has = g.ball.holder === p;
  const freeTurbo = p.fire || g.party[p.team] > 0;
  const moving = Math.hypot(p.inp.x, p.inp.z) > 0.2;
  p.sprint = p.inp.turbo && moving && p.turbo > 0.02 && p.state === 'run';
  p.turbo = clamp(p.turbo + (freeTurbo ? 1 : p.sprint ? -0.34 : 0.2) * DT, 0, 1);

  switch (p.state) {
    case 'run': act(g, p, has); break;
    case 'jump': if (p.t > 0.1 && p.y <= 0) setState(p, 'run'); break;
    case 'shoot': {
      face(p, hoopX(p.team), 0);
      const done = p.t >= SHOT_MAX || (!p.inp.shoot && p.t > 0.14);
      if (has && done) release(g, p);
      if (p.t > 0.1 && p.y <= 0) setState(p, 'run');
      break;
    }
    case 'dunk': updateDunk(g, p); break;
    case 'steal':
      if (!p.done && p.t > 0.09) { p.done = true; tryStrip(g, p); }
      if (p.state === 'steal' && p.t > 0.42) setState(p, 'run');
      break;
    case 'trick':
      // A tap near the exit keeps its aim and turbo modifier, even if the
      // player lets go before the dribble animation finishes.
      if (has && p.t >= TRICK_T - 0.2 && (p.press.shoot || p.press.pass)) {
        p.followUp = { shoot: p.press.shoot, turbo: p.inp.turbo, x: p.inp.x, z: p.inp.z };
      }
      if (p.t >= TRICK_T) {
        setState(p, 'run');
        const next = p.followUp;
        p.followUp = null;
        if (has && next && g.phase === 'play') {
          if (next.shoot) startShot(g, p, next);
          else startPass(g, p, next);
        }
      }
      break;
    case 'stumble': if (p.t > 0.95) setState(p, 'run'); break;
    case 'down': if (p.hit > 0) p.t = Math.min(p.t, 0.7); else if (p.t > 1.25) setState(p, 'run'); break;      // the finale keeps them on the floor
  }
  if (p.state !== 'dunk') move(g, p);
}

// Winding up a pass. The CPU, and anyone throwing a lob, lets go straight away. Returns whether the button was spent on it.
function windPass(g, p) {
  if (p.passT == null) {
    if (!p.press.pass) return false;
    const lob = p.inp.turbo && g.players.some((q) => q.team === p.team && q !== p && oopReady(q));
    if (lob || !humanOf(g, p)) startPass(g, p); else p.passT = 0;
    return true;
  }
  p.passT += DT;
  if (!p.inp.pass || p.passT >= PASS.max - 1e-9) { const t = p.passT; p.passT = null; startPass(g, p, { ...p.inp, turbo: false }, t); }      // a wound-up pass stays a pass, to whoever the meter was on
  return true;
}

function act(g, p, has) {
  if (!has) p.passT = null;
  if (g.phase === 'inbound' && has) { if (inPlace(g, p) && windPass(g, p)) return; if (g.phaseT > 3.5) startPass(g, p); return; }
  if (g.phase !== 'play') { if ((g.phase === 'scored' || g.phase === 'inbound') && p.press.pass && humanOf(g, p) && g.offense !== p.team) switchDefender(g, p); return; }
  if (has) {
    if (p.press.shoot) startShot(g, p);
    else if (windPass(g, p)) return;
    else if (p.press.trick && p.cool <= 0) startTrick(g, p);
  } else if (p.press.shoot) {
    setState(p, 'jump');
    p.vy = JUMP_V;
    emit(g, 'jump', { p });
  } else if (p.press.trick && p.cool <= 0) {
    const shove = p.inp.turbo && p.turbo > 0.3;
    if (shove) p.turbo -= 0.3;
    setState(p, 'steal', { shove, done: false });
    p.cool = 0.95;
    emit(g, 'swipe', { p });
  } else if (p.press.pass && humanOf(g, p)) switchDefender(g, p);
}

const turn = (p, a, rate) => {
  const d = Math.atan2(Math.sin(a - p.face), Math.cos(a - p.face));
  p.face += clamp(d, -rate * DT, rate * DT);
};
const face = (p, x, z) => turn(p, Math.atan2(x - p.x, z - p.z), 16);

function move(g, p) {
  let { x, z } = p.inp;
  const len = Math.hypot(x, z);
  if (len > 1) { x /= len; z /= len; }
  let speed = maxSpeed(g, p, p.sprint), accel = 46;
  if (p === g.inbounder && inPlace(g, p)) speed = 0;
  if (p.state === 'jump' || p.state === 'shoot') { speed *= 0.6; accel = 6; }
  else if (p.state === 'trick') accel = 5;
  else if (p.state === 'run' && p.flatT > g.time) accel = 8;      // caught flat-footed
  else if (p.state === 'steal') { speed *= 0.5; accel = 16; }
  else if (p.state === 'stumble' || p.state === 'down') { speed = 0; accel = 9; }
  const dx = x * speed - p.vx, dz = z * speed - p.vz, d = Math.hypot(dx, dz), k = accel * DT;
  if (d <= k) { p.vx += dx; p.vz += dz; } else { p.vx += dx / d * k; p.vz += dz / d * k; }

  if (p.state === 'run') {
    const defending = g.offense !== p.team && g.ball.holder;
    if (len > 0.2 && !(defending && dist(p, g.ball.holder) < 3)) turn(p, Math.atan2(p.vx, p.vz), 14);
    else if (g.ball.holder === p) face(p, hoopX(p.team), 0);
    else face(p, g.ball.x, g.ball.z);
  }
  p.x += p.vx * DT; p.z += p.vz * DT;
  if (p.y > 0 || p.vy > 0) {
    p.y += p.vy * DT; p.vy -= GRAV * DT;
    if (p.y <= 0) { p.y = 0; p.vy = 0; emit(g, 'land', { p }); }
  }
  bound(p);
}

function bound(p) {
  p.x = clamp(p.x, -HL - 0.8, HL + 0.8);
  p.z = clamp(p.z, -HW - 0.6, HW + 0.6);
}

const spinning = (p) => p.state === 'trick' && TRICKS[p.kind].through;
// Players are solid circles, so a body between you and the hoop matters.
function separate(g) {
  const ps = g.players;
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const a = ps[i], b = ps[j];
    if (a.state === 'dunk' || b.state === 'dunk' || a.state === 'down' || b.state === 'down') continue;
    const d = dist(a, b), min = 0.82;
    if (d >= min) continue;
    const nx = d > 1e-4 ? (a.x - b.x) / d : 1, nz = d > 1e-4 ? (a.z - b.z) / d : 0, push = min - d;
    // A spin holds its line, and whoever is in the way gives ground.
    const give = a.team === b.team ? 0.5 : spinning(a) ? 0 : spinning(b) ? 1 : 0.5;
    a.x += nx * push * give; a.z += nz * push * give; b.x -= nx * push * (1 - give); b.z -= nz * push * (1 - give);
    bound(a); bound(b);
    const left = give === 0.5 ? 0 : min - dist(a, b);      // nowhere for them to go: the spinner stops short instead
    if (left > 1e-6) { const s = give ? b : a, k = give ? -left : left; s.x += nx * k; s.z += nz * k; bound(s); }
  }
}

// ---------------------------------------------------------------- offense
export function canDunk(p, turbo) {
  const d = hoopDist(p), dir = Math.sign(hoopX(p.team));
  if (p.def.dnk < 4 || p.x * dir > HOOP_X + 0.1) return false;
  if (d > (turbo ? 2.5 + p.def.dnk * 0.27 : 1.5 + p.def.dnk * 0.1)) return false;
  return d < 1.8 || (p.vx * (hoopX(p.team) - p.x) - p.vz * p.z) / d > 1.5;   // heading at the rim
}

// Lock the charge to this attempt. Blocks, misses, strips and broken lobs
// spend it too. The timer only limits when the gather can begin.
function takeParty(g, p) {
  if (g.party[p.team] <= 0) return false;
  g.party[p.team] = 0;
  emit(g, 'partyShot', { p, team: p.team });
  return true;
}

function startShot(g, p, input = p.inp) {
  if (canDunk(p, input.turbo && p.turbo > 0.05)) return startDunk(g, p, false);
  setState(p, 'shoot', { fair: !noAngle(p), partyShot: takeParty(g, p), relT: SHOT_IDEAL + (g.rand() + g.rand() - 1) * (0.2 - p.def.sht * 0.012) });
  p.vy = 5.4;
  emit(g, 'jump', { p });
}

// A dunk is the surest shot in the game. block: a defender in the air at the rim, evenly matched, and what each point of
// difference is worth. clank: each body standing under the rim.
const DUNK = { block: 0.15, skill: 0.025, clank: 0.065 };
// A signature: keep Shoot held after take-off, or press it while an alley-oop is on its way, and a plain dunk becomes the player's
// own (dunks.js). hold: how long the button stays down. by, oopBy: how far through the flight it has to have started. hang and
// lift: how much longer and higher it goes, which is the price, since anyone who reads it has time to go up too. Near the top of
// their jump (float: how fast they may still be moving) they get to it `timed` times as often, on the way down only `late`.
export const SIGNATURE = { kind: 5, hold: 0.14, by: 0.34, oopBy: 0.42, hang: 1.24, lift: 0.28, float: 2.4, timed: 2.1, late: 0.5, clank: 1.35, style: 18, oopStyle: 26, rimT: 0.58 };
export const signature = (p) => p.state === 'dunk' && p.kind === SIGNATURE.kind && !p.partyShot;
function startDunk(g, p, oop) {
  const hx = hoopX(p.team), d = Math.max(hoopDist(p), 0.01);
  const T = 0.44 + d * 0.066;
  // Finish on the court side of the rim, whatever angle the drive came from.
  let nx = (p.x - hx) / d, nz = p.z / d;
  if (nx * Math.sign(hx) > -0.35) { nx = -Math.sign(hx) * 0.35; nz = Math.sign(nz || 1) * 0.94; }
  const wild = p.def.dnk >= 8 || p.fire, keep = humanOf(g, p) ? !oop : g.rand() < showsOff(g, p);
  setState(p, 'dunk', {
    partyShot: takeParty(g, p), oop, wait: oop ? 0.2 : 0, T, slammed: false, vx: 0, vz: 0, vy: 0, tried: new Set(),
    kind: Math.floor(g.rand() * (wild && !(keep && !humanOf(g, p)) ? 5 : 3)), sigK: 0, keep,      // no point starting a flip only to swap it for a signature
    lift: 0.35 + p.def.dnk * 0.1 + (p.fire ? 0.6 : 0),
    from: { x: p.x, z: p.z }, to: { x: hx + nx * 0.55, z: nz * 0.55 },
  });
  if (!oop) emit(g, 'dunkStart', { p });
}

// CPU players save it for a clear lane, or for when they can't miss anyway.
const showsOff = (g, p) => (openness(g, p) > 2.4 ? 0.55 : 0.12) + (p.fire ? 0.25 : 0);

// Turn a plain dunk into a signature if they are asking for one and there is still time.
function goBig(g, p) {
  const s = (p.t - p.wait) / p.T, S = SIGNATURE, human = humanOf(g, p);
  if (human) p.keep = p.oop ? p.keep || p.press.shoot : p.keep && p.inp.shoot;      // off the dribble it is one long press. For a lob the ball is in the air, so any press will do
  const coming = g.ball.holder === p || (g.ball.mode === 'lob' && g.ball.target === p);      // a lob can be picked off on the way
  if (!coming || signature(p) || p.partyShot || p.slammed || !p.keep || p.t < S.hold || s < 0 || s > (p.oop ? S.oopBy : S.by)) return;
  p.kind = S.kind; p.sigK = s;
  p.plainT = p.T; p.plainLift = p.lift; p.sigT = 0;
  emit(g, 'signature', { p });
}

function updateDunk(g, p) {
  goBig(g, p);
  const big = signature(p);
  if (big && !p.slammed) {      // stretch the flight without a jolt: the same point along it, on a longer clock
    const at = (p.t - DT - p.wait) / p.T, k = Math.min(1, (p.sigT += DT) / 0.3), f = k * k * (3 - 2 * k);
    p.T = p.plainT * (1 + (p.oop ? 0 : SIGNATURE.hang - 1) * f); p.lift = p.plainLift + SIGNATURE.lift * f; p.t = p.wait + at * p.T + DT;      // but a lob has a time to keep
  }
  const s = clamp((p.t - p.wait) / p.T, 0, 1);
  const hx = hoopX(p.team), has = g.ball.holder === p;
  face(p, hx, 0);
  if (!p.slammed) {
    const top = RIM_Y + 0.12 - p.def.h * 1.2 * SIZE;
    p.x = p.from.x + (p.to.x - p.from.x) * s;
    p.z = p.from.z + (p.to.z - p.from.z) * s;
    p.y = Math.max(0, top * s + 4 * p.lift * s * (1 - s));
    if (has && s > 0.3 && s < 0.92) for (const q of g.players) {
      if (q.team === p.team || q.y < 0.25 || p.tried.has(q.id) || dist(p, q) > 1.25) continue;
      if (big && !p.oop && q.vy > SIGNATURE.float && s < 0.86) continue;      // still on their way up to it. A lob is in hand too briefly to wait
      p.tried.add(q.id);
      const read = !big || q.vy > SIGNATURE.float ? 1 : q.vy < -SIGNATURE.float ? SIGNATURE.late : SIGNATURE.timed;
      if (g.rand() < clamp(DUNK.block + (q.def.def - p.def.dnk) * DUNK.skill - (p.fire ? 0.1 : 0), 0.03, 0.4) * read) {
        block(g, q, p);
        setState(p, 'down');
        p.vy = 0;
        return;
      }
    }
    if (s >= 1) {
      if (!has) { setState(p, 'jump'); p.vy = 0; return; }   // the lob never arrived
      // A body at the rim can make even a dunk go wrong.
      const crowd = g.players.filter((q) => q.team !== p.team && q.state !== 'down' && q.state !== 'stumble' && dist(p, q) < 1.5).length;
      if (!p.fire && g.rand() < crowd * (DUNK.clank - p.def.dnk * 0.004) * (big ? SIGNATURE.clank : 1)) {
        setState(p, 'jump'); p.vy = 0; p.stats.fga++;
        return rimOut(g, p);
      }
      p.slammed = true; p.hangT = p.t;
      p.stats.dunks++; p.stats.fga++; g.dunkBy = p;
      for (const q of g.players) if (q.team !== p.team && dist(q, p) < 1.7 && q.state !== 'dunk' && g.rand() < (big ? 0.75 : 0.5)) {
        setState(q, 'down');
        const d = Math.max(dist(p, q), 0.1);
        q.vx = (q.x - p.x) / d * 5; q.vz = (q.z - p.z) / d * 5;
      }
      if (!p.partyShot) addStyle(g, p.team, big ? (p.oop ? SIGNATURE.oopStyle : SIGNATURE.style) : p.oop ? 20 : 11);      // a special can't pay for the next one
      emit(g, p.oop ? 'oop' : 'dunk', { p, kind: p.kind, big });
      score(g, p, 1);
    }
  } else if (p.t - p.hangT > (big ? SIGNATURE.rimT : 0.38)) {
    setState(p, 'jump');
    p.vy = 0;
  }
}

// CPU crews facing a human shoot a touch colder and reach less.
export const easesOff = (g, team) => g.humans.length > 0 && !g.humans.some((h) => h.team === team);

const timing = (g, p) => (humanOf(g, p) ? TIMING.human : TIMING.cpu);
// How well the shooter is guarded: 0 is wide open, 1 is a defender in the air right on top of them, 0.6 one standing there.
export function pressure(g, p) {
  let most = 0;
  for (const q of g.players) if (q.team !== p.team && q.state !== 'down' && q.state !== 'stumble') {
    most = Math.max(most, clamp((2.1 - dist(p, q)) / 1.4, 0, 1) * (q.y > 0.15 ? 1 : 0.6));
  }
  return most;
}
// Behind the backboard, with the board between them and the rim. Nothing goes in from there. Off to the side of it is fair.
const pastBoard = (p) => { const out = Math.abs(p.x) - HOOP_X; return p.z * (BOARD.x - HOOP_X) / Math.max(out, 0.01); };      // where the line to the rim meets the board
export const noAngle = (p) => p.x * Math.sign(hoopX(p.team)) > BOARD.x + 0.05 && Math.abs(pastBoard(p)) < BOARD.half + 0.12;
// Whoever took off with a clear look keeps it: neither a drive nor a shove carries them round behind the board.
function stayFair(p) {
  const dir = Math.sign(p.x);
  if (p.px * dir <= BOARD.x + 0.05) { p.x = dir * BOARD.x; p.vx = 0; return; }
  const edge = (BOARD.half + 0.12) * (Math.abs(p.x) - HOOP_X) / (BOARD.x - HOOP_X);      // came in from the corner: stop at the edge of its shadow
  p.z = (Math.sign(p.pz) || 1) * (edge + 1e-6); p.vz = 0;
}
// Half the length of the perfect window, in seconds. No angle, no window.
export const perfectWindow = (g, p) => { const w = timing(g, p); return noAngle(p) ? 0 : (w.perfect + w.skill * p.def.sht) * (1 - w.guarded * pressure(g, p)); };
// What a release at time t gets called.
export function judgeRelease(g, p, t) {
  const err = t - SHOT_IDEAL, off = Math.abs(err);
  return { grade: off < perfectWindow(g, p) ? 'perfect' : err < 0 ? 'early' : 'late', close: off <= timing(g, p).close };
}

export function makeChance(g, p, t) {
  if (noAngle(p)) return 0;
  const d = hoopDist(p), err = Math.abs(t - SHOT_IDEAL), w = timing(g, p), perfect = perfectWindow(g, p), free = w.flat ? perfect : 0;
  let c = d < 2.4 ? 0.86
    : d <= ARC ? 0.72 - 0.035 * (d - 2.4) + (p.def.sht - 5) * 0.025
      : 0.52 - 0.06 * (d - ARC) + (p.def.sht - 5) * 0.035;
  c *= 0.5 + 0.5 * clamp(1 - (err - free) / (w.worst - free), 0, 1);
  if (err < perfect) c += Math.max(w.bonus, w.lift * clamp(1 - (d - ARC - 1.5) / 8, 0, 1) * (1 - c));
  c -= pressure(g, p) * 0.3;
  if (p.fire) c += 0.18;
  if (p.partyShot) c += 0.12;
  if (easesOff(g, p.team)) c -= 0.07;
  c += clamp((g.score[1 - p.team] - g.score[p.team]) * 0.012, 0, 0.1);   // trailing crews get a small lift
  return clamp(c, 0.02, 0.97);
}

function release(g, p) {
  const b = g.ball, d = hoopDist(p), made = g.rand() < makeChance(g, p, p.t);
  const a = g.rand() * Math.PI * 2, off = made ? 0 : 0.24;
  const sx = p.x + Math.sin(p.face) * 0.25, sz = p.z + Math.cos(p.face) * 0.25, sy = reach(p) + 0.1;
  const T = 0.78 + d * 0.05;
  Object.assign(b, {
    holder: null, mode: 'shot', partyShot: p.partyShot, t: 0, T, made, rimGuard: null, shooter: p, pts: d > ARC ? 2 : 1, x: sx, y: sy, z: sz,
    vx: (hoopX(p.team) + Math.cos(a) * off - sx) / T, vz: (Math.sin(a) * off - sz) / T,
    vy: (RIM_Y + (made ? 0 : 0.1) - sy + 0.5 * BALL_G * T * T) / T,
  });
  b.tried.clear(); b.dist = d; b.glass = noAngle(p);
  if (b.glass) {      // straight into the back of the board
    const T = b.T = 0.5, dir = Math.sign(hoopX(p.team));
    b.vx = (dir * (BOARD.x + 0.16) - sx) / T; b.vz = (clamp(pastBoard(p), -BOARD.half, BOARD.half) - sz) / T; b.vy = (BOARD.y - sy + 0.5 * BALL_G * T * T) / T;
  }
  p.stats.fga++; if (b.pts === 2) p.stats.deepA++;
  emit(g, 'release', { p, t: p.t, ...judgeRelease(g, p, p.t), glass: b.glass, half: perfectWindow(g, p), pts: b.pts });
}

export function openness(g, p) {
  return Math.min(...g.players.filter((q) => q.team !== p.team).map((q) => dist(p, q)));
}

export function passTarget(g, p, input = p.inp) {
  const mates = g.players.filter((q) => q.team === p.team && q !== p && q.state !== 'down');
  const len = Math.hypot(input.x, input.z);
  const value = (q) => {
    const d = Math.max(dist(p, q), 0.1);
    const aim = len > 0.3 ? ((q.x - p.x) * input.x + (q.z - p.z) * input.z) / (d * len) : 0;
    return aim * 4 + Math.min(openness(g, q), 3) * 0.5 - hoopDist(q) * 0.05;
  };
  return mates.sort((a, b) => value(b) - value(a))[0];
}

export const oopReady = (q) => free(q) && q.y === 0 && q.def.dnk >= 4 && hoopDist(q) < 6 && Math.abs(q.x) < HOOP_X;

function startPass(g, p, input = p.inp, held = 0) {
  const mates = g.players.filter((q) => q.team === p.team && q !== p && oopReady(q));
  const b = g.ball;
  let q = passTarget(g, p, input);
  const lob = input.turbo && mates.length;
  if (!q) return;
  if (lob) q = mates.sort((m, n) => n.def.dnk - m.def.dnk)[0];
  const { grade } = judgePass(held), h = humanOf(g, p);
  p.passT = null;
  Object.assign(b, { holder: null, mode: 'pass', t: 0, passer: p, target: q, y: p.def.h * 0.72, speed: PASS[grade].speed, risk: lob ? 1 : PASS[grade].risk });
  g.assist = { p, to: q, t: g.time };
  b.tried.clear();
  if (lob) {
    startDunk(g, q, true);
    const T = q.wait + q.T * 0.74, s = 0.74, hy = RIM_Y + 0.12 - q.def.h * 1.2 * SIZE;
    const cx = q.from.x + (q.to.x - q.from.x) * s, cz = q.from.z + (q.to.z - q.from.z) * s;
    const cy = hy * s + 4 * q.lift * s * (1 - s) + q.def.h * 1.25 * SIZE;
    Object.assign(b, { mode: 'lob', partyShot: q.partyShot, T, vx: (cx - b.x) / T, vz: (cz - b.z) / T, vy: (cy - b.y + 0.5 * BALL_G * T * T) / T });
  }
  emit(g, lob ? 'lob' : 'pass', { p, to: q, t: held, grade, by: g.humans.indexOf(h) });
  // Whoever threw it takes over whoever catches it.
  if (h && !humanOf(g, q)) { h.pid = q.id; q.keep = false; }      // and from here it is up to them how to finish a lob
}

function startTrick(g, p) {
  const { x, z, turbo } = p.inp, len = Math.hypot(x, z);
  // X is the attacking axis. Diagonals favor the lane change, not a
  // forward move. CPU handlers name the move they want (see pickMove in ai.js).
  const forward = p.team === 0 ? x : -x;
  const kind = !humanOf(g, p) ? p.inp.move ?? 0
    : turbo ? 1 : len < 0.25 || Math.abs(z) >= Math.abs(x) ? 0 : forward < 0 ? 2 : 3;
  const near = g.players.filter((q) => q.team !== p.team && dist(p, q) < 2.6), m = TRICKS[kind], combo = !m.sets && setUp(g, p);
  p.setT = 0;
  setState(p, 'trick', { kind, followUp: null, trickN: (p.trickN || 0) + 1 });
  g.tricks++;                 // per possession: each extra move buys less
  // Two moves is a move; more than that, or doing it gassed, and the ball gets away from you.
  if (g.rand() < Math.max(0, g.tricks - 2) * 0.22 + (p.turbo < 0.12 && !p.fire ? 0.25 : 0)) {
    setState(p, 'stumble');
    loose(g, p.x, 0.8, p.z, p.inp.x * 5 + (g.rand() - 0.5) * 3, 2, p.inp.z * 5 + (g.rand() - 0.5) * 3, p);
    emit(g, 'fumble', { p });
    return;
  }
  p.cool = m.cool + g.tricks * 0.25;
  if (m.sets) p.setT = g.time + m.sets;
  const v = maxSpeed(g, p, true) * (p.turbo > 0.15 ? Math.max(0.6, 1.15 - g.tricks * 0.15) : 0.6) * m.burst;
  if (!p.fire && g.party[p.team] <= 0) p.turbo = Math.max(0, p.turbo - m.turbo);
  if (len > 0.2) { p.vx = p.inp.x / len * v; p.vz = p.inp.z / len * v; }
  if (near.length) {
    addStyle(g, p.team, Math.max(0, 9 - g.tricks * 3));
    for (const q of near) if (free(q) && dist(p, q) < 1.9) {
      if (g.rand() < m.ankles * (combo ? SET_UP : 1) / g.tricks) {
        setState(q, 'stumble');
        addStyle(g, p.team, 5);
        emit(g, 'ankles', { p, victim: q });
      } else if (m.freeze) { q.vx *= 0.25; q.vz *= 0.25; q.flatT = g.time + m.freeze; }
    }
  }
  emit(g, 'trick', { p, name: m.name, combo, live: near.length > 0 });
}

// ---------------------------------------------------------------- defense
function tryStrip(g, p) {
  const h = g.ball.holder;
  if (p.shove) {
    const foe = g.players.filter((q) => q.team !== p.team && dist(p, q) < 1.45 && q.state !== 'dunk' && q.state !== 'down')
      .sort((a, b) => (b === h) - (a === h) || dist(p, a) - dist(p, b))[0];
    if (!foe || g.protect > 0 || g.rand() > 0.6) return;
    const d = Math.max(dist(p, foe), 0.1);
    setState(foe, 'down');
    foe.vx = (foe.x - p.x) / d * 6; foe.vz = (foe.z - p.z) / d * 6;
    addStyle(g, p.team, -10);
    emit(g, 'shove', { p, victim: foe });
    if (foe === h) loose(g, foe.x, 1.2, foe.z, foe.vx * 0.3, 3, foe.vz * 0.3, foe);
    return;
  }
  if (!h || h.team === p.team || g.protect > 0 || dist(p, h) > 1.45 || h.state === 'dunk') return;
  if (h.state === 'trick') {
    if (g.rand() < 0.5 / g.tricks) { setState(p, 'stumble'); addStyle(g, h.team, 5); emit(g, 'ankles', { p: h, victim: p }); return; }
  }
  const open = h.state === 'trick' ? TRICKS[h.kind].swipe[g.tricks < 2 ? 0 : 1] : 1;
  if (g.rand() < (0.12 + p.def.def * 0.03) * open) {
    p.stats.steals++; h.stats.tov++;
    addStyle(g, p.team, 8);
    note(g, 'steal', p, h);
    emit(g, 'steal', { p, victim: h });
    setHolder(g, p);
  }
}

function block(g, q, shooter) {
  const dir = Math.sign(hoopX(q.team));
  q.stats.blocks++;
  note(g, 'block', q, shooter);
  shooter.streak = 0;
  addStyle(g, q.team, 11);
  loose(g, g.ball.x, Math.max(g.ball.y, 2.4), g.ball.z, dir * (3 + g.rand() * 4), 2 + g.rand() * 2, (g.rand() - 0.5) * 7, shooter);
  emit(g, 'block', { p: q, victim: shooter });
}

// ---------------------------------------------------------------- ball
function loose(g, x, y, z, vx, vy, vz, notFor = null) {
  if (g.phase === 'inbound') { g.phase = 'play'; g.inbounder = null; }
  Object.assign(g.ball, { mode: 'loose', partyShot: false, holder: null, t: 0, x, y, z, vx, vy, vz, notFor, rebound: false });
}

function setHolder(g, p) {
  const b = g.ball;
  if (b.mode === 'pass' || b.mode === 'lob') emit(g, 'catch', { p });
  if (g.assist && g.assist.to !== p) g.assist = null;
  if (g.offense !== p.team || b.mode === 'loose') { g.possT = 0; g.tricks = 0; }
  p.setT = 0;                 // a set-up doesn't outlive the dribble it came from
  Object.assign(b, { holder: p, mode: 'held', partyShot: false, t: 0 });
  g.offense = p.team;
  if (g.phase === 'scored' && p === g.inbounder) { g.phase = 'inbound'; g.phaseT = 0; }
  else if (g.phase === 'scored' || g.phase === 'inbound') { g.phase = 'play'; g.protect = 1.2; g.possT = 0; g.inbounder = null; }
  if (p.state === 'jump' && p.y > 0) p.vy = Math.min(p.vy, 0);
  giveControl(g, p);
}

function fly(b) {
  b.x += b.vx * DT; b.y += b.vy * DT - 0.5 * BALL_G * DT * DT; b.z += b.vz * DT;
  b.vy -= BALL_G * DT;
}

function bounce(g, b) {
  if (b.y < 0.13 && b.vy < 0) {
    b.y = 0.13; b.vy *= -0.68; b.vx *= 0.86; b.vz *= 0.86;
    if (b.vy > 0.7) emit(g, 'bounce', { v: b.vy }); else b.vy = 0;
  }
  if (Math.abs(b.x) > HL + 1.2) { b.x = Math.sign(b.x) * (HL + 1.2); b.vx *= -0.7; }
  if (Math.abs(b.z) > HW + 1) { b.z = Math.sign(b.z) * (HW + 1); b.vz *= -0.7; }
}

function updateBall(g) {
  const b = g.ball, h = b.holder;
  b.t += DT;
  if (b.mode === 'held') {
    const up = h.state === 'shoot' || h.state === 'dunk';
    b.x = h.x + Math.sin(h.face) * 0.35;
    b.z = h.z + Math.cos(h.face) * 0.35;
    b.y = up ? reach(h) : 1;
  } else if (b.mode === 'shot') {
    fly(b);
    // Goaltending is legal through the last frame before rim resolution.
    for (const q of g.players) {
      if (q.team === b.shooter.team || q.y < 0.2 || b.tried.has(q.id)) continue;
      if (dist(q, b) > 0.85 || Math.abs(reach(q) - b.y) > 0.6) continue;
      b.tried.add(q.id);
      if (g.rand() < 0.2 + q.def.def * 0.04) return block(g, q, b.shooter);
    }
    if (b.t >= b.T) finishShot(g);
  } else if (b.mode === 'pass') {
    const q = b.target, dx = q.x - b.x, dz = q.z - b.z, dy = q.y + q.def.h * 0.68 - b.y, d = Math.hypot(dx, dy, dz);
    if (q.state === 'down' || b.t > 2) return loose(g, b.x, b.y, b.z, b.vx * 0.5, 1, b.vz * 0.5);
    if (d < 0.65) return setHolder(g, q);
    const v = b.speed;
    b.vx = dx / d * v; b.vy = dy / d * v; b.vz = dz / d * v;
    b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (g.phase === 'play') intercept(g, 0.28);
    else if (g.phase === 'inbound') intercept(g, 0.1);
  } else if (b.mode === 'lob') {
    fly(b);
    intercept(g, 0.2);
    if (b.mode === 'lob' && b.t >= b.T) {
      const covered = openness(g, b.target) < 1.6 && g.rand() < 0.5;
      if (b.target.state === 'dunk' && !covered) setHolder(g, b.target);
      else loose(g, b.x, b.y, b.z, b.vx * 0.4, b.vy, b.vz * 0.4);
    }
  } else {
    fly(b); bounce(g, b);
    if (b.mode === 'loose' && g.phase === 'play') {
      const got = g.players.filter((p) => (p.state === 'run' || p.state === 'jump' || p.state === 'steal')
        && !(p === b.notFor && b.t < 0.6) && dist(p, b) < 0.8 && b.y < reach(p) + 0.1 && b.t > 0.08)
        .sort((p, q) => dist(p, b) - dist(q, b))[0];
      if (got) {
        if (b.rebound) got.stats.reb++;
        emit(g, b.rebound ? 'rebound' : 'pickup', { p: got });
        setHolder(g, got);
      }
    }
    if (g.phase === 'scored' && g.phaseT > 0.75) {   // the inbounder scoops it up, or it gets rolled to them
      const q = g.inbounder;
      if (q.state === 'run' && dist(q, b) < 1.2) setHolder(g, q);
      else if (g.phaseT > 2.2 && q.state !== 'down') { Object.assign(b, { mode: 'pass', t: 0, target: q, speed: PASS.quick.speed, risk: 1 }); b.tried.clear(); }
    }
  }
}

function intercept(g, base) {
  const b = g.ball;
  if (b.t < 0.07) return;
  for (const q of g.players) {
    if (q.team === b.target.team || b.tried.has(q.id) || q.state === 'down' || q.state === 'stumble') continue;
    if (dist(q, b) > 0.6 || b.y > reach(q)) continue;
    b.tried.add(q.id);
    if (g.rand() < (base + q.def.def * 0.035) * b.risk) {
      q.stats.steals++; if (b.passer) b.passer.stats.tov++;
      addStyle(g, q.team, 8);
      note(g, 'pick', q, b.passer);
      emit(g, 'steal', { p: q, victim: b.passer });
      return setHolder(g, q);
    }
  }
}

function finishShot(g) {
  const b = g.ball, p = b.shooter;
  if (b.made) {
    if (b.pts === 2 && !b.partyShot) addStyle(g, p.team, 10);
    emit(g, 'swish', { p, pts: b.pts });
    return score(g, p, b.pts);
  }
  rimOut(g, p);
}

// The game's notable moments, for the recap: who, against whom, and the score right after.
function note(g, kind, p, other = null, extra = {}) {
  g.log.push({ kind, t: g.time, pid: p?.id ?? -1, oid: other?.id ?? -1, score: [...g.score], ...extra });
}

function rimOut(g, p) {
  const b = g.ball, hx = hoopX(p.team);
  p.streak = 0;
  if (p.fire) { p.fire = false; emit(g, 'fireOut', { p }); }
  const a = g.rand() * Math.PI * 1.3 - Math.PI * 0.65, v = 1.2 + g.rand() * 2.8;
  if (b.glass && b.mode === 'shot') loose(g, b.x, b.y, b.z, Math.sign(hx) * (1 + v * 0.4), 0.5, Math.sin(a) * v * 0.5);      // back the way it came
  else loose(g, b.x, RIM_Y + 0.15, b.z, -Math.sign(hx) * Math.cos(a) * v, 2.4 + g.rand() * 2.4, Math.sin(a) * v);
  b.rebound = true;
  emit(g, 'rim', { p });
}

function score(g, p, pts) {
  const team = p.team, b = g.ball;
  const before = g.score[team] - g.score[1 - team];
  const swing = !!(g.dunkBy === p ? p.partyShot : b.partyShot);
  const stolen = swing ? Math.min(1, g.score[1 - team]) : 0;
  if (swing) {
    pts++;
    g.score[1 - team] -= stolen;
  }
  g.score[team] += pts;
  p.stats.pts += pts;
  const dunk = g.dunkBy === p; g.dunkBy = null;
  p.stats.fgm++;
  const far = dunk ? 0 : Math.round((b.dist ?? hoopDist(p)) * 10) / 10;
  if (!dunk && b.pts === 2) p.stats.deep++;
  p.stats.long = Math.max(p.stats.long, far);
  const helper = g.assist && g.assist.to === p && g.assist.p.team === team && g.time - g.assist.t < 5 ? g.assist.p : null; g.assist = null;
  if (helper) helper.stats.ast++;
  if (g.run.team === team) g.run.pts += pts; else g.run = { team, pts, told: false };
  const won = g.score[team] >= TARGET && g.score[team] - g.score[1 - team] >= 2;
  note(g, won ? 'winner' : dunk ? 'dunk' : b.pts === 2 ? 'deep' : helper ? 'assist' : 'bucket', p, helper, { pts, far, swing, stolen, big: dunk && signature(p) });
  if (!won && before <= 0 && g.score[team] > g.score[1 - team] && g.log.length > 2) note(g, 'lead', p, null, { team });
  if (g.run.pts >= 6 && !g.run.told) { g.run.told = true; note(g, 'run', p, null, { team, pts: g.run.pts }); }
  else if (g.run.told) g.log.findLast((e) => e.kind === 'run' && e.team === team).pts = g.run.pts;
  for (const q of g.players) if (q.team === team && q !== p) q.streak = 0;
  p.streak++;
  if (p.fire && ++p.fireMakes >= 4) { p.fire = false; p.streak = 0; emit(g, 'fireOut', { p }); }
  else if (!p.fire && p.streak === 2) emit(g, 'warm', { p });
  else if (!p.fire && p.streak >= 3) { p.fire = true; p.fireMakes = 0; emit(g, 'fire', { p }); }
  Object.assign(b, { mode: 'dead', partyShot: false, holder: null, t: 0, x: hoopX(team), y: RIM_Y - 0.1, z: 0, vx: 0, vy: -2.5, vz: 0 });
  g.offense = 1 - team;
  g.scorer = p;
  const takers = g.players.filter((q) => q.team === g.offense), up = takers.filter((q) => q.state !== 'down');
  g.inbounder = (up.length ? up : takers).sort((m, n) => dist(m, b) - dist(n, b))[0];
  g.inSpot = { x: Math.sign(hoopX(team)) * (HL + 0.5), z: g.inbounder.z < 0 ? -1.8 : 1.8 };
  g.phase = 'scored'; g.phaseT = 0;
  emit(g, 'score', { p, team, pts, swing, stolen });
  if (won) { g.phase = 'over'; g.winner = team; emit(g, 'over', { team }); startFinale(g, p); }
}

function startFinale(g, p) {
  const losers = g.players.filter((q) => q.team !== p.team), times = hitTimes(g.finale, losers.map((q) => dist(q, g.ball)));
  losers.forEach((q, i) => { q.hitAt = times[i]; });
  emit(g, 'finale', { p, team: p.team, kind: g.finale });
}
