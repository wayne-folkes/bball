// Everyone's own dunk. The rules (when one starts, what it costs, how it gets blocked) are SIGNATURE in sim.js; this is only how
// each one looks. Joints follow the conventions in poses.js.
//
// keys:  the move, as [how far through it, pose]. It runs from the moment the player goes for it until the hand sets off for the
//        rim, and reachRim() in players.js takes over from there, so the last key only has to be roughly above the head.
// two:   both hands on the ball at the rim. turn, roll: whole turns about the body's own axis, and head over heels (+ is forward).
// hang:  the legs while they swing on the rim, s seconds in. left: the ball starts in the left hand until this far through.
import { arms } from './poses.js';

const S = Math.sin, PI = Math.PI;
const legs = (l, r) => ({ lhx: l[0], lkx: l[1], lhz: l[2] ?? 0.08, rhx: r[0], rkx: r[1], rhz: -(r[2] ?? 0.08) });
const UP = [-2.95, 0.1, 0, -1.15];      // cocked over the head, about to come down
// Runs through the air: the legs keep cycling whatever the arms are doing.
const pedal = (m, n = 2.4) => { const a = m * PI * n; return legs([-0.75 + S(a) * 0.95, 1.1 - S(a + 0.9) * 0.7], [-0.75 - S(a) * 0.95, 1.1 + S(a + 0.9) * 0.7]); };

export const SLAMS = {
  // Easy Pass: never breaks stride, straight through the toll lane with one arm up like a raised gate.
  lane: { name: 'Fast Lane', keys: [[0, { ...arms([-1.3, 0.1, 0, -0.5], [0.6, 0.3, 0, -0.5]), lx: 0.2 }], [0.55, { ...arms([-1.6, 0.05, 0, 0], [-0.5, 0.5, 0, -0.5]), lx: 0.24, ty: -0.5 }], [1, { ...arms([-0.9, 0.5, 0, -0.4], UP), ty: 0.3 }]], also: (m) => pedal(m), hang: (s) => pedal(s * 2.2, 2) },
  // Carpool: a dad dunk. Everything goes wide, both hands on the wheel.
  family: { name: 'The Family Size', two: true, keys: [[0, { ...arms([-1.3, 0.12, 0.3, -1.1]), ...legs([-1.1, 1.8, 0.75], [-1.1, 1.8, 0.75]), lx: 0.2 }], [0.5, { ...arms([-2.2, 0.25, 0.1, -1.2]), ...legs([-1.45, 1.5, 0.95], [-1.45, 1.5, 0.95]), lx: -0.1 }], [1, { ...arms([-3.1, 0.2, 0, -1.6]), ...legs([-0.9, 1.9, 0.8], [-0.9, 1.9, 0.8]), lx: -0.25 }]], hang: (s) => legs([-0.9 + S(s * 16) * 0.3, 1.2, 0.7], [-0.9 - S(s * 16) * 0.3, 1.2, 0.7]) },
  // Toll Booth: stiff as a barrier. The arm lies flat across the lane, then lifts.
  gate: { name: 'The Lift Gate', keys: [[0, { ...arms([-0.62, 0.05, 1.12, -1.72], [-0.25, 1.45, 0, 0]), ...legs([0.05, 0.12], [0.05, 0.12]), lx: -0.04 }], [0.45, { ...arms([-0.62, 0.05, 1.12, -1.72], [-0.2, 1.62, 0, 0]), ...legs([0.08, 0.1], [0.08, 0.1]), lx: -0.06 }], [1, { ...arms([-0.62, 0.05, 1.12, -1.72], [-2.9, 0.75, 0, -0.1]), ...legs([0.05, 0.2], [0.05, 0.2]), lx: -0.04 }]], hang: () => legs([0.05, 0.1], [0.05, 0.1]) },
  // Riptide: a full turn with the ball swept wide and low, then sucked up over the top.
  whirl: { name: 'The Whirlpool', turn: 1, keys: [[0, { ...arms([-0.4, 1.25, 0, -0.2], [-0.5, 1.1, 0, -0.15]), ...legs([0.2, 1.3, 0.2], [-0.5, 1.6, 0.2]), lz: 0.22 }], [0.6, { ...arms([-0.9, 1.45, 0, -0.1], [-1.1, 1.45, 0, -0.1]), ...legs([0.45, 1.5, 0.3], [-0.2, 1.7, 0.2]), lz: 0.3 }], [1, { ...arms([-0.7, 1.2, 0, -0.3], UP), ...legs([0.3, 1.2], [-0.5, 1.3]) }]], hang: (s) => legs([0.35 + S(s * 9) * 0.3, 0.9, 0.1], [0.2 + S(s * 9 + 0.6) * 0.3, 1.1, 0.1]) },
  // Dock Holiday: ball at the hip like a revolver, the other hand already aiming.
  draw: { name: 'The Quick Draw', keys: [[0, { ...arms([-1.5, 0.05, 0, -0.1], [0.45, 0.35, 0.1, -1.25]), ...legs([-1.25, 1.35], [0.2, 0.9]), lx: -0.22, lc: 1, li: 0, hz: 0.12 }], [0.6, { ...arms([-1.72, 0.05, 0, 0], [0.55, 0.4, 0.1, -1.4]), ...legs([-1.5, 1.0], [0.45, 0.8]), lx: -0.3, lc: 1, li: 0, hz: 0.14, ty: -0.35 }], [1, { ...arms([-0.6, 0.6, 0, -0.6], UP), ...legs([-0.9, 1.2], [0.2, 1]), lc: 0.6 }]], hang: (s) => legs([-1.1, 1.5 + S(s * 10) * 0.2], [0.1, 0.4 + S(s * 10) * 0.2]) },
  // Tugboat: a double pump that yanks the whistle cord on the way up, knees like pistons.
  steam: { name: 'Full Steam', two: true, keys: [[0, { ...arms([-2.4, 0.15, 0, -0.8]), ...legs([-1.5, 1.9], [-0.1, 0.7]), lx: -0.1 }], [0.45, { ...arms([-0.75, 0.2, 0.55, -1.5]), ...legs([-0.2, 0.8], [-1.6, 2]), lx: 0.4, hx: 0.05 }], [1, { ...arms([-3.05, 0.18, 0, -1.4]), ...legs([-1.5, 2], [-1.5, 2]), lx: -0.2 }]], hang: (s) => legs([-0.9 + S(s * 15) * 0.55, 1.5, 0.15], [-0.9 - S(s * 15) * 0.55, 1.5, 0.15]) },
  // Penthouse: cradles it in the crook of the arm, ankles crossed, not in any hurry.
  view: { name: 'The Top Floor', keys: [[0, { ...arms([0.35, 0.7, 1, -1.55], [-0.45, 0.35, 0.5, -1.75]), ...legs([-0.35, 0.75, -0.05], [-0.1, 0.55, -0.05]), lx: -0.25, hx: -0.45 }], [0.55, { ...arms([0.35, 0.75, 1, -1.55], [-0.1, 1.15, 0, -0.9]), ...legs([-0.3, 0.9, -0.09], [0, 0.6, -0.09]), lx: -0.34, hx: -0.5, ty: -0.5 }], [1, { ...arms([0.35, 0.75, 1, -1.55], [-2.7, 0.45, 0, -0.7]), ...legs([-0.3, 0.8, -0.08], [0, 0.6, -0.08]), lx: -0.2 }]], hang: (s) => legs([-0.35 + S(s * 6) * 0.16, 0.6, -0.09], [-0.1 + S(s * 6) * 0.16, 0.45, -0.09]) },
  // Elevator: between the legs. Only goes up.
  shaft: { name: 'Going Up', left: 0.44, keys: [[0, { ...arms([-0.75, 0.12, 0.1, -0.5], [-0.3, 0.7, 0, -0.5]), ...legs([-0.5, 1.0], [-1.6, 1.7, 0.25]), lx: 0.42 }], [0.4, { ...arms([-0.72, -0.14, 0.2, -0.12], [-0.62, 0.02, 0.2, -0.2]), ...legs([0.15, 0.7], [-2.15, 1.75, 0.3]), lx: 0.72, hx: 0.25 }], [0.66, { ...arms([-0.5, 0.8, 0, -0.3], [-0.95, 0.7, 0, -0.4]), ...legs([0.1, 0.8], [-1.7, 1.9, 0.25]), lx: 0.2 }], [1, { ...arms([-0.6, 1, 0, -0.3], UP), ...legs([-0.2, 1], [-1.2, 1.7]), lx: -0.1 }]], hang: (s) => legs([-1.7, 2.1], [-1.7, 2.1 - S(s * 5) * 0.3]) },
  // Landlord: three knocks on the door with his free hand. Nobody answers, so he boots it in.
  evict: { name: 'Final Notice', keys: [[0, { ...arms([-1.5, 0.05, 0.2, -1.6], [0.4, 0.45, 0, -0.9]), ...legs([-0.3, 0.6], [0.1, 0.5]), lx: 0.1, lc: 1, li: 1 }], [0.6, { ...arms([-1.5, 0.05, 0.2, -1.6], [0.35, 0.6, 0, -1.0]), ...legs([0.15, 0.4], [-1.5, 1.9]), lx: 0.05, lc: 1, li: 1, ty: -0.25 }], [0.8, { ...arms([-0.7, 0.5, 0.1, -0.8], [-1.6, 0.6, 0, -1.2]), ...legs([0.3, 0.5], [-1.75, 0.1]), lx: -0.25, lc: 0.8, li: 0.8 }], [1, { ...arms([-0.4, 0.7, 0, -0.5], UP), ...legs([0.2, 0.6], [-1.2, 0.5]), lx: -0.1 }]], also: (m) => (m < 0.6 ? { lex: -1.6 + 0.6 * Math.abs(S(m / 0.6 * PI * 3)) } : BLANK), hang: (s) => legs([0.05, 0.3], [-0.9 - Math.max(0, S(s * 13)) * 0.7, 0.9 - Math.max(0, S(s * 13)) * 0.8]) },
  // Sixth Ave: hailing a cab from the kerb, one knee up, the whole way there.
  hail: { name: 'Flag It Down', keys: [[0, { ...arms([-1.5, -0.05, 0.95, -2.2], [-2.7, 0.3, 0, -0.1]), ...legs([-1.75, 1.9], [0.35, 0.35]), lx: -0.05 }], [0.5, { ...arms([-1.5, -0.05, 0.95, -2.2], [-2.9, 0.55, 0, 0]), ...legs([-1.9, 2], [0.5, 0.3]), lx: -0.14, lz: 0.14 }], [1, { ...arms([-0.5, 1.1, 0, -0.4], [-3.1, 0.15, 0, -0.7]), ...legs([-1.5, 1.8], [0.2, 0.6]), lx: 0 }]], hang: (s) => legs([-1.7, 1.9], [0.15 + S(s * 12) * 0.35, 0.35]) },
  // Chain Link: goes up the air hand over hand like a cage wall, then shakes the rim.
  climb: { name: 'The Fence Climb', two: true, keys: [[0, { ...arms([-2.8, 0.25, 0, -0.35], [-1.35, 0.3, 0, -1.4]), ...legs([-0.2, 0.7, 0.2], [-1.7, 1.9, 0.35]), lx: 0.05 }], [0.45, { ...arms([-1.5, 0.3, 0, -1.6], [-2.85, 0.25, 0, -0.35]), ...legs([-1.8, 1.9, 0.35], [-0.1, 0.6, 0.2]), lx: 0.05 }], [1, { ...arms([-3, 0.3, 0, -1]), ...legs([-0.9, 1.7, 0.3], [-1.5, 1.9, 0.3]), lx: -0.1 }]], hang: (s) => ({ ...legs([-1.5, 1.9, 0.35], [-1.5, 1.9, 0.35]), lx: S(s * 34) * 0.12, lz: S(s * 27) * 0.05 }) },
  // Padlock: winds the whole trunk round like a key, then snaps it back.
  bolt: { name: 'The Deadbolt', two: true, keys: [[0, { ...arms([-1.35, -0.05, 0.4, -1.1]), ...legs([-0.7, 1.4], [-0.7, 1.4]), ty: -0.4, lx: 0.1 }], [0.6, { ...arms([-1.5, -0.1, 0.2, -0.9]), ...legs([-0.9, 1.7], [-0.9, 1.7]), ty: -1.35, hy: 0.5, lx: 0 }], [0.82, { ...arms([-2.5, 0.05, 0, -1.3]), ...legs([-0.9, 1.7], [-0.9, 1.7]), ty: 0.25 }], [1, { ...arms([-3.1, 0.1, 0, -1.5]), ...legs([-0.8, 1.6], [-0.8, 1.6]), lx: -0.2 }]], hang: () => legs([-0.95, 1.75, 0.02], [-0.95, 1.75, 0.02]) },
  // Marco: hand over the eyes. Finding the rim is the rim's problem.
  blind: { name: 'Eyes Shut', face: 'cool-', keys: [[0, { ...arms([-1.62, -0.05, 0.92, -2.05], [-1, 0.9, 0, -0.3]), ...legs([0.35, 0.6, 0.35], [-0.95, 0.7, 0.35]), lz: -0.1, hy: 0.15 }], [0.5, { ...arms([-1.62, -0.05, 0.92, -2.05], [-1.9, 1.1, 0, -0.15]), ...legs([-0.8, 0.7, 0.45], [0.4, 0.8, 0.4]), lz: 0.16, hy: -0.2 }], [1, { ...arms([-1.62, -0.05, 0.92, -2.05], UP), ...legs([0.1, 0.9, 0.4], [-0.6, 0.9, 0.4]) }]], hang: (s) => ({ ...legs([-0.2 + S(s * 19) * 0.6, 0.6, 0.3], [-0.2 - S(s * 19) * 0.6, 0.6, 0.3]), hx: 0.1 }) },
  // Cannonball: hugs his knees, goes right over, and opens up at the top.
  splash: { name: 'The Cannonball', two: true, roll: 1, keys: [[0, { ...arms([-0.9, 0.2, 0.5, -1.3]), ...legs([-2, 2.2], [-2, 2.2]), lx: 0.4, hx: 0.3 }], [0.72, { ...arms([-0.95, 0.2, 0.5, -1.35]), ...legs([-2.2, 2.3], [-2.2, 2.3]), lx: 0.5, hx: 0.35 }], [1, { ...arms([-3, 0.25, 0, -0.9]), ...legs([-1.5, 1.8, 0.2], [-1.5, 1.8, 0.2]), lx: -0.1 }]], hang: (s) => legs([-2 + s, 2.1, 0.15], [-2 + s, 2.1, 0.15]) },
  // Lifeguard: dives in flat out, ball held clear of the water, legs fluttering.
  rescue: { name: 'The Rescue', keys: [[0, { ...arms([-2.6, 0.15, 0, -0.1], [-1.9, 0.35, 0, -0.3]), lx: 0.8, hx: -0.6 }], [0.5, { ...arms([-3, 0.1, 0, 0], [-2.75, 0.3, 0, -0.1]), lx: 1.35, hx: -0.95 }], [1, { ...arms([-1.2, 0.9, 0, -0.3], UP), lx: 0.25, hx: -0.4 }]], also: (m) => { const a = S(m * 26) * 0.32, r = 0.45 * S(Math.min(1, m) * PI); return legs([r + a, 0.25, 0.04], [r - a, 0.25, 0.04]); }, hang: (s) => legs([S(s * 22) * 0.35, 0.25, 0.04], [-S(s * 22) * 0.35, 0.25, 0.04]) },
  // Crackerjack: a sailor's hornpipe. One hand on the hip, heels kicking out left and right.
  hornpipe: { name: 'The Hornpipe', keys: [[0, { ...arms([0.32, 0.72, 1, -1.55], [-1.2, 0.5, 0, -1.2]), lx: -0.05 }], [0.6, { ...arms([0.32, 0.75, 1, -1.55], [-1.6, 0.9, 0, -0.9]), lx: -0.12, hx: -0.2 }], [1, { ...arms([0.32, 0.72, 1, -1.55], UP), lx: 0 }]], also: (m) => { const a = S(m * PI * 3.2); return legs([-0.9, 1.5 - a * 0.6, 0.35 + a * 0.45], [-0.9, 1.5 + a * 0.6, 0.35 - a * 0.45]); }, hang: (s) => { const a = S(s * 11); return legs([-0.7, 1.3 - a * 0.5, 0.3 + a * 0.4], [-0.7, 1.3 + a * 0.5, 0.3 - a * 0.4]); } },
  // Wave Off: the catapult officer's launch signal. Down on one knee, arm straight down the deck, gone.
  launch: { name: 'Cat Shot', keys: [[0, { ...arms([-1.0, 0.1, 0, -0.2], [0.35, 0.45, 0, -0.5]), ...legs([-1.7, 1.9], [0.3, 1.5]), lx: 0.75, hx: -0.5 }], [0.42, { ...arms([-2.15, 0.05, 0, 0], [0.4, 0.65, 0, -0.3]), ...legs([-0.35, 0.3], [0.65, 0.25]), lx: 0.85, hx: -0.6 }], [1, { ...arms([-1.4, 0.4, 0, -0.2], UP), ...legs([-0.5, 0.7], [0.5, 0.4]), lx: 0.2 }]], hang: (s) => legs([0.45 + S(s * 8) * 0.2, 0.3], [0.45 - S(s * 8) * 0.2, 0.3]) },
  // Mess Hall: the ball rides up on a flat palm like a tray of dinners, the other hand folded behind him.
  tray: { name: 'Order Up', keys: [[0, { ...arms([0.7, 0.1, 0.9, -1.1], [-1.1, 0.55, 0, -1.75]), ...legs([-0.2, 0.4, 0.14], [-0.5, 0.9, 0.14]), lx: -0.14 }], [0.6, { ...arms([0.75, 0.1, 0.9, -1.2], [-1.75, 0.7, 0, -1.5]), ...legs([0.1, 0.35, 0.14], [-1.05, 1.25, 0.14]), lx: -0.2, hx: -0.2, ty: 0.25 }], [1, { ...arms([0.6, 0.2, 0.7, -0.9], [-2.85, 0.35, 0, -0.95]), ...legs([0, 0.5, 0.14], [-0.8, 1.1, 0.14]), lx: -0.1 }]], hang: (s) => legs([-0.35 + S(s * 7) * 0.3, 0.6, 0.35], [-0.35 + S(s * 7) * 0.3, 0.6, 0.35]) },
};

const ease = (x) => x * x * (3 - 2 * x), BLANK = {};
// The pose this far (0 to 1) through a move.
export function slamPose(def, m) {
  const slam = SLAMS[def.swag.slam], K = slam.keys;
  let i = K.findLastIndex(([at]) => at <= m); i = Math.min(Math.max(i, 0), K.length - 2);
  const [a, A] = K[i], [b, B] = K[i + 1], f = ease(Math.max(0, Math.min(1, (m - a) / (b - a)))), T = {};
  for (const j of new Set([...Object.keys(A), ...Object.keys(B)])) { const p = A[j] ?? 0, q = B[j] ?? 0; T[j] = p + (q - p) * f; }
  const t = ease(m);
  return Object.assign(T, slam.also?.(m) ?? BLANK, { spin: (slam.turn || 0) * PI * 2 * t, flip: (slam.roll || 0) * PI * 2 * t });
}
