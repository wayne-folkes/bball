// Between two steps of the rules: the sim runs 60 times a second and a screen may show 120 frames, so what is drawn sits
// part of the way from the last step to this one. The positions carry their own px, py, pz; this is the rest of a player.
const SOFT = ['t', 'T', 'hit', 'vx', 'vy', 'vz', 'face'], turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Before a step: remember where everything stood.
export function mark(p) { const w = p.was ??= {}; w.state = p.state; w.trickN = p.trickN; for (const k of SOFT) w[k] = p[k]; }

// Move a player's clocks, speed and facing back to `alpha` of the way through the step.
export function blend(p, alpha) {
  const w = p.was; if (!w || w.state === undefined) return;
  const same = w.state === p.state && w.trickN === p.trickN;
  if (same && p.t >= w.t) { p.t = w.t + (p.t - w.t) * alpha; p.T = w.T + (p.T - w.T) * alpha; }      // a new move starts its clock again: never run it backwards
  if (w.hit > 0 && p.hit >= w.hit) p.hit = w.hit + (p.hit - w.hit) * alpha;
  if (same) for (const k of ['vx', 'vy', 'vz']) p[k] = w[k] + (p[k] - w[k]) * alpha;      // a move picks its side from the speed it starts with, so that has to be the real one
  p.face = w.face + turn(p.face - w.face) * alpha;
}

// Draw a live game that way without the rules ever seeing it: blend, draw, and put every number back.
const kept = [];
export function drawnAt(g, alpha, draw) {
  g.players.forEach((p, i) => { const k = kept[i] ??= {}; for (const n of SOFT) k[n] = p[n]; blend(p, alpha); });
  try { draw(); } finally { g.players.forEach((p, i) => { for (const n of SOFT) p[n] = kept[i][n]; }); }
}
