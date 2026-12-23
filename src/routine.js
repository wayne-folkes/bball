// The crew screen performance: what a featured player is doing at any moment, as a pure function of time.
// Dribbles come in beats. Gestures, crossovers and looks are laid over them, so nothing repeats in step.
// showcase.js turns the plan into bones. Distances are metres in the rest pose, +x is the player's left.
import { IDLES, PARTIES } from './poses.js';

const S = Math.sin, TAU = Math.PI * 2;
const mix = (a, b, k) => a + (b - a) * k;
const sat = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = sat(x); return t * t * (3 - 2 * t); };
const hash = (i) => { const v = S(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
// Slow drift that never settles into a loop the eye can catch.
const drift = (t, seed) => 0.6 * S(t * 0.83 + seed) + 0.4 * S(t * 1.37 + seed * 2.3);

export const RIGHT = 0, LEFT = 1;
// How far each position sinks into the stance.
export const DROP = [0.18, 0.145, 0.095];
export const dropOf = (slot, def) => Math.min(DROP[slot], def.swag.drop ?? 1);
const HOLD = 0.42, FLOOR = 0.71;        // share of a beat with the ball in the hand, and when it hits the ground

// Two things each kind of player does besides their own celebration.
const EXTRAS = {
  bop: ['cross', 'beckon'], hips: ['chest', 'cross'], crossed: ['stare', 'point'],
  holster: ['point', 'cross'], chin: ['brow', 'shrug'], behind: ['shrug', 'nod'],
  hustle: ['beckon', 'shrug'], patrol: ['stare', 'nod'], deck: ['nod', 'point'], shy: ['shrug', 'brow'], hum: ['nod', 'shrug'],
  rooted: ['stare', 'nod'], chew: ['beckon', 'point'], mitt: ['chest', 'stare'], stretch: ['brow', 'beckon'],
};
const BEATS = { sig: 5, beckon: 4, chest: 4, stare: 4, point: 4, brow: 4, shrug: 4, nod: 4 };
// Dribble moves: the hand on each beat, and how the ball leaves it. x = across the front, l = between the legs,
// b = behind the back, . = same hand again. They run quicker than the easy dribble around them.
const MOVES = {
  cross: { hands: 'RLRLLR', via: 'xxx.x.' },
  legs: { hands: 'RLRLRR', via: 'llll..' },
  back: { hands: 'RLLRRR', via: 'b.b...' },
  combo: { hands: 'RLRRLLR', via: 'll.b.x.' },
};
// Celebrations led by the right arm. That hand has the ball here, so the left one does them.
const RIGHT_LED = new Set(['gate', 'stop', 'horn', 'dust', 'rent', 'taxi', 'marco', 'whistle', 'salute', 'bouquet', 'pitch', 'signs', 'watch']);
// Free arm at rest: [shoulder swing, open, twist, elbow]. Guards each carry it their own way.
const GUARD = { taxi: [-0.71, 0.56, 0.62, -1.13], gate: [-0.44, 0.88, 0.25, -0.48], wave: [-0.28, 0.63, 0.2, -1.38], dust: [0.1, 0.49, 0.55, -1.1], marco: [-0.85, 0.67, 0.52, -0.6], salute: [0.05, 0.42, 0.3, -0.9], waveoff: [-0.95, 0.75, 0.1, -0.9], stir: [-0.35, 0.78, 0.4, -1.2],
  wares: [-0.9, 0.45, -0.3, -1.2], bouquet: [-0.3, 0.32, 0.85, -1.35], pitch: [0.2, 0.7, 0.85, -1.45] };
const ANY = [-0.5, 0.6, 0.4, -1];      // big men only handle the ball first in a City tour lineup

// How each player holds themselves on the crew screen, so all of them read apart as silhouettes.
// [sink deeper, lean in (+) or back (-), shoulders wound toward the ball (-) or away (+), foot width, foot stagger, hips cocked]
const CARRY = {
  gate: [0.045, 0.08, -0.34, 1.16, 0.07, 0.03], drive: [-0.005, -0.03, 0.06, 0.98, 0.02, 0.05], stop: [0.03, -0.1, -0.12, 1.2, 0, 0],
  wave: [0.03, 0.05, 0.3, 1.08, 0.11, 0.07], guns: [0.02, -0.07, -0.24, 1.1, 0.06, 0.06], horn: [0.04, 0.17, 0.1, 1.16, 0.03, 0],
  dust: [0.01, -0.09, -0.36, 1.02, 0.08, 0.08], up: [-0.045, 0.1, 0.22, 0.86, 0.09, 0.02], rent: [0.02, 0.0, -0.14, 0.9, 0, 0.05],
  taxi: [0.01, 0.07, -0.34, 1.14, 0.08, 0.02], rattle: [0.02, 0.22, 0.28, 1.04, 0.1, 0.04], lock: [0.045, 0.05, -0.16, 1.2, 0.02, 0],
  marco: [0.045, 0.06, 0.32, 1.12, 0.06, 0.06], tuck: [0.035, 0.2, -0.26, 1.1, 0.05, 0.02], whistle: [0.0, -0.05, 0.08, 0.96, 0.05, 0.07],
  salute: [-0.02, -0.06, 0.16, 0.9, 0.04, 0.07], waveoff: [0.03, 0.04, -0.06, 1.18, 0.02, 0], stir: [0.02, -0.12, 0.12, 1.16, 0, 0.04],
  wares: [0.02, 0.12, 0.24, 1.02, 0.09, 0.05], tour: [-0.02, -0.04, -0.15, 0.92, 0.03, 0.03], watch: [0.0, -0.09, 0.2, 1.1, 0.02, 0.02],
  bouquet: [-0.02, 0.02, 0.32, 0.9, 0.1, 0.06], waggle: [0.0, 0.0, -0.3, 0.94, 0.07, 0.02], oak: [0.0, -0.04, 0.0, 1.26, 0, 0],
  pitch: [0.01, -0.08, -0.28, 1.06, 0.07, 0.08], signs: [0.075, 0.14, -0.08, 1.28, 0.03, 0], organ: [0.02, 0.0, -0.1, 0.94, 0.05, 0.05],
};

export function score(slot, def) {
  const mine = EXTRAS[def.swag.idle].filter((x) => x !== 'cross'), [first, second] = [['combo', 'legs'], ['legs', 'back'], ['cross', 'legs']][slot];
  return lay(slot, def, [['idle', 1], [first], ['sig'], ['idle', 3], [mine[0]], ['idle', 2], [second], ['idle', 2], [mine[1] || 'nod'], ['idle', 3]]);
}
// The same dribbling without the showing off, for a player sizing up a defender in a live game.
export const sizeUp = (slot, def) => ({ ...lay(slot, def, [['idle', 2], [['legs', 'cross', 'cross'][slot]], ['idle', 2], [['combo', 'back', 'legs'][slot]]]), live: true });
// One move on the run, from the right hand to the left. Its beat is one second long and starts with the ball in the palm.
const ONE = Object.fromEntries([['legs', 'l'], ['back', 'b']].map(([kind, v]) => [kind, { beat: 1, total: 2, span: 2, live: true, acts: [{ kind, at: 0, t0: 0, n: 2, beat: 1, move: { hands: 'RL', via: v + '.' } }] }]));
export const single = (slot, def, kind, u) => perform(slot, def, 0.24 + 0.755 * sat(u), ONE[kind]);

function lay(slot, def, plan) {
  const beat = 0.8 + slot * 0.05 - def.swag.bounce * 0.12, acts = []; let at = 0, t0 = 0;
  for (const [kind, n] of plan) {
    const move = MOVES[kind], a = { kind, at, t0, n: n ?? move?.hands.length ?? BEATS[kind], beat: beat * (move ? 0.76 + slot * 0.05 : 1), move };
    acts.push(a); at += a.n; t0 += a.n * a.beat;
  }
  return { beat, acts, total: at, span: t0 };
}

const actOn = (sc, n) => { const b = ((n % sc.total) + sc.total) % sc.total, a = sc.acts.findLast((x) => x.at <= b); return [a, b - a.at]; };
// Which hand pushes on beat n, and how the ball leaves it.
const handOn = (sc, n) => { const [a, i] = actOn(sc, n); return a.move?.hands[i] === 'L' ? LEFT : RIGHT; };
const viaOn = (sc, n) => { const [a, i] = actOn(sc, n); return a.move?.via[i] ?? '.'; };

// Pushes either side of a move stay low. The height shifts while the ball is loose, never in the palm.
const LOW = { '.': 0, x: 0.1, l: 0.08, b: 0.02 };
const lowOn = (sc, n) => Math.max(LOW[viaOn(sc, n - 1)], LOW[viaOn(sc, n)]);

// Where the ball is worked on each side: out past the knee, drawn back past the hip, or ahead of the gap between the legs.
const WIDE = 0, REAR = 1, GAP = 2, FRONT = 3;
const spot = (h, at, def) => { const s = h === LEFT ? 1 : -1, x = (h === LEFT ? 0.38 : 0.35) + 0.17 * def.body.w; return at === GAP ? [s * (x - 0.1), 0.56] : at === FRONT ? [s * (x - 0.03), 0.57] : at === REAR ? [s * x, -0.3] : [s * x, h === LEFT ? 0.45 : 0.38]; };
// A ball through the legs goes front right to back left and home the same way. Behind the back it stays behind both hips.
const place = (h, v, def) => spot(h, v === 'b' ? REAR : v === 'l' ? (h === LEFT ? REAR : GAP) : v === 'x' ? FRONT : WIDE, def);
const leaves = (sc, n, def) => place(handOn(sc, n), viaOn(sc, n), def), lands = (sc, n, def) => place(handOn(sc, n), viaOn(sc, n - 1), def);
// The ball on the floor plan at any point in the score: carried while held, then straight to the bounce and up to the next hand.
function track(sc, pos, def) {
  const n = Math.floor(pos), f = pos - n, A = lands(sc, n, def), B = leaves(sc, n, def);
  if (f < HOLD) { const k = smooth(f / HOLD); return [mix(A[0], B[0], k) + Math.sign(A[0]) * 0.1 * Math.abs(B[1] - A[1]) * S(Math.PI * k), mix(A[1], B[1], k)]; }
  const C = lands(sc, n + 1, def), v = viaOn(sc, n), M = v === 'l' ? [0.03, 0] : v === 'b' ? [0, -0.6] : [(B[0] + C[0]) / 2, (B[1] + C[1]) / 2 + (v === 'x' ? 0.1 : 0.05)];
  return f < FLOOR ? [0, 1].map((i) => mix(B[i], M[i], (f - HOLD) / (FLOOR - HOLD))) : [0, 1].map((i) => mix(M[i], C[i], (f - FLOOR) / (1 - FLOOR)));
}

// Feet: a wide base, a long stagger that opens a lane for the ball, or squared up with room behind. Small resets in between.
const STANCE = [[0.34, 0.13, 0.36, -0.36, -0.14, -0.5], [0.27, 0.13, 0.28, -0.29, -0.1, -0.42], [0.245, 0.06, 0.24, -0.27, -0.04, -0.34]];
function footing(sc, n, slot, def, left) {
  const v = [viaOn(sc, n), viaOn(sc, n - 1), viaOn(sc, n + 1)].find((q) => q !== '.') || '.', F = STANCE[slot], wide = 0.7 + 0.3 * def.body.w, s = left ? 1 : -1, C = !sc.live && CARRY[def.swag.party] || [0, 0, 0, 1, 0, 0];
  let [x, z, yaw] = left ? F : F.slice(3); x *= C[3]; z += s * C[4]; const key = Math.floor((n + (left ? 1 : 0)) / 2) % (sc.total / 2) + (left ? 50 : 0), j = [0.07, 0.05, 0.03][slot];
  if (v === 'l') return [s * 0.33 * wide, left ? 0.28 : -0.34, left ? 0.25 : -0.7];
  if (v === 'x') return [x * wide, z - 0.07, yaw];
  if (v === 'b') return [s * 0.33 * wide, left ? 0.12 : 0.05, yaw * 0.8];
  return [x * wide + (hash(key) - 0.5) * j, z + (hash(key + 9) - 0.5) * j * 1.6, yaw + (hash(key + 17) - 0.5) * 0.2];
}

// Ball height at phase f of a beat: rides the palm up and back down, then drops and comes back faster than it left.
export function ballY(f, r, push) {
  if (f < HOLD) return push + 0.3 * (push - r) * S(Math.PI * f / HOLD);
  const u = Math.abs(f - FLOOR) / (FLOOR - HOLD);
  return r + (push - r) * u * (1.35 - 0.35 * u);
}
// The palm follows through after the release, then floats back up to meet the ball.
export function palmY(f, r, push) {
  if (f < HOLD) return ballY(f, r, push);
  const x = (f - HOLD) / (1 - HOLD);
  return push - 0.3 * (push - r) * x * (1 - x) * 1.5;
}

function gesture(kind, u, t, def, dur) {
  switch (kind) {
    case 'sig': {
      const P = PARTIES[def.swag.party](t, u), m = RIGHT_LED.has(def.swag.party), k = m ? -1 : 1, q = m ? 'r' : 'l', get = (j) => P[q + j] || 0;
      // Bend a raised arm, more for tall players, so the hand stays in the picture.
      const bend = sat((-get('sx') - 1.6) / 0.6) * (0.5 + 0.5 * sat((def.h - 1.78) / 0.1));
      return { arm: [mix(get('sx'), -1.75, bend), Math.min(1.2, k * get('sz')) + 0.12 * bend, -k * get('tw'), mix(get('ex'), get('ex') * 0.35 - 1.2, bend)], wrist: [get('wx'), k * get('wy'), k * get('wz')], curl: P[q + 'c'] ?? 0.3, index: P[q + 'i'] ?? P[q + 'c'] ?? 0.3,
        look: [k * (P.hy || 0) * 0.6, (P.hx || 0) * 0.5, k * (P.hz || 0)], turn: k * (P.ty || 0) * 0.6, roll: k * (P.lz || 0) * 0.5, sink: Math.max(-0.05, Math.min(0.05, (P.by || 0) * 0.2)), face: 'hype' };
    }
    case 'beckon': { const c = Math.max(0, S(u * 8.5)); return { arm: [-1.2 - c * 0.12, 0.22, 0.1, -0.7 - c * 0.35], wrist: [-0.35 * c, 1.45, 0], curl: 0.1 + c * 0.75, index: 0.05 + c * 0.7, look: [0, -0.1 - c * 0.05, 0.1], turn: -0.12, lean: -0.08, face: 'grin' }; }
    case 'point': { const j = Math.exp(-(((u - 0.55) / 0.12) ** 2)) + Math.exp(-(((u - 1.05) / 0.12) ** 2)); return { arm: [-1.42 - j * 0.1, 0.12, 0, -0.35 + j * 0.3], wrist: [0, -0.5, 0], curl: 1, index: 0.02, look: [0, 0.02, 0.07], turn: -0.22, lean: 0.06, face: 'grin' }; }
    case 'chest': { const j = Math.abs(S(u * 6.5)); return { reach: { from: 'torso', at: [-0.01 + j * 0.03, 0.27, 0.19 + j * 0.13], fingers: [-1, 0.35, 0.05], palm: [0, 0, -1] }, curl: 0.12, index: 0.1, look: [0, -0.1 + j * 0.05, -0.06], turn: -0.1, lean: -0.06, face: 'grin' }; }
    case 'brow': { const x = 0.5 - 0.5 * Math.cos(Math.max(0, u - 0.4) * 3); return { reach: { from: 'head', at: [0.17 - x * 0.09, 0.295, 0.135], fingers: [-1, 0.02, 0], palm: [0, -0.4, -1], elbow: [0.7, 0.1, 0.7] }, curl: 0.2, index: 0.12, look: [-0.12, 0.12, -0.12], turn: 0, lean: 0, face: 'cool' }; }
    case 'shrug': return { arm: [-0.5, 0.62, -0.35, -1.25], wrist: [-0.3, 1.3, 0], curl: 0.12, index: 0.05, look: [0.05, -0.06, 0.2], turn: -0.08, lean: -0.1, roll: 0.05, face: 'grin' };
    case 'nod': return { look: [0, 0.03 + Math.max(0, S(u * 7)) * 0.17, 0.05], turn: -0.05, lean: 0.02, face: 'grin' };
    case 'stare': return { arm: [-0.3, 0.42, 0.35, -0.75], wrist: [0, 0, 0], curl: 0.55 + 0.45 * smooth(S(u * 2.4) * 2), index: 0.55 + 0.45 * smooth(S(u * 2.4) * 2), look: [0, 0.16, -0.05], turn: -0.1, lean: 0.16, sink: -0.03, face: 'grit' };
    case 'cross': case 'legs': case 'back': case 'combo': { const done = smooth((u - dur + 1.1) / 0.4); return { look: [0, 0.1 * (1 - done), 0], turn: 0, lean: 0.13 * (1 - done), face: done > 0.4 ? 'grin' : 'grit' }; }
    default: return null;
  }
}

// Looks come as quick turns with stillness between them. Mostly the camera, sometimes the ball or the other crew.
const LOOKS = [[0, 0], [0, 0.02], [0.46, 0.02], [0, -0.02], [-0.3, 0.3], [0, 0], [-0.42, 0], [0.05, -0.05], [0.3, 0.12]];
function gaze(t, seed) {
  const every = 1.7, startOf = (k) => k * every + hash(k + seed) * 0.8, spot = (k) => (hash(k * 3.1 + seed) < 0.4 ? LOOKS[0] : LOOKS[Math.floor(hash(k * 7.7 + seed) * LOOKS.length)]);
  let k = Math.floor(t / every); if (startOf(k) > t) k--;
  const a = spot(k - 1), b = spot(k), since = t - startOf(k), far = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
  const h = smooth((since - 0.09) / (0.2 + far * 0.25)), way = b[0] - a[0];
  // Eyes get there first, and the head catches up.
  return { yaw: mix(a[0], b[0], h), pitch: mix(a[1], b[1], h), eyes: Math.abs(way) > 0.2 && since < 0.24 ? Math.sign(way) : 0, blink: far > 0.25 && since > 0.03 && since < 0.13 };
}

export function perform(slot, def, time, sc = score(slot, def)) {
  const swag = def.swag, t = Math.max(0, time), seed = def.num * 1.7, lap = Math.floor(t / sc.span), here = Math.max(0, t - lap * sc.span);
  const act = sc.acts.findLast((x) => x.t0 <= here), u = here - act.t0, dur = act.n * act.beat, n = lap * sc.total + act.at + Math.min(act.n - 1, Math.floor(u / act.beat)), f = Math.min(0.99999, u / act.beat - (n - lap * sc.total - act.at)), pos = n + f;
  const G = gesture(act.kind, u, t + seed, def, dur), rise = sat(u / 0.36), e = G ? (smooth(rise) + 0.1 * S(Math.PI * rise) * rise) * (1 - smooth((u - dur + 0.5) / 0.5)) : 0;

  // Ball side: -1 right, 1 left. It crosses while the ball is loose.
  const now = handOn(sc, n), next = handOn(sc, n + 1), sgn = (h) => (h === LEFT ? 1 : -1);
  const fly = sat((f - HOLD) / (1 - HOLD)), side = mix(sgn(now), sgn(next), fly);
  const on = (h) => (now === h ? (next === h ? 1 : 1 - smooth((f - HOLD - 0.04) / 0.45)) : next === h ? smooth((f - 0.5) / 0.44) : 0);
  // The body gets there a touch before the ball does.
  const f1 = f + 0.22, sway = f1 < 1 ? mix(sgn(now), sgn(next), smooth((f1 - HOLD) / (1 - HOLD))) : mix(sgn(next), sgn(handOn(sc, n + 2)), smooth((f1 - 1 - HOLD) / (1 - HOLD)));

  // Everything gives a little with the push, each part slightly later than the one before.
  const push = (lag) => Math.cos(TAU * (f - 0.36 - lag)), amp = 0.75 + swag.bounce * 0.3;
  const weight = Math.tanh(1.7 * drift(t, seed)), busy = act.move ? e : 0;
  const w = mix(weight, sway * 1.35, busy);

  // Shoulders turn to follow a ball drawn back past the hip, a little ahead of it.
  const [tx, tz] = track(sc, pos + 0.1, def), wrap = Math.max(-1, Math.min(1, tx / 0.4)) * smooth((0.2 - tz) / 0.4);
  // Feet step one after the other, right then left, and stay planted in between. The unloaded heel peels up, and players
  // who bounce tap one to the beat.
  const tap = !sc.live && swag.bounce > 1 && act.kind === 'idle' ? smooth(u / 0.4) * smooth((dur - u) / 0.4) * Math.max(0, S(TAU * f)) * 0.2 : 0;
  const feet = [false, true].map((left) => {
    const a = footing(sc, n - 1, slot, def, left), b = footing(sc, n, slot, def, left), k = sat((f - (left ? 0.14 : 0)) / 0.3), far = Math.hypot(b[0] - a[0], b[1] - a[1]), q = smooth(k), off = left ? -w : w;
    return { x: mix(a[0], b[0], q), z: mix(a[1], b[1], q), yaw: mix(a[2], b[2], q), y: Math.min(0.09, far * 0.6) * S(Math.PI * k) ** 2, heel: Math.max(left ? tap : 0, 0.42 * smooth((off - 0.3) / 0.9), Math.min(0.5, far * 2.5) * S(Math.PI * k) ** 2) };
  });

  const [bx, bz] = track(sc, pos, def);
  const low = mix(lowOn(sc, n), lowOn(sc, n + 1), smooth(fly)), spread = Math.hypot(feet[1].x - feet[0].x, feet[1].z - feet[0].z);
  // The hips sink for a low ball and for a long stride, so neither the arms nor the legs run out.
  const dip = low * 0.8 + 0.22 * Math.max(0, spread - 0.6 * (0.7 + 0.3 * def.body.w));
  const drop = dropOf(slot, def), lean = [0.3, 0.17, 0.09][slot] + swag.lean * 0.4;
  const plan = {
    beat: n, phase: f, act: act.kind,
    hips: { x: (0.066 + 0.02 * busy) * w, y: -drop - dip - 0.013 * amp * (1 + push(0)) + (G?.sink || 0) * e + 0.008 * (1 - Math.abs(w)), z: -0.02 * lean / 0.3 + 0.012 * drift(t * 0.7, seed + 4), roll: (0.07 + 0.05 * busy) * w + (G?.roll || 0) * e, yaw: -0.05 * w + 0.16 * wrap + 0.03 * push(0.05) * -side, pitch: lean * 0.42 },
    chest: { pitch: lean * 0.58 + 0.028 * amp * push(0.07) + (G?.lean || 0) * e + 0.012 * S(t * 1.9 + seed), yaw: -0.13 * sway * (1 - busy * 0.5) + 0.4 * wrap - 0.06 * amp * push(0.08) * side + (G?.turn || 0) * e + 0.05 * drift(t * 0.8, seed + 2), roll: -(0.11 + 0.06 * busy) * w - 0.03 * amp * push(0.05) * side },
    feet, hands: [on(RIGHT), on(LEFT)], ball: { x: bx, z: bz, low }, face: 'cool',
  };

  if (!sc.live) {
    // Load the outside leg, then wind the shoulders against the pelvis.
    // Unwind into the tighter stance for between-the-legs and rear carries.
    const space = act.move && act.kind !== 'cross' ? 1 - sat(busy) : 1;
    const load = w / (1 + 0.35 * busy), drive = [1, 0.9, 0.75][slot] * space;
    const wind = drive * (0.17 * sway + 0.06 * load);
    plan.hips.x += 0.033 * drive * (load + sway) / 2;
    plan.hips.y -= 0.025 * drive * load ** 2;
    plan.hips.yaw += wind * 0.55;
    plan.chest.yaw -= wind;
    plan.chest.roll -= 0.055 * drive * (load + sway) / 2;
    const C = CARRY[swag.party];
    if (C) {
      const own = 1 - busy, turn = C[2] * own * (1 - 0.5 * (G?.arm ? e : 0));
      plan.hips.y -= C[0] * own; plan.hips.pitch += C[1] * 0.35 * own; plan.chest.pitch += C[1] * 0.65 * own;
      plan.chest.yaw += turn; plan.hips.yaw -= turn * 0.4;
      plan.hips.roll += C[5] * own; plan.chest.roll -= C[5] * 1.3 * own; plan.hips.x += C[5] * 0.45 * own;
    }
  }

  // Each palm waits where the ball will reach it, or follows the ball while it dribbles on.
  const gone = leaves(sc, n, def), due = lands(sc, n + 1, def), stay = gone.map((v, i) => mix(v, due[i], fly));
  plan.palm = [RIGHT, LEFT].map((h) => (now === h ? (f < HOLD ? [bx, bz] : next === h ? stay : gone) : next === h ? due : null));

  // Free arm: a counterweight to the dribble that never quite stops moving.
  const g = slot === 0 ? GUARD[swag.party] || ANY : slot === 1 ? [-0.7, 0.48, 0.7, -1.1] : [-0.08, 0.42, 0.2, -0.55];
  const q = push(0.14), d1 = drift(t, seed + 1), d2 = drift(t * 1.2, seed + 6);
  const arm = [g[0] - 0.12 * amp * q + 0.13 * d1, g[1] + 0.06 * q + 0.1 * d2 - 0.08 * w, g[2] + 0.1 * d1, g[3] - 0.16 * amp * push(0.2) + 0.16 * d2];
  const k = G?.arm ? e : 0, W = G?.wrist || [0, 0, 0];
  // Even a held pose rides on the body: shoulder, then elbow, then wrist.
  const ride = [0.05 * amp * push(0.1) + 0.05 * d1, 0.04 * d2, 0, 0.07 * amp * push(0.18), 0.09 * push(0.26)];
  const loose = [-0.12 + 0.2 * push(0.27), -0.2, 0.08 * d1], curl = 0.32 + 0.16 * d2;
  const ek = G?.arm || G?.reach ? e : 0;
  plan.free = { arm: arm.map((v, i) => mix(v, (G?.arm?.[i] ?? v) + ride[i], k)), wrist: loose.map((v, i) => mix(v, W[i] + (i ? 0 : ride[4]), k)), curl: sat(mix(curl, G?.curl ?? curl, ek)), index: sat(mix(curl * 0.6, G?.index ?? curl, ek)), reach: G?.reach, reachK: G?.reach ? sat(e) : 0 };
  // The ball hand, when it's empty.
  plan.spare = [arm[0] * 0.6 - 0.2, arm[1], arm[2], arm[3]];

  // Head and face.
  const L = sc.live ? { yaw: 0, pitch: 0.04, eyes: 0, blink: false } : gaze(t, seed), held = G ? sat(e * 1.4) : 0, look = G?.look || [0, 0, 0];
  const chase = act.move ? side * 0.2 * (1 - smooth((u - dur + 1.2) / 0.5)) - 0.35 * wrap * e : 0;
  plan.head = { yaw: mix(L.yaw, look[0] + chase, held), pitch: mix(L.pitch, look[1], held) + 0.022 * amp * push(0.16), roll: mix(0.05 * w + 0.03 * d1, look[2], held) + swag.lean * 0.4 };
  const every = 2.9, m = Math.floor(t / every), at = (m + 0.15 + 0.7 * hash(m * 1.9 + seed)) * every, since = t - at, twice = hash(m * 5.3 + seed) > 0.75;
  const blink = (since > 0 && since < 0.12) || (twice && since > 0.24 && since < 0.34) || (held < 0.3 && L.blink);
  // Moods arrive with the gesture and hang on a moment longer than the hand does.
  const mood = G && u > 0.12 && u < dur - 0.2 ? G.face : 'cool';
  plan.face = mood === 'hype' || mood === 'grit' ? mood : blink ? mood + '-' : held < 0.3 && L.eyes && mood === 'cool' ? (L.eyes > 0 ? 'cool>' : 'cool<') : mood;
  return plan;
}

// First impressions: they stand tall in their own idle, flipping the ball up and catching it. Then one goes higher, they let it
// fall past them, and by the time it bounces up they are down in their stance with a palm waiting. Heights are metres off the floor.
const PULL = 8.2, DWELL = 0.36, GIVE = 0.13, PALM = 1.34;     // gravity, how long a catch lasts, how far it sinks, and the ball's height in a waiting hand
const tosses = (def) => [0, 1, 2].map((i) => i === 2 ? 0.46 + 0.03 * hash(def.num) : 0.3 + 0.1 * hash(def.num + i * 5));
const ready = new WeakMap();      // worked out once per player
export function entrance(slot, def) {
  const kept = ready.get(def); if (kept?.slot === slot) return kept;
  const up = tosses(def), beat = lay(slot, def, [['idle', 1]]).beat, throws = []; let at = 0.7;
  for (const h of up) { const v = Math.sqrt(2 * PULL * h); throws.push({ at, h, v, air: 2 * v / PULL }); at += 2 * v / PULL + DWELL; }
  const last = throws[2], floor = last.at + last.v / PULL + Math.sqrt(2 * (PALM + last.h - 0.16) / PULL);
  const E = { slot, throws, floor, turn: last.at + 0.12, span: floor + (1 - FLOOR) * beat, beat, end: perform(slot, def, 0) };
  ready.set(def, E); return E;
}
function stand(def, t, E) {
  const { throws, floor, turn, span, beat, end } = E, last = throws[2], W = IDLES[def.swag.idle](t + def.num * 1.7), C = CARRY[def.swag.party] || [0, 0, 0, 1, 0, 0], wide = 0.7 + 0.3 * def.body.w;
  // The ball: resting in the hand, in the air, or on its way down to the floor and back up into the dribble.
  const i = throws.findLastIndex((x) => x.at <= t), now = throws[i], since = now ? t - now.at : 0, x = -(0.13 + 0.17 * def.body.w), z = 0.4;
  let y = PALM, hand = PALM, held = 0, phase = 0.5, fall = null;
  if (now && (since < now.air || now === last)) {
    y = PALM + now.v * since - PULL * since * since / 2; const u = Math.min(1, since / now.air); hand = PALM + 0.12 * (1 - Math.abs(2 * u - 1) ** 5);
    if (now === last && since > now.v / PULL) fall = Math.min(1, (t - now.at - now.v / PULL) / (floor - now.at - now.v / PULL)) ** 2;
  } else {
    // Both ends of a catch move at the speed of the ball, so it never jumps out of the hand or sticks to it.
    const to = throws[i + 1], u = Math.min(1, Math.max(0, 1 - (to.at - t) / DWELL)), v = u < 0.5 ? now?.v : to.v;
    held = v ? 1 - Math.abs(2 * u - 1) ** (v * DWELL / 2 / GIVE) : smooth(u * 2); y = hand = PALM - GIVE * held; phase = 0.4 * u;
  }
  const down = t > floor; if (down) phase = Math.min(0.99999, FLOOR + (t - floor) / beat);
  // Everything below is standing (k = 0) melting into the first moment of the dribble (k = 1).
  const go = sat((t - turn) / (span - turn)), k = smooth(go), air = now && since < now.air ? S(Math.PI * since / now.air) : 0, watch = 0.35 + 0.65 * hash(def.num * 2.3);
  const track = now === last ? sat((y - PALM) / 0.5) * (1 - k) : air * 0.6 * watch, breath = S(t * 1.9 + def.num), cock = 0.035 + C[5] * 0.5, own = (a, b) => mix(a, b, k);
  // It drifts out as it drops, so it lands clear of the leg stepping back under it.
  const out = smooth((t - last.at) / (floor - last.at)), home = down ? smooth((phase - FLOOR) / (1 - FLOOR)) : 0, spill = (a, b, d) => mix(a, b, out) + d * out * (1 - home);
  const feet = [[-0.155, 0.07, -0.3, 0], [0.145, -0.01, 0.24, 0.4]].map(([fx, fz, yaw, late], j) => {
    const to = end.feet[j], a = [fx * wide * (0.5 + 0.5 * C[3]), fz], q = sat((go - late) / 0.55), s = smooth(q), far = Math.hypot(to.x - a[0], to.z - a[1]), hop = S(Math.PI * q) ** 2;
    return { x: mix(a[0], to.x, s), z: mix(a[1], to.z, s), yaw: mix(yaw, to.yaw, s), y: Math.min(0.09, far * 0.6) * hop, heel: to.heel * s + Math.min(0.4, far * 1.6) * hop };
  });
  const lean = W.lx || 0, hips = { x: cock * 0.9, y: -0.024 - 0.035 * held + 0.004 * breath, z: 0, roll: cock, yaw: -0.05, pitch: lean * 0.3 }, chest = { pitch: lean * 0.6 + 0.045 * held + 0.01 * breath, yaw: 0.03 - 0.05 * held, roll: -cock * 1.5 + (W.lz || 0) * 0.6 };
  const blend = (a, b) => Object.fromEntries(Object.keys(b).map((n) => [n, own(a[n] ?? 0, b[n])])), arm = W.lsx < -2 ? [0.55, 0.12, 0.9, -0.75] : [W.lsx ?? -0.1, W.lsz ?? 0.2, -(W.ltw || 0), W.lex ?? -0.35], wrist = [W.lwx || 0, W.lwy || 0, W.lwz || 0];
  const head = { yaw: (W.hy || 0) * (1 - track) * 0.6 - 0.22 * track, pitch: (W.hx || 0) * 0.6 - 0.24 * track, roll: (W.hz || 0) * 0.7 }, wink = Math.abs(t - 0.9 - 0.4 * hash(def.num)) < 0.06 || Math.abs(t - turn - 0.75) < 0.06;
  return {
    beat: -1, phase, act: 'stand', hips: blend(hips, end.hips), chest: blend(chest, end.chest), head: blend(head, end.head), feet, hands: [1, 0], face: wink ? 'cool-' : now === last && go < 0.8 && t > turn ? 'grin' : 'cool',
    ball: { x: spill(x, end.ball.x, -0.03), z: spill(z, end.ball.z, 0.07), low: end.ball.low }, palm: [[own(x, end.palm[0][0]), own(z, end.palm[0][1])], null], spare: end.spare,
    // While there is a toss the ball's height comes from here: y in the air or the hand, or how far it has fallen from top to floor.
    toss: { y: down ? null : y, top: PALM + last.h, fall: down ? null : fall, hand, over: smooth(go / 0.75) },
    free: { arm: arm.map((v, j) => own(v, end.free.arm[j])), wrist: wrist.map((v, j) => own(v, end.free.wrist[j])), curl: own(W.lc ?? 0.4, end.free.curl), index: own(W.li || (W.lc ?? 0.4), end.free.index), reach: undefined, reachK: 0 },
  };
}
// Everything a featured player does, from the moment they come up.
export function feature(slot, def, time) { const E = entrance(slot, def), t = Math.max(0, time); return t < E.span ? stand(def, t, E) : perform(slot, def, t - E.span); }

// Every face a routine can ask for beyond the in-game set.
export const EXTRA_FACES = ['cool-', 'cool<', 'cool>', 'grin', 'grin-'];
