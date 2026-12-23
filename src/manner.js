// How each player carries themselves. The recordings are the same for everybody, so this bends them: a long bounding stride or
// a flat-footed shuffle, a chest thrown out or a head-down charge, and a way of guarding and of finishing a shot that is
// theirs alone. The numbers are added to the recording; nothing here moves anybody or changes the rules.
import * as THREE from 'three';

// Arms as [forward and up (minus), out to the side, twist, elbow bend (minus)], left then right.
const HANDS = {
  low: [[-0.55, 0.45, 0, -0.5]],                                        // down by the knees, after the ball
  wall: [[-3.05, 0.36, 0, -0.2]],                                       // straight up, both of them
  wing: [[-0.75, 1.3, 0, -0.35]],                                       // spread as wide as they go
  bar: [[-1.15, 0.28, 0.75, -1.3], [-0.55, 0.75, 0.1, -0.7]],           // a forearm across the chest, the other out for balance
  point: [[-2.75, 0.2, 0, -0.35], [-0.6, 0.8, 0, -0.3]],                // one hand in the shooter's eyes, one in the lane
  behind: [[0.75, 0.12, -0.9, -1.25], [-1.35, 0.45, 0, -0.75]],         // one hand tucked behind the back, because it's only you
  chest: [[-0.85, 0.42, 0.35, -1.75]],                                  // up by the chin, ready to clap
  hug: [[-1.35, 0.75, 0.2, -0.75]],                                     // round, as if to pick you up
  salute: [[0.1, 0.35, 0, -0.5], [-1.5, 0.75, 0.6, -1.9]],             // the shooting hand at the brow, shading the eyes
  signal: [[-1.5, 1.45, 0, -1.35]],                                     // both forearms up like paddles
  offer: [[-1.25, 0.4, -0.5, -0.75], [-0.55, 0.75, -0.5, -0.95]],       // palms up, one high and one low: what'll it take
  rope: [[-1.5, 0.85, 0, 0]],                                           // both arms out straight like a barrier
  helm: [[-1.35, 0.6, 0.35, -0.85], [-0.7, 0.55, 0.55, -1.15]],         // hands at ten and four on a ship's wheel
  screen: [[-0.4, 0.95, 0, -0.25], [-1.95, 0.5, 0, -1.3]],              // peeping out from behind a raised hand
  still: [[-0.35, 0.95, -0.3, -0.1]],                                   // open palms held low, nothing sudden
  branch: [[-2.45, 0.85, 0, -0.35]],                                    // a tree
  holler: [[-1.45, 0.1, 0.85, -2.1], [-1.2, 1, 0, -0.3]],               // one hand cupped to the mouth
  mitt: [[-1.4, 0.05, 0.2, -0.7], [0.55, 0.3, 0.8, -1.35]],             // the glove out as a target, the bare hand kept safe behind
  baton: [[-1.75, 0.6, 0, -0.75], [-1.05, 1.05, 0, -0.45]],             // conducting
  // Finishes: what the arms do once the ball has gone.
  pure: [[0.05, 0.42, 0, -0.45], [-2.95, 0.02, 0, -0.04]],
  both: [[-2.45, 0.34, 0, -0.2]],
  push: [[-1.75, 0.22, 0, -0.08]],
  fly: [[-1.45, 1.05, 0, -0.25], [-2.75, 0.12, 0, -0.1]],
  snap: [[-0.25, 0.6, 0, -1.2], [-2.15, 0.2, 0, -1.05]],
  hook: [[-1.35, 0.2, 0.7, -1.25], [-3.05, -0.12, 0, -0.1]],
  serve: [[0.3, 0.3, 0.6, -1.2], [-2.7, 0.35, 0, -0.75]],
  shrug: [[-0.75, 0.75, 0, -1.5], [-2.6, 0.3, 0, -0.35]],
  torch: [[-0.6, 0.1, 0.95, -1.75], [-3.05, 0.08, 0, 0]],               // the statue: a torch in one hand, a tablet in the other
  present: [[-0.3, 0.3, 0.9, -1.4], [-2.2, 0.75, 0, -0.1]],
  bye: [[0.45, 0.4, 0.8, -1.1], [-2.75, 0.5, 0, -0.5]],
  scatter: [[-2, 0.75, 0, -0.3], [-2.65, 0.45, 0, -0.1]],
  hush: [[-0.45, 0.85, 0, -0.2], [-2.45, 0.1, 0, -0.75]],
  heave: [[-1.2, 0.5, 0, -0.5], [-2.35, 0.25, 0, -0.3]],
  sling: [[-1.5, 0.5, 0, -0.1], [-2.5, -0.35, 0, -0.25]],
  peg: [[-0.95, 0.15, 0.5, -1.5], [-1.95, 0, 0, -0.1]],
  finale: [[-2.1, 1.05, 0, -0.35], [-2.8, 0.55, 0, -0.55]],
};

// run: stride (1 = as recorded), lean (+ forward), pump (extra arm swing), out (arms carried wide), elbow (+ more bent), roll
//   (shoulders swaying from foot to foot), chin (+ down).
// guard: low (1 = the recorded crouch, less stands taller), hands, lean, splay (knees out).
// shot: arms, back (leaning away), lhx rhx lkx rkx (legs, as in a pose), twist; hold keeps the hand up until the ball gets there.
export const MANNERS = {
  'Easy Pass': { run: { stride: 1.12, lean: 0.12, pump: 0.3, elbow: 0.45 }, guard: { low: 1.08, hands: 'low', lean: 0.05 }, shot: { arms: 'snap', back: 0.02, lkx: 0.8, rkx: 0.8 } },
  Carpool: { run: { stride: 0.8, lean: -0.13, pump: -0.15, out: 0.2, roll: 0.12, chin: 0.06 }, guard: { low: 0.42, hands: 'chest', lean: -0.05 }, shot: { arms: 'push', back: -0.2, hold: true } },
  'Toll Booth': { run: { stride: 0.88, lean: 0.14, pump: -0.1, out: 0.34, roll: 0.16 }, guard: { low: 0.4, hands: 'wall', splay: 0.08 }, shot: { arms: 'pure', back: 0, lhx: -0.12 } },
  Riptide: { run: { stride: 1.14, lean: 0.18, pump: 0.32, out: 0.12 }, guard: { low: 0.95, hands: 'wing', lean: 0.04 }, shot: { arms: 'fly', back: 0.12, rhx: -0.75, rkx: 0.25, lkx: 0.35 } },
  'Dock Holiday': { run: { stride: 0.94, lean: -0.17, pump: -0.2, out: 0.1, chin: -0.08 }, guard: { low: 0.55, hands: 'point', lean: -0.08 }, shot: { arms: 'pure', back: 0.3, lhx: -0.45, lkx: 0.5, hold: true } },
  Tugboat: { run: { stride: 0.82, lean: 0.27, pump: 0.12, out: 0.42, elbow: 0.5, roll: 0.2, chin: -0.1 }, guard: { low: 0.7, hands: 'hug', splay: 0.14 }, shot: { arms: 'both', back: -0.1, lhz: 0.18 } },
  Penthouse: { run: { stride: 1, lean: -0.21, pump: -0.1, elbow: 0.5, out: 0.06, chin: -0.12 }, guard: { low: 0.45, hands: 'behind', lean: -0.12 }, shot: { arms: 'pure', back: 0.24, twist: 0.35, lhx: -0.25, lkx: 0.9, hold: true } },
  Elevator: { run: { stride: 1.25, lean: 0.03, pump: 0.55, elbow: 0.2 }, guard: { low: 0.8, hands: 'wall', lean: 0.05 }, shot: { arms: 'pure', back: -0.04, lhx: -0.5, rhx: -0.5, lkx: 1.5, rkx: 1.5 } },
  Landlord: { run: { stride: 0.88, lean: -0.1, pump: -0.35, out: 0.16, roll: 0.1, chin: 0.12 }, guard: { low: 0.32, hands: 'hug', lean: -0.06 }, shot: { arms: 'hook', back: 0.04, twist: 0.5, rhx: -0.5, rkx: 0.7 } },
  'Sixth Ave': { run: { stride: 1.18, lean: 0.31, pump: 0.45, elbow: 0.3, chin: -0.16 }, guard: { low: 1.12, hands: 'low', lean: 0.17, splay: 0.14 }, shot: { arms: 'snap', back: 0.16, twist: -0.4, lhx: 0.45, rhx: -0.5, lkx: 0.6 } },
  'Chain Link': { run: { stride: 1.06, lean: 0.02, pump: -0.05, out: -0.04, chin: 0.2 }, guard: { low: 0.72, hands: 'point' }, shot: { arms: 'pure', back: 0.05, lhx: -0.5, rhx: 0.35, rkx: 0.4, hold: true } },
  Padlock: { run: { stride: 0.88, lean: 0.2, pump: 0.1, out: 0.38, elbow: 0.25, chin: -0.08 }, guard: { low: 0.88, hands: 'bar', lean: 0.06, splay: 0.12 }, shot: { arms: 'hook', back: -0.03, lhx: -0.2 } },
  Marco: { run: { stride: 1.1, lean: -0.05, pump: 0.4, out: 0.36, elbow: -0.25, roll: 0.1 }, guard: { low: 0.65, hands: 'chest', lean: 0.12 }, shot: { arms: 'fly', back: 0.1, lhz: 0.42, rhz: -0.42, lkx: 0.5, rkx: 0.5 } },
  Cannonball: { run: { stride: 0.92, lean: 0.1, pump: 0.4, out: 0.3, elbow: 0.35, roll: 0.2 }, guard: { low: 1.02, hands: 'wing', splay: 0.16 }, shot: { arms: 'both', back: 0, lhx: -1.1, rhx: -1.1, lkx: 1.7, rkx: 1.7 } },
  Lifeguard: { run: { stride: 1.12, lean: -0.1, pump: 0.5, elbow: 0.55 }, guard: { low: 0.55, hands: 'wing', lean: -0.04 }, shot: { arms: 'shrug', back: 0.08, lhx: -0.6, lkx: 0.9, hold: true } },
  Crackerjack: { run: { stride: 1.02, lean: -0.02, pump: 0.6, out: 0.18, elbow: 0.35, roll: 0.14 }, guard: { low: 0.78, hands: 'salute', lean: 0.02 }, shot: { arms: 'snap', back: -0.05, lhz: 0.5, rhz: -0.1, lkx: 0.9, rkx: 0.2 } },
  'Wave Off': { run: { stride: 1.06, lean: 0.07, pump: 0.2, out: 0.02, elbow: 0.6, chin: -0.06 }, guard: { low: 0.7, hands: 'signal', splay: 0.06 }, shot: { arms: 'signal', back: 0.02, rhx: -0.55, rkx: 1.1 } },
  'Mess Hall': { run: { stride: 0.84, lean: -0.2, pump: 0.05, out: 0.5, elbow: 0.15, roll: 0.24 }, guard: { low: 0.38, hands: 'wing', lean: -0.1, splay: 0.1 }, shot: { arms: 'serve', back: 0.1, lhx: -0.7, lkx: 1.2, hold: true } },
  Knockoff: { run: { stride: 1.08, lean: 0.1, pump: 0.15, out: 0.24, elbow: 0.7, roll: 0.08, chin: -0.12 }, guard: { low: 0.92, hands: 'offer', lean: 0.07 }, shot: { arms: 'torch', back: -0.02, rhx: 0.3, rkx: 0.9, hold: true } },
  'Off Limits': { run: { stride: 1, lean: -0.08, pump: 0.35, elbow: 0.3, chin: -0.04 }, guard: { low: 0.62, hands: 'rope', splay: 0.04 }, shot: { arms: 'present', back: 0.03, twist: 0.3, lhx: -0.35, lkx: 0.35 } },
  'Last Boat': { run: { stride: 0.86, lean: -0.06, pump: -0.25, out: 0.3, elbow: 0.25, roll: 0.28, chin: -0.06 }, guard: { low: 0.5, hands: 'helm', splay: 0.1, lean: -0.04 }, shot: { arms: 'bye', back: 0.14, lhx: -0.15, lkx: 0.25, hold: true } },
  Wallflower: { run: { stride: 1.04, lean: 0.15, pump: -0.2, out: -0.02, elbow: 0.75, chin: 0.14 }, guard: { low: 0.88, hands: 'screen', lean: -0.02 }, shot: { arms: 'scatter', back: 0.06, lhx: -0.2, lkx: 1.6, rhx: 0.15, rkx: 0.3, twist: 0.25 } },
  'Hive Mind': { run: { stride: 1.16, lean: -0.04, pump: -0.3, out: 0.12, elbow: 0.1, chin: 0.04 }, guard: { low: 0.6, hands: 'still', lean: 0.03 }, shot: { arms: 'hush', back: 0, lhx: 0.2, rhx: 0.2, lkx: 0.5, rkx: 0.5, hold: true } },
  'Old Growth': { run: { stride: 0.76, lean: 0.06, pump: -0.2, out: 0.46, elbow: 0.05, roll: 0.3, chin: 0.08 }, guard: { low: 0.3, hands: 'branch', splay: 0.16 }, shot: { arms: 'heave', back: -0.12, lhz: 0.2, rhz: -0.2 } },
  'Cheap Seats': { run: { stride: 0.98, lean: -0.1, pump: 0.45, out: 0.28, elbow: 0.5, roll: 0.16, chin: -0.14 }, guard: { low: 0.74, hands: 'holler', lean: -0.05 }, shot: { arms: 'sling', back: 0.26, twist: 0.45, lhx: -0.95, lkx: 0.35, rhx: 0.2, hold: true } },
  Backstop: { run: { stride: 0.8, lean: 0.24, pump: 0.3, out: 0.34, elbow: 0.6, roll: 0.22, chin: -0.14 }, guard: { low: 1.22, hands: 'mitt', splay: 0.2, lean: -0.02 }, shot: { arms: 'peg', back: -0.14, lhx: -0.6, lkx: 0.5, rhx: 0.4, rkx: 0.5 } },
  'Seventh Stretch': { run: { stride: 1.2, lean: -0.14, pump: 0.15, out: 0.2, elbow: 0.45, chin: -0.16, roll: -0.08 }, guard: { low: 0.52, hands: 'baton', lean: -0.08 }, shot: { arms: 'finale', back: 0.2, rhx: -0.4, rkx: 0.5, lhx: 0.25, hold: true } },
};

const GUARDS = new Set(['guard', 'slideL', 'slideR', 'back']), GOING = { run: 1, walk: 0.7, drun: 0.7, dwalk: 0.55 };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion(), N = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3();
const spin = (axis, a) => Q.setFromAxisAngle(axis, a);
const swing = (q) => 2 * Math.atan2(q.x, q.w), ramp = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
// The same turn, k times as far.
function scale(q, k) { if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const s = Math.hypot(q.x, q.y, q.z); if (s > 1e-6) { V.set(q.x / s, q.y / s, q.z / s); q.setFromAxisAngle(V, 2 * Math.atan2(s, q.w) * k); } }

// Which manner suits this moment, if any. name: the recording; guarding: they are on defence and set.
export function mannerFor(p, g, name, guarding, busy) {
  if (busy || p.partyShot) return '';
  if (p.state === 'shoot') return g.ball.holder === p ? '' : 'shot';
  if (p.state !== 'run') return '';
  if (g.phase === 'play' && g.ball.mode === 'shot' && g.ball.shooter === p && Math.hypot(p.vx, p.vz) < 1.6) return 'hold';
  return guarding && GUARDS.has(name) ? 'guard' : GOING[name] ? 'run' : '';
}

// Defenders switch between shuffling and jogging several times a second. Their hands follow this instead: how settled they are
// into guarding, from 0 to 1, slow to come up and slower to drop.
export function settle(now, kind, name, guarding, dt) {
  const want = kind === 'guard' || (kind === 'run' && guarding && name === 'walk') ? 1 : 0;
  return now + (want - now) * (1 - Math.exp(-dt * (want ? 5 : 1.8)));
}

// Long strides come round less often, or the feet would skate.
export const tempo = (def, kind) => (kind === 'run' ? 1 / (MANNERS[def.name]?.run.stride ?? 1) : 1);

// Bend the recorded pose. b: the bones, hip: where the hips are, w: how much of each part the recording drives, set: see settle.
export function carry(b, hip, def, kind, name, w, p, has, left, set) {
  const M = MANNERS[def.name]; if (!M || !kind) return;
  const pose = (key, k) => {
    const set = HANDS[key];
    for (const [i, q, s] of [[0, 'l', 1], [1, 'r', -1]]) {
      const [sx, sz, tw, ex] = set[i] || set[0], sh = b[q + 'Sh'].quaternion; Q.setFromEuler(E.set(sx, -s * tw, s * sz));
      // From hanging to straight up there is no shortest way round, so a raised arm always goes by the front.
      if (sx < -2) { N.setFromEuler(E.set(-1.45, 0, s * 0.35)); sh.slerp(N, k).slerp(N.slerp(Q, k), k); } else sh.slerp(Q, k);
      b[q + 'El'].quaternion.slerp(Q.setFromEuler(E.set(ex, 0, 0)), k);
    }
  };
  const tip = (a) => { b.torso.quaternion.premultiply(spin(X, a)); b.head.quaternion.premultiply(spin(X, -a * 0.75)); };      // the chest tips, the eyes stay level
  if (kind === 'guard') {
    const G = M.guard, k = 1 + (G.low - 1) * w.legs;
    for (const n of ['body', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn']) scale(b[n].quaternion, k);
    scale(b.torso.quaternion, 1 + (G.low - 1) * 0.6 * w.core); hip.y *= k;
    if (G.splay) for (const [q, s] of [['l', 1], ['r', -1]]) { b[q + 'Hip'].quaternion.premultiply(spin(Z, s * G.splay)); b[q + 'An'].quaternion.multiply(spin(Z, -s * G.splay)); }
    if (G.lean) tip(G.lean * w.core);
    pose(G.hands, 0.94 * w.arms * set); return;
  }
  if (kind === 'run') {
    const R = M.run, k = GOING[name], step = swing(b.rHip.quaternion) - swing(b.lHip.quaternion), S = 1 + (R.stride - 1) * k * w.legs;
    for (const n of ['lHip', 'lKn', 'rHip', 'rKn']) scale(b[n].quaternion, S);
    tip(R.lean * k * w.core); if (R.chin) b.head.quaternion.premultiply(spin(X, R.chin));
    if (R.roll) { const r = R.roll * step * 0.35 * k * w.core; b.torso.quaternion.premultiply(spin(Z, r)); b.head.quaternion.premultiply(spin(Z, -r * 0.8)); }
    for (const [q, s] of [['l', 1], ['r', -1]]) {
      if (has && s === (left ? 1 : -1)) continue;      // that hand is busy with the ball
      const a = k * w.arms, sh = b[q + 'Sh'].quaternion;
      sh.premultiply(spin(X, s * step * (R.pump || 0) * 0.5 * a)).premultiply(spin(Z, s * (R.out || 0) * a)); b[q + 'El'].quaternion.premultiply(spin(X, -(R.elbow || 0) * a));
    }
    if (!has && set > 0.01) pose(M.guard.hands, 0.94 * w.arms * set);
    return;
  }
  const S = M.shot; if (kind === 'hold' && !S.hold) return;
  if (kind === 'hold') { const q = 0.9; const [sx, sz, tw, ex] = HANDS[S.arms][1] || HANDS[S.arms][0]; b.rSh.quaternion.slerp(Q.setFromEuler(E.set(sx, tw, -sz)), q); b.rEl.quaternion.slerp(Q.setFromEuler(E.set(ex, 0, 0)), q); return; }
  // Off the ground the legs are free to do as they like; they come back under the body for the landing.
  const k = ramp((p.t - 0.2) / 0.2), air = k * ramp(p.y / 0.22);
  pose(S.arms, 0.96 * k); tip(-S.back * k); if (S.twist) b.torso.quaternion.premultiply(spin(Y, S.twist * k));
  for (const q of ['l', 'r']) {
    const hx = S[q + 'hx'] || 0, kx = S[q + 'kx'] || 0, hz = S[q + 'hz'] || 0;
    if (hx) b[q + 'Hip'].quaternion.premultiply(spin(X, hx * air)); if (hz) b[q + 'Hip'].quaternion.premultiply(spin(Z, hz * air)); if (kx) b[q + 'Kn'].quaternion.premultiply(spin(X, kx * air));
  }
}
