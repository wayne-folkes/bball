// Muscle: how far each group swells or cuts in, and the drawn shadows that go with it. Arms and legs are described once,
// for the left side, and mirrored. m: angle round the limb (0 = front, +π/2 = outer side, -π/2 = inner side, ±π = back).
import * as THREE from 'three';
import { canvasTex } from './toon.js';

const TAU = Math.PI * 2;
// [angle, height, angle spread, height spread, swell]. Heights: metres below the shoulder for arms, above the floor for legs.
const ARM = [
  [1.57, -0.052, 0.85, 0.058, 0.13], [0.35, -0.045, 0.5, 0.05, 0.06], [2.75, -0.05, 0.45, 0.05, 0.06], [1.57, -0.148, 0.34, 0.024, -0.07],     // three heads of the deltoid, and where it dives in
  [-0.05, -0.192, 0.62, 0.062, 0.2], [2.5, -0.15, 0.5, 0.06, 0.16], [-2.65, -0.175, 0.5, 0.066, 0.12],                                       // biceps, both visible heads of the triceps
  [1.22, -0.205, 0.24, 0.062, -0.08], [-1.3, -0.205, 0.24, 0.07, -0.08], [Math.PI, -0.235, 0.3, 0.035, -0.06],                                 // the grooves between them
  [0.95, -0.352, 0.5, 0.062, 0.2], [-0.8, -0.375, 0.5, 0.06, 0.14], [2.3, -0.385, 0.5, 0.062, 0.12], [0.08, -0.4, 0.2, 0.07, -0.07], [1.62, -0.4, 0.18, 0.06, -0.05],
  [Math.PI, -0.312, 0.4, 0.022, 0.13], [2.35, -0.575, 0.32, 0.015, 0.13], [-1.6, -0.57, 0.3, 0.016, 0.06],                                     // elbow point, wrist bones
];
const LEG = [
  [0, 0.489, 0.4, 0.025, 0.15], [0, 0.443, 0.2, 0.014, 0.07], [0.78, 0.49, 0.22, 0.022, -0.06], [-0.78, 0.485, 0.22, 0.022, -0.06],            // kneecap, the bump under it, a dent either side
  [-0.86, 0.55, 0.42, 0.032, 0.18], [0.95, 0.585, 0.46, 0.05, 0.13], [0.04, 0.66, 0.4, 0.08, 0.09], [-0.36, 0.6, 0.14, 0.05, -0.05], [0.5, 0.6, 0.14, 0.05, -0.05],     // teardrop, outer sweep, front of the thigh
  [2.68, 0.5, 0.22, 0.036, 0.08], [-2.68, 0.5, 0.22, 0.036, 0.08], [Math.PI, 0.478, 0.3, 0.03, -0.08],                                         // tendons behind the knee
  [-2.45, 0.362, 0.55, 0.058, 0.38], [2.5, 0.382, 0.52, 0.052, 0.28], [Math.PI, 0.35, 0.13, 0.05, -0.08], [-2.3, 0.286, 0.5, 0.018, -0.07], [2.4, 0.312, 0.5, 0.018, -0.06],     // calf: inner head lower than the outer
  [-0.12, 0.29, 0.18, 0.09, 0.06], [0.5, 0.34, 0.36, 0.08, 0.09], [Math.PI, 0.18, 0.4, 0.045, -0.12], [1.5, 0.134, 0.32, 0.014, 0.15], [-1.5, 0.142, 0.32, 0.014, 0.13],
];
// Radius multiplier at angle m and height h, for a player this muscular.
const swell = (list) => (m, h, k) => {
  let v = 1;
  for (const [a, y, wa, wy, q] of list) { let d = Math.abs(m - a) % TAU; d = Math.min(d, TAU - d) / wa; const e = (h - y) / wy; if (d < 3 && Math.abs(e) < 3) v += q * k * Math.exp(-d * d - e * e); }
  return v;
};
export const armSwell = swell(ARM), legSwell = swell(LEG);

// Where a point on a limb sits in the drawing. (0, 0) is blank, for skin that isn't on an arm or a leg.
const armV = (h) => 0.02 + (h + 0.62) / 0.7 * 0.46, legV = (h) => 0.51 + (h - 0.06) / 0.84 * 0.47;
export const armUV = (m, h) => [m / TAU + 0.5, armV(h)], legUV = (m, h) => [m / TAU + 0.5, legV(h)];

// The drawing: red = shadow shapes, green = ink creases, blue = highlights. One picture serves every player.
let map = null;
export function inkMap() {
  return map ??= Object.assign(canvasTex(512, 1024, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round';
    let V = armV; const P = ([m, y]) => [(m / TAU + 0.5) * w, (1 - V(y)) * h];
    // A stroke that swells in the middle and dies away at both ends, wrapped round the back of the limb.
    const cut = (pts, wide, color, a = 1, lean = 0.5) => {
      const q = new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...P(p)))), n = 28, L = [], R = [];
      for (let i = 0; i <= n; i++) { const t = i / n, p = q.getPoint(t), d = q.getTangent(t), k = wide * Math.sin(Math.PI * t ** (lean < 0.5 ? 0.7 : lean > 0.5 ? 1.5 : 1)) ** 0.8; L.push([p.x - d.y * k, p.y + d.x * k]); R.unshift([p.x + d.y * k, p.y - d.x * k]); }
      c.fillStyle = color; c.globalAlpha = a;
      for (const o of [-w, 0, w]) { c.beginPath(); [...L, ...R].forEach(([x, y], i) => (i ? c.lineTo(x + o, y) : c.moveTo(x + o, y))); c.fill(); }
    };
    const shade = (pts, wide, a, lean) => cut(pts, wide, '#f00', a, lean), line = (pts, wide = 1.7, a = 1) => cut(pts, wide, '#0f0', a), shine = (pts, wide, a = 1) => cut(pts, wide, '#00f', a);
    // Arm: under the deltoid, both sides of the biceps, the triceps horseshoe, the long muscle over the elbow, tendons.
    shade([[0.1, -0.085], [0.95, -0.135], [1.57, -0.168], [2.2, -0.135], [2.9, -0.09]], 15, 1); line([[0.4, -0.108], [1.1, -0.142], [1.57, -0.163]], 1.9);
    shade([[1.35, -0.15], [1.15, -0.205], [0.75, -0.272]], 14, 1); line([[1.3, -0.165], [1.08, -0.215], [0.72, -0.27]]);
    shade([[-1.05, -0.09], [-1.25, -0.19], [-0.72, -0.28]], 17, 1); line([[-1.12, -0.15], [-1.12, -0.21], [-0.68, -0.276]]);
    shade([[2.0, -0.15], [2.25, -0.225], [Math.PI, -0.262], [4.0, -0.235], [4.25, -0.17]], 12, 1); line([[2.1, -0.19], [2.45, -0.24], [Math.PI, -0.258]]);
    line([[-0.55, -0.306], [0, -0.314], [0.5, -0.303]], 1.5, 0.9); line([[-0.3, -0.297], [0.1, -0.301], [0.3, -0.297]], 1.1, 0.7);
    shade([[0.35, -0.315], [0.22, -0.39], [0.5, -0.49]], 13, 1); line([[0.3, -0.33], [0.24, -0.4], [0.46, -0.48]]);
    shade([[1.7, -0.33], [1.66, -0.41], [1.35, -0.52]], 11, 0.9); line([[1.68, -0.36], [1.6, -0.43], [1.38, -0.51]], 1.4);
    shade([[-1.5, -0.33], [-1.55, -0.43], [-1.2, -0.53]], 16, 0.9);
    line([[-0.16, -0.5], [-0.12, -0.55], [-0.1, -0.59]], 1.3, 0.8); line([[0.16, -0.52], [0.18, -0.56], [0.16, -0.59]], 1.2, 0.7);
    shade([[2.6, -0.33], [Math.PI, -0.342], [3.7, -0.33]], 7, 0.9);
    shine([[1.15, -0.015], [1.3, -0.05], [1.2, -0.095]], 12); shine([[0.12, -0.15], [0.1, -0.185], [0.06, -0.225]], 9); shine([[0.95, -0.32], [0.9, -0.36], [0.85, -0.42]], 8); shine([[2.55, -0.12], [2.6, -0.15], [2.65, -0.19]], 7);
    V = legV;
    // Leg: thigh lines run into a drawn kneecap, then the shin edge and two heads of the calf.
    shade([[-0.3, 0.7], [-0.4, 0.61], [-0.62, 0.525]], 11, 1); line([[-0.34, 0.66], [-0.42, 0.59], [-0.6, 0.53]]);
    shade([[0.42, 0.72], [0.52, 0.62], [0.62, 0.53]], 11, 1); line([[0.46, 0.67], [0.52, 0.6], [0.6, 0.54]]);
    shade([[-1.45, 0.6], [-1.3, 0.53], [-0.72, 0.512]], 12, 0.9); shade([[1.7, 0.72], [1.7, 0.6], [1.5, 0.5]], 14, 0.8);
    shade([[-0.62, 0.505], [-0.5, 0.462], [0, 0.447], [0.5, 0.462], [0.62, 0.505]], 9, 1); line([[-0.5, 0.505], [-0.44, 0.466], [-0.1, 0.45]], 1.9); line([[0.5, 0.505], [0.46, 0.468], [0.14, 0.451]], 1.9); line([[-0.34, 0.522], [0, 0.53], [0.34, 0.522]], 1.3, 0.7);
    shade([[-0.32, 0.43], [-0.34, 0.33], [-0.2, 0.19]], 12, 1); line([[-0.24, 0.42], [-0.22, 0.32], [-0.14, 0.2]], 1.6);
    shade([[0.95, 0.44], [1.15, 0.36], [0.95, 0.22]], 12, 0.9); line([[1.05, 0.41], [1.14, 0.35], [0.98, 0.25]], 1.5);
    shade([[-1.25, 0.43], [-1.35, 0.33], [-1.75, 0.27], [-2.6, 0.268]], 12, 1); line([[-1.36, 0.38], [-1.45, 0.31], [-1.9, 0.276]], 1.8);
    shade([[Math.PI, 0.44], [Math.PI, 0.36], [Math.PI, 0.29]], 8, 1); line([[Math.PI, 0.42], [3.1, 0.35], [Math.PI, 0.3]], 1.6);
    shade([[1.7, 0.33], [2.2, 0.297], [2.9, 0.305]], 9, 1); line([[1.85, 0.318], [2.3, 0.302], [2.8, 0.308]], 1.5);
    shade([[2.7, 0.25], [2.65, 0.19], [2.7, 0.13]], 7, 0.9); shade([[-2.7, 0.25], [-2.65, 0.19], [-2.7, 0.13]], 7, 0.9);
    shade([[-1.9, 0.52], [-2.4, 0.49], [-Math.PI, 0.475], [-3.9, 0.49], [-4.4, 0.52]], 8, 0.9); line([[-2.5, 0.482], [-Math.PI, 0.472], [-3.8, 0.482]], 1.5);
    shine([[0.05, 0.505], [0.02, 0.488], [0.05, 0.47]], 12); shine([[0.1, 0.7], [0.08, 0.64], [0.05, 0.58]], 9); shine([[-2.3, 0.4], [-2.35, 0.36], [-2.3, 0.32]], 11); shine([[0.45, 0.4], [0.45, 0.33], [0.36, 0.26]], 6); shine([[-0.9, 0.575], [-0.88, 0.55], [-0.85, 0.53]], 7);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }, { keep: true }), { colorSpace: THREE.NoColorSpace });      // keep: the recap portrait's own renderer, and a recovered graphics context, both need to send it again
}
