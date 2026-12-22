// Personal body language. Each returns joint overrides, layered over the base pose in players.js.
// Conventions: shoulder x < 0 swings forward (-PI is overhead); z opens outward; "tw" twists the arm inward; elbow x < 0 bends.
const S = Math.sin, C = Math.cos;
export const arms = (l, r = l) => ({ lsx: l[0], lsz: l[1], ltw: -(l[2] || 0), lex: l[3] || 0, rsx: r[0], rsz: -r[1], rtw: r[2] || 0, rex: r[3] || 0 });

export const IDLES = {
  bop: (t) => ({ by: -0.05 + Math.abs(S(t * 4.2)) * 0.035, lz: S(t * 2.1) * 0.05, hz: S(t * 2.1) * 0.12, hx: S(t * 4.2) * 0.1, ...arms([-0.35 + S(t * 4.2) * 0.2, 0.3, 0.5, -1.2], [-0.35 - S(t * 4.2) * 0.2, 0.3, 0.5, -1.2]), lc: 0.7, rc: 0.7 }),
  crossed: (t) => ({ ...arms([-0.62, 0.05, 1.12, -1.72], [-0.5, 0.05, 1.2, -1.8]), hx: 0.02 + S(t * 0.9) * 0.03, lx: -0.05, lc: 0.5, rc: 0.5, lhz: 0.16, rhz: -0.16 }),
  hips: (t) => ({ ...arms([0.32, 0.72, 1.0, -1.55]), lz: 0.06 + S(t * 1.3) * 0.03, hz: -0.08, lhz: 0.2, rhz: -0.12, lkx: 0.1, rkx: 0.35, rhx: -0.2, lc: 0.4, rc: 0.4 }),
  holster: (t) => ({ ...arms([0.05, 0.38, 0.1, -0.55], [0.05, 0.38, 0.1, -0.55]), lc: 0.35 + S(t * 9) * 0.25, rc: 0.35 - S(t * 9) * 0.25, lx: -0.08, lhz: 0.24, rhz: -0.24, hz: 0.1 }),
  chin: (t) => ({ hx: -0.18, hy: S(t * 0.8) * 0.25, hz: 0.1, lx: -0.08, ...arms([0.1, 0.22, 0.2, -0.35], [-0.2, 0.26, 0.4, -0.6]), lc: 0.5, rc: 0.5, lkx: 0.1, rkx: 0.4, rhx: -0.22 }),
  behind: (t) => ({ ...arms([0.55, 0.12, 0.9, -0.75]), lx: -0.06, hx: -0.08, hy: S(t * 0.6) * 0.3, lhx: 0, rhx: 0, lkx: 0.03, rkx: 0.03, by: 0 }),
};

// u: seconds since the bucket.
export const PARTIES = {
  gate: (t, u) => ({ ...arms([0.1, 0.3, 0.4, -1.1], [-1.55 - Math.min(1, u * 2.4) * 1.45, 0.1, 0, 0]), hx: -0.15, ty: 0.25, rc: 0.1, lc: 0.8 }),
  drive: (t) => ({ ...arms([-1.15 + S(t * 6) * 0.4, 0.1, 0.35, -0.8], [-1.15 - S(t * 6) * 0.4, 0.1, 0.35, -0.8]), lz: S(t * 6) * 0.16, by: -0.12, lhx: -0.45, rhx: -0.45, lkx: 0.8, rkx: 0.8, lc: 1, rc: 1 }),
  stop: (t) => ({ ...arms([0.05, 0.25, 0.2, -0.3], [-1.5, 0.05, 0, -0.08]), rwx: -1.35, rc: 0, lx: 0.1, hx: 0.05, lhz: 0.2, rhz: -0.2 }),
  wave: (t) => ({ ...arms([S(t * 7) * 0.35, 1.5 + S(t * 7) * 0.3, 0, -0.25 - C(t * 7) * 0.3], [S(t * 7 + 2) * 0.35, 1.5 + S(t * 7 + 2.4) * 0.3, 0, -0.25 - C(t * 7 + 2.4) * 0.3]), lz: S(t * 7) * 0.14, by: -0.08 }),
  guns: (t, u) => ({ ...arms([-1.5 - Math.max(0, S(t * 9)) * 0.3, 0.12, 0, -0.15], [-1.5 - Math.max(0, -S(t * 9)) * 0.3, 0.12, 0, -0.15]), lc: 1, rc: 1, li: 0, ri: 0, lx: -0.12, lhz: 0.26, rhz: -0.26, hz: 0.12 }),
  horn: (t) => ({ ...arms([-1.0, 0.1, 0.9, -1.5], [-2.85 + Math.max(0, S(t * 7)) * 0.7, 0.2, 0, -0.35 - Math.max(0, S(t * 7)) * 1.2]), rc: 1, lc: 1, hx: -0.3, by: -0.04 - Math.max(0, S(t * 7)) * 0.08 }),
  dust: (t) => ({ ...arms([0.1, 0.25, 0.2, -0.3], [-1.35, -0.1, 1.15, -1.95 + S(t * 13) * 0.22]), hy: 0.55, hx: -0.12, lx: -0.12, rc: 0.1, lc: 0.4 }),
  up: (t) => ({ ...arms([-2.95, 0.12, 0, -0.1], [-2.95, 0.12, 0, -0.1]), lc: 1, rc: 1, li: 0, ri: 0, hx: -0.35, by: Math.abs(S(t * 8)) * 0.32, lkx: 0.5, rkx: 0.5 }),
  wag: (t) => ({ ...arms([0.45, 0.12, 0.9, -0.8], [-1.05, 0.25, -0.1, -1.75]), rwz: S(t * 11) * 0.45, rc: 1, ri: 0, hz: S(t * 5.5) * 0.12, hx: 0.08 }),
  taxi: (t) => ({ ...arms([-0.2, 0.2, 0.9, -1.4], [-2.75 + S(t * 9) * 0.12, 0.35, 0, -0.08]), rc: 0.2, lx: 0.08, by: Math.abs(S(t * 9)) * 0.07, lhx: -0.35, rhx: 0.12, lkx: 0.3, rkx: 0.2, hx: -0.1 }),
  rattle: (t) => ({ ...arms([-1.75 + S(t * 26) * 0.07, 0.35, 0, -0.9 + S(t * 26) * 0.14]), lc: 0.9, rc: 0.9, hx: -0.1 + S(t * 26) * 0.08, lx: 0.12 }),
  lock: (t, u) => ({ ...arms([-1.05, -0.05, 0.75, -1.35], [-1.05, -0.05, 0.75, -1.35]), lc: 1, rc: 1, rwy: S(Math.min(u * 5, 1.57)) * 1.2, lx: 0.06, hx: 0.12, lhz: 0.2, rhz: -0.2 }),
  marco: (t) => ({ ...arms([-1.3 + S(t * 5) * 0.4, 0.7, 0, -0.2], [-1.62, -0.05, 0.92, -2.05]), rc: 0, hy: S(t * 5) * 0.5, lx: 0.05, lhx: -0.3, rhx: 0.1 }),
  tuck: (t, u) => ({ ...arms([-1.0, 0.25, 0.4, -1.5]), lc: 1, rc: 1, by: Math.abs(S(u * 5.2)) * 0.55, lhx: -1.9, rhx: -1.9, lkx: 2.1, rkx: 2.1, lx: 0.3 }),
  whistle: (t) => ({ ...arms([-1.5, 0.12, 0, 0], [-1.45, -0.02, 0.95, -2.15]), lc: 1, li: 0, rc: 0.8, lx: 0.08, hx: -0.05, lhz: 0.2, rhz: -0.2 }),
};

// Crew portraits. Guards sit low over the dribble, wings shield it and
// centers square up. The ball peaks as the right elbow finishes flexing.
export const dribblePhase = (def, time) => (time + def.num * 1.7) * (4.4 + def.swag.bounce * 2);

export function showcase(slot, def, time) {
  const swag = def.swag, t = time + def.num * 1.7;
  const beat = Math.cos(dribblePhase(def, time));
  const lean = [0.36, 0.22, 0.15][slot] + swag.lean * 0.4;
  const bend = [1.04, 0.73, 0.52][slot];
  // The off hand gestures differently for each lead guard.
  const gesture = {
    taxi: [-0.71, 0.56, 0.62, -1.13], gate: [-0.44, 0.88, 0.25, -0.48],
    wave: [-0.28, 0.63, 0.2, -1.78], dust: [0.24, 0.49, 0.75, -1.2],
    marco: [-0.85, 0.67, 0.52, -0.4],
  }[swag.party];
  const guard = [gesture, [-0.86, 0.45, 0.85, -1.2], [0.04, 0.47, 0.2, -0.48]][slot];
  return {
    ...arms(guard ?? [-0.48, 0.79, 0.3, -0.67], [-lean - 0.15, 0.57, -0.3, -0.86 - beat * 0.36]),
    lx: lean, ty: 0.13, hx: -lean + 0.06 + 0.035 * beat,
    hy: -0.18 + 0.17 * S(t * 1.3), hz: swag.lean - 0.06,
    lhx: -bend * 0.75 - lean * 0.45, lkx: bend, lhz: 0.32,
    rhx: -bend * 0.26 - lean * 0.45, rkx: bend * 0.76, rhz: -0.39,
    rwy: 1.48, rwx: -0.18, rc: 0.14, ri: 0.1, lc: 0.25, li: 0.16,
  };
}
