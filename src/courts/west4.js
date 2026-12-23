// The Cage at West 4th, last warm Saturday of October. Crimson trees, bottle-green court, brick on fire.
import * as THREE from 'three';
import { Kit, lam, glow, SIGN } from '../kit.js';
import { canvasTex, toon } from '../toon.js';
import { makeCrowd, row } from '../crowd.js';

const RED = '#e3262e', GREEN = '#0f7a4c', CREAM = '#fff2d2', AMBER = '#ffb02e';

export function* build() {
  const k = new Kit(53);
  yield k;
  yield k.sky([[0, '#ffe9b0'], [16, '#ffd08a'], [36, '#8fd6c6'], [70, '#2fb0c0'], [140, '#157f9e']], (c, half) => {
    for (const [x, y, w] of [[-130, 40, 110], [-50, 56, 80], [40, 48, 100], [140, 44, 120], [-190, 60, 90], [100, 78, 60]]) k.cloud(c, x, -y, w, ['#f08a5a', '#ffc27a', '#fff0c8', '#ffffff'], 0.14, -0.14);
    k.streaks(c, 20, half, 30, 100, ['rgba(255,250,220,.6)', 'rgba(255,190,130,.5)']);
  });
  const walk = canvasTex(512, 512, (c) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = k.r(-8, 8); c.fillStyle = `rgb(${214 + v},${172 + v},${140 + v})`; c.fillRect(i * 128, j * 128, 126, 126); } for (let i = 0; i < 90; i++) { c.fillStyle = k.pick(['#d8322a', '#ff8a2a', '#ffc13a', '#a51f33']); c.beginPath(); c.ellipse(k.r(0, 512), k.r(0, 512), 7, 3.4, k.r(0, 3), 0, 7); c.fill(); } }, { repeat: [22, 16] });
  k.ground(lam('#ffffff', { map: walk }), 160, 120, -0.03, 0);

  yield* k.floor({
    base: '#084a35', key: RED, keyInk: '#ff5a4a', line: CREAM, grain: 1.5,
    mural: (c) => {          // The Cage: one enormous chain-link diamond pattern, ribs interlocking
      c.fillStyle = GREEN; c.fillRect(-17, -9.5, 34, 19);
      const S = 4.3; for (const [col, w, off] of [['#07402e', 0.95, 0.22], ['#1c9a62', 0.72, 0]]) { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; for (let i = -6; i < 8; i++) for (const s of [-1, 1]) { c.beginPath(); for (let j = -4; j <= 5; j++) c.lineTo((i + (j % 2 ? 0.5 * s : 0)) * S * 1.35 + off, j * S * 0.62 + off); c.stroke(); } }
      c.fillStyle = '#35c07e'; for (let i = -6; i < 8; i++) for (let j = -4; j <= 5; j++) { c.beginPath(); c.arc((i + (j % 2 ? 0.5 : 0)) * S * 1.35, j * S * 0.62, 0.26, 0, 7); c.fill(); }
    },
    logo: (c) => { c.fillStyle = CREAM; c.beginPath(); c.arc(0, 0, 2.7, 0, 7); c.fill(); c.fillStyle = RED; c.beginPath(); c.arc(0, 0, 2.42, 0, 7); c.fill(); k.letters(c, 'W4', 0, 0.12, 2.2, { fill: CREAM, ink: '#5a0d20', drop: '#5a0d20' }); },
    over: (c) => {          // tree and fence shade raking across the paint, plus leaves
      c.fillStyle = 'rgba(16,10,64,.3)'; for (const x of [-15, -8.5, -1, 6, 13]) for (let i = 0; i < 40; i++) { const a = k.r(0, 6.3), q = Math.sqrt(k.rand()) * 3; c.beginPath(); c.ellipse(x + Math.cos(a) * q * 1.15 - 1.5, -5.4 + Math.sin(a) * q, k.r(0.2, 0.55), k.r(0.12, 0.3), k.r(0, 3), 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(16,10,64,.13)'; c.lineWidth = 0.045; for (let x = -26; x < 26; x += 0.52) { c.beginPath(); c.moveTo(x, -9.5); c.lineTo(x + 4.6, -3.4); c.moveTo(x + 4.6, -9.5); c.lineTo(x - 0.6, -3.4); c.stroke(); }
      for (let i = 0; i < 150; i++) { c.fillStyle = k.pick([RED, '#ff8a2a', '#ffc13a', '#b5222f']); c.beginPath(); c.ellipse(k.r(-17, 17), k.r(-9.5, 9.5) * (k.rand() < 0.5 ? 1 : 0.98), 0.13, 0.06, k.r(0, 3), 0, 7); c.fill(); }
    },
  });
  k.hoops({ pole: '#0c5a3a', mark: RED, board: CREAM });

  yield;
  // The Cage itself.
  k.fence(-16.6, -9.1, 16.6, -9.1, 5.4, '#ffe0a8'); k.fence(-16.6, -9.1, -16.6, 9, 5.4, '#ffe0a8'); k.fence(16.6, -9.1, 16.6, 9, 5.4, '#ffe0a8');
  k.sign(7.6, 1.5, (c, W, H) => {
    c.fillStyle = '#101114'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.fillRect(0, 14, W, 5); c.font = `700 ${H * 0.44}px "Helvetica Neue", Helvetica, Arial, sans-serif`; c.textBaseline = 'middle'; c.fillText('W 4 St', 30, H * 0.58);
    [['A', '#0039a6'], ['C', '#0039a6'], ['E', '#0039a6'], ['B', '#ff6319'], ['D', '#ff6319'], ['F', '#ff6319']].forEach(([t, col], i) => { c.fillStyle = col; c.beginPath(); c.arc(W * 0.42 + i * 90, H * 0.57, 40, 0, 7); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 ${H * 0.31}px "Helvetica Neue", Helvetica, Arial, sans-serif`; c.fillText(t, W * 0.42 + i * 90, H * 0.59); });
  }, -7.4, 4.5, -8.98);
  k.sign(6.4, 1.1, (c, W, H) => { c.fillStyle = RED; c.fillRect(0, 0, W, H); k.letters(c, 'NO EASY BUCKETS', W / 2, H * 0.55, H * 0.6, { fill: CREAM, max: W * 0.9 }); }, 7.6, 4.5, -8.98);

  yield;
  // Hero: the wall. Five storeys of hand, one ball.
  const WX = 1, WZ = -27.6, WW = 25, WH = 21;
  k.box(WW, WH, 12, lam('#9c3a34'), WX, WH / 2, WZ - 6.1); k.box(WW + 0.8, 0.9, 12.8, lam('#5a1a2a'), WX, WH + 0.3, WZ - 6);
  k.sign(WW, WH, (c, W, H) => {
    const u = W / 25; c.fillStyle = '#1596a0'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#0c6f80'; for (let i = 0; i < 18; i++) { c.beginPath(); c.moveTo(W * 0.46, H * 0.66); c.arc(W * 0.46, H * 0.66, W, i * 0.349, i * 0.349 + 0.175); c.fill(); }
    c.save(); c.translate(W * 0.46, H * 0.66); c.scale(u, u); c.lineCap = c.lineJoin = 'round';
    const ink = '#1a0d2c'; c.fillStyle = ink; c.beginPath(); c.arc(0.5, 0.6, 6.6, 0, 7); c.fill(); c.fillStyle = '#ff7a1f'; c.beginPath(); c.arc(0, 0, 6.2, 0, 7); c.fill();
    c.save(); c.clip(); c.fillStyle = '#ffa53a'; c.beginPath(); c.arc(-1.6, -1.8, 5.2, 0, 7); c.fill(); c.strokeStyle = ink; c.lineWidth = 0.38; for (const f of [() => { c.moveTo(-7, 1.4); c.quadraticCurveTo(0, 3.4, 7, 0.4); }, () => { c.moveTo(-1, -7); c.quadraticCurveTo(1.6, 0, -0.6, 7); }, () => c.arc(-8.6, 1.2, 6, -1.4, 1.4), () => c.arc(8.4, 0.2, 5.6, 1.8, 4.5)]) { c.beginPath(); f(); c.stroke(); } c.restore();
    // hand: forearm down from the top corner, fingers wrapped over the front
    const limbs = [[[[13, -13.5], [6, -7.2]], 4.6], [[[6, -7.2], [2.8, -5]], 5.4], [[[1.6, -6], [-2.6, -4.4], [-4.4, -0.4]], 1.75], [[[2.6, -5], [-0.6, -2.6], [-1.6, 1.4]], 1.85], [[[3.8, -4], [2, -1.2], [1.4, 2.2]], 1.8], [[[5, -3.6], [4.6, -0.6], [4.3, 1.8]], 1.55], [[[1.4, -7], [-3, -7.4], [-5.6, -5.2]], 1.8]];
    for (const [col, g, o] of [[ink, 0.85, 0.12], ['#7a3c26', 0, 0], ['#a4552f', -0.75, -0.22]]) { c.strokeStyle = col; for (const [pts, w] of limbs) { c.lineWidth = Math.max(0.3, w + g); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x + o, y + o) : c.moveTo(x + o, y + o))); c.stroke(); } }
    c.fillStyle = '#ffd9b8'; for (const [x, y] of [[-4.5, -0.1], [-1.6, 1.7], [1.4, 2.5], [4.3, 2.1]]) { c.beginPath(); c.ellipse(x, y, 0.5, 0.62, 0, 0, 7); c.fill(); }
    c.strokeStyle = CREAM; c.lineWidth = 1.5; c.beginPath(); c.moveTo(7, -12); c.lineTo(11.4, -7.6); c.stroke(); c.strokeStyle = RED; c.lineWidth = 0.5; c.beginPath(); c.moveTo(7, -12); c.lineTo(11.4, -7.6); c.stroke(); c.restore();
    k.letters(c, 'HOLD', W * 0.17, H * 0.16, H * 0.17, { fill: CREAM, ink, drop: RED, max: W * 0.3 }); k.letters(c, 'COURT', W * 0.2, H * 0.32, H * 0.17, { fill: AMBER, ink, drop: RED, max: W * 0.36 });
    for (let y = 0; y < H; y += 9) { c.fillStyle = `rgba(20,8,40,${y % 18 ? 0.05 : 0.1})`; c.fillRect(0, y, W, 2); } for (let i = 0; i < 900; i++) { c.fillStyle = 'rgba(255,240,210,.09)'; c.fillRect(k.r(0, W), Math.floor(k.r(0, H / 9)) * 9, 24, 8); }
  }, WX, WH / 2, WZ, 0, false);
  const wallSign = k.group.children.at(-1); wallSign.material.transparent = false; wallSign.material.depthWrite = true; wallSign.material.emissive.set('#ffffff'); wallSign.material.emissiveMap = wallSign.material.map; wallSign.material.emissiveIntensity = 0.28;
  yield wallSign.material.map;

  // Sixth Avenue: brick rows with shops and fire escapes.
  k.ground(lam('#5b4a66'), 160, 11, -0.01, -19.4); for (let x = -60; x < 60; x += 6) k.ground(lam(CREAM), 2.8, 0.2, 0, -19.4, x); k.box(160, 0.16, 0.4, lam('#f0c9a0'), 0, 0.06, -13.8); k.box(160, 0.16, 5, lam('#e0b48e'), 0, 0.06, -26);
  const looks = [];
  for (const [wall, trim, glass] of [['#c23c2c', CREAM, '#3a2a56'], ['#8f2437', '#ffcf8f', '#33244e'], ['#e07a3a', '#fff0cf', '#4a2a50'], ['#d1503c', CREAM, '#38284f'], ['#f0b25a', '#8a2a3a', '#42284e']]) {
    looks.push(yield* k.facade({ wall, trim, glass, brick: true, lit: ['#ffe9a0'], litP: 0.1, power: 0.8 }));
  }
  const shops = [['PIZZA', RED], ['RECORDS', '#1b3fa8'], ['BODEGA', AMBER], ['BAGELS', '#0f7d86'], ['COFFEE', '#7a2440'], ['BOOKS', '#0d6b45'], ['SHOE REPAIR', '#1b3fa8'], ['TATTOO', '#1a0d2c'], ['PIZZA', RED]];
  const lots = [[-64, 13], [-51, 12.5], [-38.5, 14], [-24.5, 12.7], [13.7, 13], [26.7, 14.4], [41.1, 13], [54.1, 13]];
  for (const [i, [x, w]] of lots.entries()) {
    yield;
    const h = 15 + ((i * 5) % 4) * 3.4, mx = x + w / 2, [name, col] = shops[i];
    k.building(w - 0.2, h, 12, looks[i % 5], mx, 0, -34, '#5a1a2a'); k.box(w, 0.5, 0.9, lam(CREAM), mx, h - 0.4, -27.8); for (let q = -w / 2 + 0.8; q < w / 2; q += 1.3) k.box(0.4, 0.7, 0.5, lam(CREAM), mx + q, h - 1, -27.8);
    k.box(w - 1, 3.2, 0.3, lam('#2a1a40'), mx, 1.7, -27.95); for (const q of [-0.27, 0.27]) k.box(w * 0.36, 2.2, 0.1, glow('#ffdf9a', { power: 1.15 }), mx + q * w, 1.6, -27.76);
    k.box(w - 0.8, 1.4, 0.4, lam(col), mx, 4, -27.7); k.sign(w - 1.4, 1.2, (c, W, H) => k.letters(c, name, W / 2, H * 0.56, H * 0.82, { fill: col === AMBER ? '#2a1a40' : CREAM, max: W * 0.92 }), mx, 4, -27.46);
    const awn = k.box(w - 0.8, 0.1, 1.7, lam('#ffffff', { map: canvasTex(256, 16, (c) => { for (let q = 0; q < 16; q++) { c.fillStyle = q % 2 ? col : CREAM; c.fillRect(q * 16, 0, 16, 16); } }) }), mx, 3.1, -26.9); awn.rotation.x = 0.3;
    if (i % 2 === 0) { const iron = lam('#2a1a40'); for (let y = 6.4; y < h - 2; y += 3.4) { k.box(5.4, 0.12, 1.2, iron, mx, y, -27.3); for (const yy of [0.5, 0.95]) k.box(5.4, 0.07, 0.07, iron, mx, y + yy, -26.7); for (let b = -2.6; b <= 2.7; b += 0.65) k.box(0.06, 0.95, 0.06, iron, mx + b, y + 0.5, -26.7); if (y < h - 5.4) k.bar([mx - 1.8, y, -27], [mx + 1.8, y + 3.4, -27], 0.08, iron); } }
  }

  yield;
  // Traffic: checker cabs and a delivery truck.
  const shape = (pts, d) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 }); g.translate(0, 0, -d / 2); return g; };
  const bodyG = shape([[-2.4, 0.4], [2.35, 0.4], [2.4, 0.95], [1.35, 1.15], [0.75, 1.72], [-1.15, 1.72], [-1.75, 1.18], [-2.4, 1.08]], 1.75), glassG = shape([[1.12, 1.14], [0.66, 1.6], [-1.05, 1.6], [-1.5, 1.16]], 1.8);
  const cab = (z, v, off, color) => {
    const g = k.live(k.add(new THREE.Group(), 0, 0, z)); g.rotation.y = v < 0 ? Math.PI : 0; k.add(new THREE.Mesh(bodyG, toon(color)), 0, 0, 0, g); k.add(new THREE.Mesh(glassG, toon('#2a1a40')), 0, 0, 0, g); k.box(0.12, 0.7, 1.86, toon(color), -0.25, 1.36, 0, g);
    if (color === '#ffc21c') { k.box(0.7, 0.26, 0.4, glow('#fff6cf', { power: 1.6 }), -0.2, 1.94, 0, g); for (let i = 0; i < 12; i++) k.box(0.19, 0.14, 1.95, toon(i % 2 ? '#1a0d2c' : '#fff'), -2 + i * 0.36, 0.86, 0, g); }
    k.box(0.1, 0.2, 1.5, glow('#fff3c0', { power: 2 }), 2.46, 0.76, 0, g); k.box(0.1, 0.18, 1.5, glow(RED, { power: 1.6 }), -2.46, 0.84, 0, g); for (const x of [-1.5, 1.5]) for (const s of [-0.92, 0.92]) k.cyl(0.38, 0.38, 0.22, toon('#1a0d2c'), x, 0.38, s, g).rotation.x = Math.PI / 2;
    k.tick((t) => { g.position.x = ((t * v + off) % 130 + 130) % 130 - 65; });
  };
  cab(-16.8, 9, 0, '#ffc21c'); cab(-16.8, 9, 42, '#ffc21c'); cab(-16.8, 9, 88, RED); cab(-21.8, -7.5, 20, '#ffc21c'); cab(-21.8, -7.5, 75, '#1b8fa0'); cab(-21.8, -7.5, 104, '#ffc21c');

  const maples = [k.leaves(['#7a1030', '#c81f2e', '#f0462a', '#ff8a3a']), k.leaves(['#a83018', '#ee6a1c', '#ff9d2a', '#ffd35a'])];
  for (const [x, h, m] of [[-22, 9, 0], [-15.4, 8, 1], [-10, 7, 0], [13.4, 7.4, 1], [18.6, 9, 0], [25, 8.4, 1], [-30, 9.4, 1], [33, 9.6, 0]]) k.tree(x, -13.2, h, maples[m]);
  yield;
  // Leaves coming down.
  const N = 90, fall = new THREE.InstancedMesh(new THREE.CircleGeometry(0.085, 5).scale(1.5, 0.8, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N), o = new THREE.Object3D(), tone = new THREE.Color(), fl = Array.from({ length: N }, () => [k.r(-20, 20), k.r(0, 9), k.r(-13, 1), k.r(0, 6), k.r(0.5, 1.1)]);
  fl.forEach((_, i) => fall.setColorAt(i, tone.set(k.pick([RED, '#ff8a2a', '#ffc13a', '#c81f2e'])))); fall.frustumCulled = false; k.group.add(fall);
  k.tick((t) => { fl.forEach(([x, y, z, p, v], i) => { const h = 9 - ((t * v + y) % 9); o.position.set(x + Math.sin(t * 0.9 + p) * 0.9 - (9 - h) * 0.25, h, z); o.rotation.set(t * 2 + p, t * 1.4, p); o.updateMatrix(); fall.setMatrixAt(i, o.matrix); }); fall.instanceMatrix.needsUpdate = true; });

  yield;
  // Subway stairs with the green globes.
  const green = toon('#0c5a3a'); for (const dx of [0, 3.4]) { k.cyl(0.1, 0.12, 2.8, green, 19.2 + dx, 1.4, -10.4); k.add(new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), glow('#5cffa0', { power: 1.8 })), 19.2 + dx, 3.1, -10.4); }
  for (let i = 0; i < 9; i++) k.box(0.07, 1, 0.07, green, 19.2 + i * 0.425, 0.5, -10.4); k.bar([19.2, 1.05, -10.4], [22.6, 1.05, -10.4], 0.06, green);
  k.lamp(0, 7, -16, AMBER, 40, 20);
  yield;
  makeCrowd(k, [...row(k, 42, -16.4, 16.4, -9.9), ...row(k, 42, -16.4, 16.4, -10.8, { y: 0.4 }), ...row(k, 36, -16, 16, -11.8, { y: 0.8 }), ...row(k, 7, -27, -18, -10), ...row(k, 5, 18, 26, -11.8)], { tint: ['#a84a4a', '#fff0cc'], rim: '#ffd98a' });
  k.box(34, 0.8, 1.9, lam('#7a2a3a'), 0, 0.35, -11.4);
  return {
    kit: k, sun: [13, 12, 9], sunColor: '#ffd48a', sunPower: 3.7, hemi: ['#c8f0e4', '#d8704a', 1.9], fog: ['#ffd9a0', 70, 280],
    rim: ['#ffd36a', '#57e0d8'], grade: { sat: 1.14, shadow: [0.98, 0.9, 1.14], light: [1.04, 1.01, 0.93], bloom: 0.13 },
  };
}
