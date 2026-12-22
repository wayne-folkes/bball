// Recorded basketball motion: which clip fits the moment, and how to read a pose out of it.
import * as THREE from 'three';
import { CLIPS, DATA, BONES } from './motion.js';
import { clamp } from './sim.js';

const raw = Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0)), D = new Int16Array(raw.buffer), W = BONES.length * 4 + 3;
export { BONES, CLIPS };

// Read clip c at u (0 to 1) into quats q, returning the hip offset in metres.
const A = new THREE.Quaternion(), hip = new THREE.Vector3();
export function sample(c, u, q) {
  const f = clamp(u, 0, 1) * (c.n - 1), i = Math.min(Math.floor(f), c.n - 2), k = f - i, a = (c.at + i) * W, b = a + W;
  BONES.forEach((_, j) => { q[j].fromArray(D, a + j * 4).normalize(); A.fromArray(D, b + j * 4).normalize(); q[j].slerp(A, k); });
  const o = W - 3, m = (n) => (D[a + o + n] + (D[b + o + n] - D[a + o + n]) * k) / 10000;
  return hip.set(m(0), m(1), m(2));
}
// The recordings are all right-handed. Seen in a mirror they work for the left.
const OTHER = BONES.map((n) => BONES.indexOf(n.replace(/^[lr](?=[A-Z])/, (c) => (c === 'l' ? 'r' : 'l'))));
export function flipSides(q, hips) {
  for (const a of q) { a.y *= -1; a.z *= -1; }
  OTHER.forEach((o, i) => { if (o > i) { A.copy(q[i]); q[i].copy(q[o]); q[o].copy(A); } });
  hips.x *= -1; return hips;
}

// How high the ball is in its bounce: 0 on the floor, 1 in the hand.
export function bounce(c, u) {
  let h = c.hits; if (!h?.length) return 1;
  if (!c.loop && h[0] < 0.1) h = h.slice(1);        // a bounce right at the start belongs to the dribble before the move
  let i = h.findLastIndex((x) => x <= u); const a = i < 0 ? h.at(-1) - 1 : h[i], b = i + 1 < h.length ? h[i + 1] : c.loop ? h[0] + 1 : 1.35;
  if (!c.loop && i < 0) return Math.sin(Math.PI * clamp(0.5 + u / h[0] / 2, 0, 1));        // a move starts with the ball in hand
  return Math.sin(Math.PI * clamp((u - a) / (b - a), 0, 1)) ** 0.75;
}

// Loops for a player on the floor, by speed and by which way they're going relative to where they face.
export function gait(p, has, guarding, now) {
  const sp = Math.hypot(p.vx, p.vz), s = Math.sin(p.face), c = Math.cos(p.face), fwd = p.vx * s + p.vz * c, side = p.vx * c - p.vz * s;
  const fast = now === 'run' || now === 'drun' ? 2.6 : 3.3;       // a little stickiness so nobody flickers between gaits
  if (has) return sp < 0.6 ? 'dstand' : sp < fast ? 'dwalk' : 'drun';
  if (sp < 0.5) return guarding ? 'guard' : 'stand';
  if (Math.abs(side) > Math.abs(fwd) * 1.1) return side > 0 ? 'slideL' : 'slideR';
  if (fwd < -0.5) return 'back';
  return sp < fast ? 'walk' : 'run';
}
