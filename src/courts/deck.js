// The Intrepid's flight deck at high noon. Air-show poster colours: cyan sky, navy deck, safety yellow.
import * as THREE from 'three';
import { Kit, lam, glow } from '../kit.js';
import { canvasTex, toon } from '../toon.js';
import { makeCrowd, row } from '../crowd.js';

const YELLOW = '#ffd21f', RED = '#f5333f', NAVY = '#15306e', WHITE = '#fbfdff';

export function* build() {
  const k = new Kit(97);
  yield k;
  yield k.sky([[0, '#9adcf2'], [14, '#62c8ee'], [40, '#22aee4'], [80, '#0a84d8'], [150, '#0753a6']], (c, half) => {
    k.streaks(c, 18, half, 60, 130, ['rgba(255,255,255,.25)']);
    for (const [x, y, w] of [[-150, 8, 130], [-64, 12, 84], [70, 8, 120], [170, 10, 130], [10, 26, 60], [-110, 52, 60]]) k.cloud(c, x, -y, w, ['#4aa5d6', '#7cc4e4', '#a5daec', '#c4e8f2'], 0.16, -0.18);
    for (const [col, lo, hi] of [['#7cd0ee', 6, 25], ['#3fa2d6', 3, 17]]) for (let x = -half; x < half;) { const w = k.r(4, 11), h = k.r(lo, hi); c.fillStyle = col; c.fillRect(x, -h, w + 0.3, h + 8); if (k.rand() < 0.4) c.fillRect(x + w * 0.3, -h - 3, w * 0.4, 3.2); x += w; }
    c.fillStyle = '#3fa2d6'; for (const [w, h] of [[14, 17], [10, 26], [6.5, 33], [3, 38], [0.8, 50]]) c.fillRect(40 - w / 2, -h, w, h);
  });
  k.water(['#0f79b8', '#2aa6dc', '#7fe0f5', '#0b5f9c', '#e6fcff'], -13, -110, 460, 260);

  const plate = canvasTex(1024, 1024, (c) => { c.fillStyle = '#24477f'; c.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = k.r(-6, 6); c.fillStyle = `rgb(${44 + v},${80 + v},${136 + v})`; c.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); for (const [a, b] of [[14, 14], [114, 14], [14, 114], [114, 114]]) { c.fillStyle = 'rgba(8,20,60,.6)'; c.beginPath(); c.arc(i * 128 + a, j * 128 + b, 3.4, 0, 7); c.fill(); } } for (let i = 0; i < 60; i++) { c.strokeStyle = 'rgba(8,14,40,.3)'; c.lineWidth = k.r(2, 9); const y = k.r(0, 1024), x = k.r(0, 900); c.beginPath(); c.moveTo(x, y); c.lineTo(x + k.r(60, 400), y + k.r(-6, 6)); c.stroke(); } }, { repeat: [9, 5] });
  k.ground(lam('#ffffff', { map: plate }), 118, 56, -0.03, -5, 0, { gloss: 0.12, puddle: 0.45, rough: 1.6 });
  yield;
  // Deck edge: foul line, catwalk, drop to the river.
  for (let x = -58; x < 58; x += 2) k.ground(lam((x / 2) % 2 ? RED : WHITE), 2, 0.6, 0, -31.6, x + 1); k.box(118, 13, 1, lam('#3f6db0'), 0, -6.6, -33.2); for (let x = -56; x <= 56; x += 4) k.cyl(0.05, 0.05, 1.1, lam(WHITE), x, 0.5, -32.6); for (const y of [0.55, 1.05]) k.bar([-58, y, -32.6], [58, y, -32.6], 0.04, lam(WHITE));
  for (let x = -57; x < 57; x += 6) k.ground(lam(WHITE), 3.6, 0.45, -0.005, -20.5, x + 2);

  yield* k.floor({
    base: '#24477f', key: '#e6b51c', keyInk: '#c98a08', line: WHITE, grain: 1.3, shine: { gloss: 0.14, puddle: 0.6, rough: 1.5 },
    mural: (c) => {          // runway markings at the wrong scale: chevrons driving toward both rims
      c.fillStyle = NAVY; c.fillRect(-17, -9.5, 34, 19);
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = s * (1.4 + i * 3.1); c.fillStyle = ['#1f4aa8', RED, '#1f4aa8', '#2f7be0', '#1f4aa8', RED][i]; c.beginPath(); c.moveTo(x, -9.5); c.lineTo(x + s * 1.5, -9.5); c.lineTo(x + s * 6.2, 0); c.lineTo(x + s * 1.5, 9.5); c.lineTo(x, 9.5); c.lineTo(x + s * 4.7, 0); c.fill(); }
      for (const z of [-8.4, 8.4]) for (let i = -17; i < 17; i++) { c.fillStyle = i % 2 ? YELLOW : '#101c48'; c.beginPath(); c.moveTo(i, z - 0.45); c.lineTo(i + 1, z - 0.45); c.lineTo(i + 0.5, z + 0.45); c.lineTo(i - 0.5, z + 0.45); c.fill(); }
      c.strokeStyle = 'rgba(8,18,60,.3)'; c.lineWidth = 0.03; for (let x = -17; x < 17; x += 1.7) { c.beginPath(); c.moveTo(x, -9.5); c.lineTo(x, 9.5); c.stroke(); }
    },
    logo: (c) => { c.fillStyle = WHITE; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill(); c.fillStyle = RED; c.beginPath(); c.arc(0, 0, 2.7, 0, 7); c.fill(); k.letters(c, '11', 0, 0.14, 3, { fill: WHITE, ink: '#101c48', drop: '#101c48' }); },
  });
  k.hoops({ pole: YELLOW, mark: RED });

  yield;
  // Low yellow barrier with stencils.
  k.box(35, 0.95, 0.24, lam(YELLOW), 0, 0.47, -8.8); for (let x = -17; x < 17.5; x += 0.9) { const b = k.box(0.42, 0.24, 0.26, lam('#101c48'), x, 0.09, -8.79); b.rotation.z = 0; }
  ['BEWARE OF JET BLAST', 'CLEARED FOR TAKEOFF', 'HOLD SHORT', 'THIS IS NOT A DRILL'].forEach((t, i) => k.sign(8, 0.7, (c, W, H) => k.letters(c, t, W / 2, H * 0.56, H * 0.62, { fill: i % 2 ? '#c4161f' : '#101c48', max: W * 0.96 }), -12.6 + i * 8.4, 0.58, -8.66, 0, false));

  yield;
  // Hero: the island. Bridge, funnel, radar and a very large number.
  const IX = -14, IZ = -22, G1 = lam('#8fb0d8'), G2 = lam('#6f93c4'), G3 = lam('#b3cdeb'), pane = glow('#0f2a5c');
  k.box(17, 7, 7, G1, IX, 3.5, IZ); k.box(13, 3.4, 6.4, G3, IX - 0.6, 8.7, IZ); k.box(13.8, 0.3, 7.4, G2, IX - 0.6, 7.1, IZ); k.box(9, 2.6, 5.6, G1, IX - 1.4, 11.7, IZ); k.box(10.4, 0.3, 7, G2, IX - 1.4, 10.5, IZ); k.box(6, 2, 4.4, G3, IX - 2, 14, IZ); k.box(7, 0.26, 5.4, G2, IX - 2, 13.1, IZ);
  k.box(12, 1, 0.1, pane, IX - 0.6, 9.4, IZ + 3.22); k.box(8.2, 0.9, 0.1, pane, IX - 1.4, 12.2, IZ + 2.84); for (let x = -5.5; x < 6; x += 1.35) k.box(0.14, 1.1, 0.14, G3, IX - 0.6 + x, 9.4, IZ + 3.25);
  k.sign(6.4, 5.4, (c, W, H) => k.letters(c, '11', W / 2, H * 0.54, H * 0.95, { fill: WHITE, ink: '#101c48', drop: '#101c48', edge: 0.08 }), IX - 3.6, 3.6, IZ + 3.56, 0, false);
  k.sign(6.6, 1.5, (c, W, H) => k.letters(c, 'INTREPID', W / 2, H * 0.54, H * 0.8, { fill: '#101c48', max: W * 0.96 }), IX + 4.2, 5.3, IZ + 3.56, 0, false);
  for (let i = 0; i < 5; i++) k.cyl(0.32, 0.32, 0.08, pane, IX + 1.6 + i * 1.3, 3, IZ + 3.52).rotation.x = Math.PI / 2; k.box(1.3, 2.3, 0.1, lam('#3d5f96'), IX + 6.6, 1.4, IZ + 3.52);
  for (const [y, w, d] of [[7.3, 13.8, 7.4], [10.7, 10.4, 7], [13.3, 7, 5.4]]) { const cx = IX - (y < 8 ? 0.6 : y < 11 ? 1.4 : 2); for (const q of [0.45, 0.9]) k.bar([cx - w / 2, y + q, IZ + d / 2], [cx + w / 2, y + q, IZ + d / 2], 0.035, lam(WHITE)); for (let x = -w / 2; x <= w / 2; x += 1.15) k.bar([cx + x, y, IZ + d / 2], [cx + x, y + 0.9, IZ + d / 2], 0.03, lam(WHITE)); }
  const fun = k.cyl(1.9, 2.3, 5.4, G2, IX + 5, 10.4, IZ - 0.6, undefined, 20); fun.scale.z = 1.4; k.cyl(1.94, 1.98, 1, lam('#101c48'), IX + 5, 12.7, IZ - 0.6, undefined, 20).scale.z = 1.4; k.cyl(2.05, 2.1, 0.7, lam(YELLOW), IX + 5, 11.4, IZ - 0.6, undefined, 20).scale.z = 1.4;
  k.bar([IX - 2, 15, IZ], [IX - 2, 27, IZ], 0.22, G2); for (const s of [-1, 1]) k.bar([IX - 2 + s * 1.7, 15, IZ], [IX - 2, 21, IZ], 0.12, G2); for (const [y, w] of [[19, 5.4], [22.5, 3.8]]) k.bar([IX - 2 - w / 2, y, IZ], [IX - 2 + w / 2, y, IZ], 0.1, G2);
  const radar = k.live(k.add(new THREE.Group(), IX - 2, 24.6, IZ)); for (let i = -4; i <= 4; i++) k.box(0.08, 1.9 - Math.abs(i) * 0.12, 0.08, lam(WHITE), i * 0.55, 0, i * i * -0.03, radar); for (const y of [-0.8, 0, 0.8]) k.box(4.8, 0.08, 0.08, lam(WHITE), 0, y, 0, radar);
  const dish = k.live(k.add(new THREE.Mesh(new THREE.SphereGeometry(1.2, 18, 10, 0, 6.3, 0, 1), lam(WHITE, { side: THREE.DoubleSide })), IX + 1, 16.4, IZ)); k.cyl(0.14, 0.2, 2, G2, IX + 1, 14, IZ); k.tick((t) => { radar.rotation.y = t * 1.3; dish.rotation.set(1.2, 0, 0); dish.rotation.y = Math.sin(t * 0.5) * 1.2; });
  yield;
  // Signal flags from the masthead down to the deck.
  const flags = (a, b, n) => { let last = a; for (let i = 1; i <= n; i++) { const u = i / (n + 1), p = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * u); p[1] -= Math.sin(u * Math.PI) * 1.6; k.bar(last, p, 0.025, lam('#101c48')); last = p; const c1 = k.pick([RED, YELLOW, '#1f5fe0', WHITE]), c2 = k.pick([WHITE, '#101c48', YELLOW, RED]), kind = i % 5; const f = k.sign(1.05, 0.85, (c, W, H) => { c.fillStyle = c1; c.fillRect(0, 0, W, H); c.fillStyle = c1 === c2 ? '#101c48' : c2; if (kind === 0) c.fillRect(W / 2, 0, W, H); if (kind === 1) { c.fillRect(0, H * 0.36, W, H * 0.28); c.fillRect(W * 0.36, 0, W * 0.28, H); } if (kind === 2) c.fillRect(W * 0.28, H * 0.28, W * 0.44, H * 0.44); if (kind === 3) { c.beginPath(); c.moveTo(0, 0); c.lineTo(W, H / 2); c.lineTo(0, H); c.fill(); } if (kind === 4) for (let q = 0; q < 3; q++) c.fillRect(0, H * (q * 0.4), W, H * 0.2); }, p[0], p[1] - 0.45, p[2]); f.material.side = THREE.DoubleSide; k.live(f); k.tick((t) => { f.rotation.y = Math.sin(t * 3 + i) * 0.35; }); } k.bar(last, b, 0.025, lam('#101c48')); };
  flags([IX - 2, 26, IZ], [17, 4.2, -14], 21); flags([IX - 2, 26, IZ], [-34, 5, -16], 14);

  yield;
  // Parked jets, wings folded, tails loud.
  const jet = (x, z, ry, main, accent, num, s = 1) => {
    const g = k.add(new THREE.Group(), x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); const skin = lam('#c6d9ee'), dark = lam('#7f9cc4'), acc = lam(accent), mn = lam(main);
    const hull = k.add(new THREE.Mesh(new THREE.LatheGeometry([[0.05, 6.4], [0.34, 5.4], [0.62, 4], [0.86, 2], [0.95, 0], [0.92, -2.6], [0.74, -4.6], [0.6, -5.4]].map(([a, b]) => new THREE.Vector2(a, b)), 18), skin), 0, 2.1, 0, g); hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 1.12);
    const nose = k.cyl(0.02, 0.4, 1.5, acc, 0, 2.1, 5.95, g, 14); nose.rotation.x = Math.PI / 2; k.cyl(0.58, 0.52, 0.8, lam('#101c48'), 0, 2.1, -5.6, g).rotation.x = Math.PI / 2;
    const can = k.add(new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), toon('#0f2a5c')), 0, 2.86, 2.7, g); can.scale.set(0.8, 0.85, 2.3); k.box(1.05, 0.1, 0.1, skin, 0, 3.32, 2.9, g);
    const fin = (pts, mat, d) => { const sh = new THREE.Shape(); pts.forEach(([a, b], i) => (i ? sh.lineTo(a, b) : sh.moveTo(a, b))); const e = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); e.translate(0, 0, -d / 2); return new THREE.Mesh(e, mat); };
    for (const q of [-1, 1]) {
      const inner = k.add(fin([[0, 1.8], [0, -2.4], [2.7, -2.4], [2.7, -0.2]], skin, 0.16), 0.8, 1.9, 0, g); inner.rotation.x = Math.PI / 2; if (q < 0) { inner.position.x = -3.5; inner.geometry = fin([[2.7, 1.8], [2.7, -2.4], [0, -2.4], [0, -0.2]], skin, 0.16).geometry; }
      const tip = k.add(fin([[2.3, 0], [0.2, 0], [0.5, 3], [1.5, 3]], mn, 0.13), q * 3.5, 1.95, 0, g); tip.rotation.y = Math.PI / 2; tip.rotation.z = q * -0.16; const st = k.add(fin([[2.3, 1.1], [0.3, 1.1], [0.36, 1.7], [2.02, 1.7]], acc, 0.15), q * 3.5, 1.95, 0, g); st.rotation.copy(tip.rotation);
      const el = k.add(fin([[0, 0.9], [0, -0.9], [1.7, -1], [1.7, -0.3]], dark, 0.12), q > 0 ? 0.5 : -0.5, 2.2, -4.4, g); el.rotation.x = Math.PI / 2; if (q < 0) el.rotation.y = Math.PI; k.cyl(0.42, 0.42, 0.3, lam('#101c48'), q * 1.5, 0.42, -0.8, g).rotation.z = Math.PI / 2; k.bar([q * 1.5, 0.4, -0.8], [q * 0.8, 1.7, -0.8], 0.1, dark, g);
      k.box(0.5, 0.9, 2, dark, q * 0.96, 2.1, 1, g);
    }
    k.cyl(0.32, 0.32, 0.26, lam('#101c48'), 0, 0.32, 3.8, g).rotation.z = Math.PI / 2; k.bar([0, 0.3, 3.8], [0, 1.5, 3.7], 0.09, dark, g);
    const tail = k.add(fin([[3.2, 0], [0, 0], [0.3, 3.4], [1.3, 3.4]], mn, 0.18), 0, 2.8, -2.6, g); tail.rotation.y = Math.PI / 2; const ts = k.add(fin([[2.5, 1.1], [0.12, 1.1], [0.2, 2], [2, 2]], acc, 0.2), 0, 2.8, -2.6, g); ts.rotation.y = Math.PI / 2;
    for (const q of [-1, 1]) { const n = k.sign(1.7, 1, (c, W, H) => k.letters(c, num, W / 2, H * 0.55, H * 0.9, { fill: '#101c48' }), 0, 0, 0, q * Math.PI / 2, false); g.add(n); n.position.set(q * 1.0, 2.15, -1.6); }
  };
  jet(3.4, -17.6, 1.25, RED, YELLOW, '11', 1.1); jet(15, -19, 1.05, '#1f5fe0', WHITE, '07', 1.1); jet(27, -18, 0.8, YELLOW, RED, '62', 1.1); jet(-31, -16.5, 1.7, '#1f5fe0', YELLOW, '34', 1.1); jet(21, -28, 1.2, RED, WHITE, '21', 1);
  yield;
  // Flight-deck tractor and some bombs, repainted as pencils.
  k.box(2.6, 0.8, 1.6, toon(YELLOW), -20.4, 0.75, -8.8); k.box(0.9, 0.7, 1.4, toon(YELLOW), -21.2, 1.4, -8.8); for (const [a, b] of [[-21.3, -8], [-19.5, -8]]) k.cyl(0.42, 0.42, 0.3, toon('#101c48'), a, 0.42, b).rotation.x = Math.PI / 2;

  yield;
  // Flyover: three jets, three colours of smoke.
  const N = 26, wing = k.live(k.add(new THREE.Group())), smoke = [WHITE, RED, '#2f7bff'].map((c) => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), glow(c, { fog: false }), N); m.frustumCulled = false; k.group.add(m); return m; }), o = new THREE.Object3D();
  for (const [x, y] of [[0, 0], [-5, -3], [-5, 3]]) { const j = k.add(new THREE.Group(), x, y, 0, wing); k.add(new THREE.Mesh(new THREE.ConeGeometry(0.5, 5, 10), lam('#101c48')), 0, 0, 0, j).rotation.z = -Math.PI / 2; const w = k.add(new THREE.Mesh(new THREE.ConeGeometry(2, 2.6, 3), lam('#101c48')), -0.8, 0, 0, j); w.rotation.z = -Math.PI / 2; w.scale.z = 0.12; }
  k.tick((t, dt, hype, fx) => { const c = t % 20, x = -110 + c * 34, y = 21 + Math.sin(c * 0.6) * 2.5; wing.visible = c < 8; wing.position.set(x, y, -74); if (c < dt * 1.5 && fx) fx.rumble(); smoke.forEach((m, i) => { for (let j = 0; j < N; j++) { const back = 5 + j * 3.1 + (i ? 5 : 0), px = x - back; o.position.set(px, 21 + Math.sin((c - back / 34) * 0.6) * 2.5 + [0, -3, 3][i], -74); o.scale.setScalar(c - back / 34 < 0 || c > 12 ? 0.0001 : (0.5 + j * 0.075) * Math.max(0.01, 1 - Math.max(0, c - 8) / 4)); o.updateMatrix(); m.setMatrixAt(j, o.matrix); } m.instanceMatrix.needsUpdate = true; }); });

  yield;
  makeCrowd(k, [...row(k, 40, -16.5, 16.5, -9.5), ...row(k, 40, -16.5, 16.5, -10.5, { y: 0.4 }), ...row(k, 38, -16.5, 16.5, -11.5, { y: 0.8 }), ...row(k, 6, -6.5 + IX, 5 + IX, IZ + 3.2, { y: 7.25 }), ...row(k, 5, IX - 5.6, IX + 2.8, IZ + 3, { y: 10.65 }), ...row(k, 7, 18, 27, -10)], { tint: ['#3f6fb8', '#ffffff'], rim: '#ffffff' });
  k.box(35, 0.8, 1.9, lam('#1c3a78'), 0, 0.35, -11.1);
  return {
    kit: k, sun: [-10, 17, 9], sunColor: '#fff3d0', sunPower: 3, hemi: ['#bff0ff', '#3a6fd0', 1.5], fog: ['#86d2ec', 90, 330],
    rim: ['#fff2b0', '#7fe9ff'], grade: { sat: 1.18, shadow: [0.88, 0.95, 1.14], light: [1.02, 1.01, 0.98], bloom: 0.1, vig: 0.5 },
  };
}
