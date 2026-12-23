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
  rent: (t) => ({ ...arms([0.45, 0.12, 0.9, -0.8], [-0.85, 0.12, 0, -0.75]), rwy: -1.5, rc: 0.4 + S(t * 9) * 0.35, ri: 0.4 + S(t * 9) * 0.35, hz: S(t * 4.5) * 0.08, hx: 0.12, lx: 0.06 }),      // palm out: pay up
  taxi: (t) => ({ ...arms([-0.2, 0.2, 0.9, -1.4], [-2.75 + S(t * 9) * 0.12, 0.35, 0, -0.08]), rc: 0.2, lx: 0.08, by: Math.abs(S(t * 9)) * 0.07, lhx: -0.35, rhx: 0.12, lkx: 0.3, rkx: 0.2, hx: -0.1 }),
  rattle: (t) => ({ ...arms([-1.75 + S(t * 26) * 0.07, 0.35, 0, -0.9 + S(t * 26) * 0.14]), lc: 0.9, rc: 0.9, hx: -0.1 + S(t * 26) * 0.08, lx: 0.12 }),
  lock: (t, u) => ({ ...arms([-1.05, -0.05, 0.75, -1.35], [-1.05, -0.05, 0.75, -1.35]), lc: 1, rc: 1, rwy: S(Math.min(u * 5, 1.57)) * 1.2, lx: 0.06, hx: 0.12, lhz: 0.2, rhz: -0.2 }),
  marco: (t) => ({ ...arms([-1.3 + S(t * 5) * 0.4, 0.7, 0, -0.2], [-1.62, -0.05, 0.92, -2.05]), rc: 0, hy: S(t * 5) * 0.5, lx: 0.05, lhx: -0.3, rhx: 0.1 }),
  tuck: (t, u) => ({ ...arms([-1.0, 0.25, 0.4, -1.5]), lc: 1, rc: 1, by: Math.abs(S(u * 5.2)) * 0.55, lhx: -1.9, rhx: -1.9, lkx: 2.1, rkx: 2.1, lx: 0.3 }),
  whistle: (t) => ({ ...arms([-1.5, 0.12, 0, 0], [-1.45, -0.02, 0.95, -2.15]), lc: 1, li: 0, rc: 0.8, lx: 0.08, hx: -0.05, lhz: 0.2, rhz: -0.2 }),
  salute: (t, u) => { const k = Math.min(1, u * 5), cut = Math.max(0, S(Math.max(0, u - 1.1) * 4)); return { ...arms([0.05, 0.08, 0, -0.05], [-1.5 * k - cut * 0.5, 0.75 * k, 0.6 * k, -1.95 * k + cut * 1.4]), rwz: 0, rc: 0, ri: 0, lc: 0.6, lx: -0.1, hx: -0.12, lhx: 0, rhx: 0, lkx: 0.02, rkx: 0.02, by: 0 }; },      // heels together, and a flick at the end
  waveoff: (t) => { const k = S(t * 6.5); return { ...arms([-2.75, 0.5 + k * 0.55, 0, -0.12], [-2.75, 0.5 + k * 0.55, 0, -0.12]), lc: 0.9, rc: 0.9, lx: 0.02, hx: -0.18, lhz: 0.24, rhz: -0.24, by: -0.05 - Math.abs(k) * 0.03 }; },
  stir: (t) => ({ ...arms([-0.85 + S(t * 4.4) * 0.28, 0.12 + C(t * 4.4) * 0.22, 0.45, -1.05 - S(t * 4.4) * 0.25], [-0.85 + S(t * 4.4) * 0.28, 0.12 - C(t * 4.4) * 0.22, 0.45, -1.05 - S(t * 4.4) * 0.25]), lc: 1, rc: 1, lx: 0.18, hx: 0.2, lz: C(t * 4.4) * 0.09, ty: S(t * 4.4) * 0.16, lhz: 0.2, rhz: -0.2 }),      // both hands on a paddle in a very big pot
};

// How each of them takes it when the other crew scores on them, swats them, strips them or wins. u: seconds since it happened.
const go = (u, by) => Math.min(1, Math.max(0, u / by));
export const SORES = {
  pockets: (t, u) => ({ ...arms([0.12, 0.2, 0.3, -0.5 - Math.abs(S(u * 7)) * 0.5]), hx: 0.35, hy: S(u * 3.5) * 0.35, lx: 0.12, lc: 0.2, rc: 0.2, lhz: 0.12, rhz: -0.12 }),      // pats himself down for the change
  knees: (t) => ({ ...arms([-0.66, 0.02, 0.25, -0.3]), lx: 0.95 + S(t * 4.5) * 0.05, hx: -0.5, by: -0.16, lhx: -0.62, rhx: -0.62, lkx: 0.72, rkx: 0.72, lhz: 0.2, rhz: -0.2, lc: 0.3, rc: 0.3 }),      // hands on knees, blowing
  stare: (t) => ({ ...arms([-0.62, 0.05, 1.12, -1.72], [-0.5, 0.05, 1.2, -1.8]), hx: 0.16, hy: S(t * 2.2) * 0.42, lc: 0.5, rc: 0.5, lhz: 0.16, rhz: -0.16 }),      // arms folded, one slow no
  shrug: (t, u) => { const k = S(go(u, 1.2) * Math.PI) ** 0.6; return { ...arms([-0.35 - k * 0.2, 0.3 + k * 0.35, -0.9, -1.5]), hz: 0.22 * k, hx: -0.05, lx: -0.08, lc: 0, rc: 0, lkx: 0.1, rkx: 0.35, rhx: -0.2 }; },
  brow: (t, u) => ({ ...arms([0.32, 0.72, 1, -1.55], [-1.55, 0.1, 0.95, -2.1 + S(u * 4) * 0.1]), hx: 0.42, hy: S(u * 4) * 0.12, lx: 0.05, lc: 0.4, rc: 0.35, lhz: 0.24, rhz: -0.24 }),      // tips a hat he isn't wearing over his eyes
  stomp: (t, u) => { const k = Math.max(0, S(u * 8)); return { ...arms([-0.5 + k * 0.5, 0.45, 0.2, -1.5 + k * 0.7]), lx: 0.25, hx: 0.2, lc: 1, rc: 1, lhx: -0.24 - k * 0.75, lkx: 0.34 + k * 1, by: -0.05 - k * 0.03 }; },
  shades: (t, u) => ({ ...arms([0.35, 0.7, 1, -1.55], [-1.5, 0.02, 0.85, -2.05 + S(go(u, 0.5) * Math.PI) * 0.12]), rc: 1, ri: 0, hy: 0.75 * go(u, 0.4), hx: -0.12, lx: -0.1, ty: 0.3, lkx: 0.1, rkx: 0.4, rhx: -0.22 }),      // pushes his glasses up and looks at the view
  squat: (t, u) => { const k = go(u, 0.35); return { ...arms([-2.35, 0.75, 0.6, -2.2]), by: -0.05 - 0.42 * k, lx: 0.45 * k, hx: 0.3, lhx: -0.24 - 1.35 * k, rhx: -0.24 - 1.35 * k, lkx: 0.34 + 1.75 * k, rkx: 0.34 + 1.75 * k, lhz: 0.3, rhz: -0.3 }; },      // straight down to the basement
  bill: (t, u) => { const k = u % 1.6 > 1.1 ? 1 : 0; return { ...arms([-0.85, -0.02, 0.8, -1.35], [-0.95, 0.02, 0.85, -1.3 + (k ? 0 : S(u * 23) * 0.07)]), lwy: 1.3, rwz: k ? 0 : S(u * 11) * 0.3, lc: 0.1, rc: 0.8, ri: 0.5, hx: k ? -0.02 : 0.42, lx: 0.02, lhx: 0, rhx: 0, lkx: 0.03, rkx: 0.03, by: 0 }; },      // adds it to your bill, looking up now and then to be sure you saw
  outrage: (t, u) => { const k = Math.abs(S(u * 6)); return { ...arms([-0.95 - k * 0.35, 0.95, -0.5, -0.5]), lx: 0.32, hx: -0.3, lc: 0, rc: 0, lhx: -0.7, lkx: 0.6, rhx: 0.3, rkx: 0.2, by: -0.06 }; },      // both arms out: are you kidding me
  hood: (t) => ({ ...arms([-2.75, 0.5, 0.5, -2.35]), hx: -0.45, hz: S(t * 1.6) * 0.12, lx: -0.12, lc: 0.8, rc: 0.8 }),      // hands behind his neck, talking to the sky
  fist: (t, u) => { const k = Math.max(0, S(u * 7)); return { ...arms([-0.95, -0.02, 0.6, -1.15], [-0.9 - k * 0.25, 0.02, 0.75, -1.5 + k * 0.3]), lc: 0, rc: 1, hx: 0.22, lx: 0.1, lhz: 0.2, rhz: -0.2 }; },      // grinds a fist into his palm
  hide: (t, u) => ({ ...arms([-1.6, -0.04, 0.9, -2.05]), lc: 0.1, rc: 0.1, hx: 0.3, hy: S(u * 5) * 0.25, lx: 0.22, by: -0.1, lkx: 0.5, rkx: 0.5, lhx: -0.35, rhx: -0.35 }),      // both hands over his face
  flop: (t, u) => ({ ...arms([-0.1 + S(u * 5) * 0.4, 0.16, 0, -0.08], [-0.1 - S(u * 5) * 0.4, 0.16, 0, -0.08]), lx: 0.5, hx: 0.42, lz: S(u * 5) * 0.08, by: -0.1, lkx: 0.5, rkx: 0.5, lhx: -0.35, rhx: -0.35, lc: 0.1, rc: 0.1 }),      // all the air goes out of him
  scold: (t, u) => ({ ...arms([0.32, 0.72, 1, -1.55], [-0.95 - Math.max(0, S(u * 9)) * 0.25, 0.1, 0, -0.35]), rc: 1, ri: 0, hx: 0.1, hz: -0.12, lx: 0.12, lhz: 0.2, rhz: -0.16 }),      // points at the exact spot where that was a foul
  swab: (t, u) => { const k = S(u * 5.5); return { ...arms([-0.95 - k * 0.35, -0.05, 0.35, -0.75 + k * 0.4], [-0.45 - k * 0.4, 0.05, 0.4, -0.95 + k * 0.5]), lx: 0.42 + k * 0.1, hx: 0.25, lc: 1, rc: 1, by: -0.1, lhx: -0.7, lkx: 0.6, rhx: 0.1, rkx: 0.35 }; },      // back to mopping the deck
  grounded: (t, u) => { const k = go(u, 0.25); return { ...arms([-2.55 * k, -0.28, 0.35, -0.75], [-2.55 * k, -0.28, 0.35, -0.75]), lc: 1, rc: 1, hx: 0.05, hy: S(u * 6) * 0.25, lhz: 0.22, rhz: -0.22 }; },      // crossed forearms overhead: no
  smoke: (t, u) => ({ ...arms([0.32, 0.72, 1, -1.55], [-1.25, 0.1 + S(u * 13) * 0.3, 0.3, -1.35]), rc: 0, ri: 0, hx: 0.05, hy: 0.55, lx: -0.16, lz: 0.05, lhz: 0.2, rhz: -0.2 }),      // something burned, and he fans it away
};

// Crossed over. u: seconds into it, about one in all.
export const TRIPS = {
  windmill: (u) => { const w = S(u * 15) * (1.1 - u); return { by: -0.3, lx: -0.42, lz: w * 0.55, ...arms([-1.4 + w, 1.35, 0, -0.3], [-1.4 - w, 1.35, 0, -0.3]), lc: 0, rc: 0, lhx: -1.15, rhx: 0.2 + w, lkx: 1.2, rkx: 1.3, hx: 0.2, hz: w * 0.4 }; },
  // Big men's feet go out sideways, and they end up doing the splits over it.
  skate: (u) => { const k = go(u, 0.3), w = S(u * 11) * (1 - u) * 0.3; return { by: -0.1 - 0.3 * k, lx: 0.3 * k, lz: w, ...arms([-0.9, 1.25, 0, -0.5 + w], [-0.9, 1.25, 0, -0.5 - w]), lc: 0, rc: 0, lhx: -0.45, rhx: -0.4, lhz: 0.2 + 0.62 * k, rhz: -0.2 - 0.62 * k, lkx: 0.7, rkx: 0.6, hx: -0.15, hy: w * 2 }; },
  // Quick ones get turned right round and put a hand down.
  reel: (u) => { const k = S(go(u, 0.95) * Math.PI); return { by: -0.12 - 0.36 * k, lx: 0.55 * k, ty: 1.05 * k, lz: -0.2 * k, ...arms([-0.5, 1.4, 0, -0.2], [-0.75 * k, 0.3, 0, -0.1]), lc: 0, rc: 0, lhx: -1.25 * k - 0.2, lkx: 1.5 * k + 0.3, rhx: 0.35 * k, rkx: 1.1 * k + 0.3, hx: -0.35, hy: -0.4 * k }; },
};
// Knocked down. f: how far over they are, 0 standing and 1 on the floor.
export const FALLS = {
  flat: (f) => ({ flip: -1.42 * f, by: -0.8 * f, ...arms([-1.2, 1.2, 0, -0.4], [-0.8, 1.3, 0, -0.6]), lhx: -f, rhx: -0.3 * f, lkx: 1.1, rkx: 0.5, hx: 0.3 * f }),
  // Straight down on the seat of the pants, legs out in front, propped on both hands.
  sit: (f) => ({ flip: -0.35 * f, by: -0.86 * f, ...arms([0.75 * f, 0.4, 0, -0.1]), lhx: -1.35 * f, rhx: -1.2 * f, lkx: 0.25, rkx: 0.7, lhz: 0.3, rhz: -0.3, hx: 0.25 * f, hz: 0.1 * f }),
  // Over sideways onto a hip and an elbow.
  roll: (f) => ({ lz: 1.25 * f, by: -0.78 * f, ty: -0.3 * f, ...arms([-0.9, 0.75, 0, -1.5], [-0.6, 0.35, 0, -0.9]), lhx: -0.75 * f, rhx: -0.35 * f, lkx: 1.2, rkx: 0.8, hx: 0.1, hz: -0.45 * f }),
};
