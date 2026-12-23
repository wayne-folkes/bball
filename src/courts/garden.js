// The Botanical Garden, first warm Sunday of spring. The glasshouse is open, the cherries are out, and the court is one giant orchid.
import * as THREE from 'three';
import { Kit, lam, glow } from '../kit.js';
import { canvasTex, toon } from '../toon.js';
import { makeCrowd, row } from '../crowd.js';

const PLUM = '#3b1f78', ORCHID = '#b04ad0', PINK = '#ff7fb8', POLLEN = '#f7b52c', CREAM = '#fff4e2', LEAF = '#3f9a4c';

export function* build() {
  const k = new Kit(41);
  yield k;
  yield k.sky([[0, '#fff0d2'], [12, '#dcefe6'], [34, '#a4dbea'], [70, '#69b8e6'], [140, '#3f86d0']], (c, half) => {
    k.streaks(c, 18, half, 44, 120, ['rgba(255,255,255,.4)']);
    for (const [x, y, w] of [[-150, 20, 110], [-74, 34, 80], [62, 30, 96], [160, 22, 110], [10, 62, 60]]) k.cloud(c, x, -y, w, ['#a9cfe4', '#cfe6ee', '#f3f4ee', '#ffffff'], 0.14, -0.16);
    for (const [col, lo, hi] of [['#9ccfae', 9, 15], ['#6fb48a', 5, 10]]) { c.fillStyle = col; for (let x = -half; x < half; x += 5) { const h = k.r(lo, hi); c.beginPath(); c.arc(x, -h + 6, k.r(5, 8), 0, 7); c.fill(); c.fillRect(x - 4, -h + 6, 9, h + 8); } }
  });
  const lawn = canvasTex(512, 512, (c) => { c.fillStyle = '#5fae4e'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { c.fillStyle = k.pick(['#4f9c45', '#74c058', '#8bd066', '#458f42']); c.fillRect(k.r(0, 512), k.r(0, 512), 2, k.r(4, 10)); } for (let i = 0; i < 50; i++) { c.fillStyle = k.pick(['#fff', '#ffc4dc']); c.beginPath(); c.arc(k.r(0, 512), k.r(0, 512), 2.6, 0, 7); c.fill(); } }, { repeat: [24, 16] });
  k.ground(lam('#ffffff', { map: lawn }), 200, 120, -0.05, -20);
  const gravel = canvasTex(256, 256, (c) => { c.fillStyle = '#e6cfae'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { c.fillStyle = k.pick(['#d6bb96', '#f3e0c4', '#cdb08c']); c.beginPath(); c.arc(k.r(0, 256), k.r(0, 256), k.r(1, 3), 0, 7); c.fill(); } }, { repeat: [14, 8] });
  k.ground(lam('#ffffff', { map: gravel }), 58, 33, -0.03, 3.2);
  k.ground(lam('#e6cfae'), 90, 3.4, -0.035, -26.4);

  yield;
  // One petal, pointing along +x from the origin.
  const petal = (c, L, W, tip = 0.1) => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * 0.25, -W * 1.15, L * 0.8, -W * 1.1, L, -tip); c.quadraticCurveTo(L * 1.03, 0, L, tip); c.bezierCurveTo(L * 0.8, W * 1.1, L * 0.25, W * 1.15, 0, 0); c.fill(); };
  yield* k.floor({
    base: '#2c175e', key: '#d8901c', keyInk: '#7a3a12', line: CREAM, grain: 0.8,
    mural: (c) => {          // one orchid, sideline to sideline, its lip and spots drawn as if through a loupe
      c.fillStyle = PLUM; c.fillRect(-17, -9.5, 34, 19);
      for (let i = 0; i < 14; i++) { c.save(); c.translate((i % 7 - 3) * 5.4 + (i > 6 ? 2.4 : 0), i > 6 ? 9 : -9); c.rotate((i > 6 ? -1 : 1) * (0.7 + (i % 3) * 0.35)); c.fillStyle = i % 2 ? '#2b5a4a' : '#23496a'; petal(c, 5.4, 1.1); c.strokeStyle = PLUM; c.lineWidth = 0.09; c.beginPath(); c.moveTo(0, 0); c.lineTo(5, 0); c.stroke(); c.restore(); }
      const five = [[0.32, 13.6, 3.9], [Math.PI - 0.32, 13.6, 3.9], [-0.5, 11.6, 2.9], [Math.PI + 0.5, 11.6, 2.9]];
      for (const [a, L, W] of five) { c.save(); c.rotate(a); c.fillStyle = '#1c0d44'; petal(c, L + 0.5, W + 0.45); c.fillStyle = '#7a32b4'; petal(c, L, W); c.fillStyle = '#9644c4'; petal(c, L * 0.93, W * 0.72); c.fillStyle = '#ac58d2'; petal(c, L * 0.84, W * 0.36);
        c.strokeStyle = 'rgba(70,20,120,.55)'; c.lineWidth = 0.07; for (let q = -4; q <= 4; q++) { c.beginPath(); c.moveTo(1, 0); c.quadraticCurveTo(L * 0.5, q * W * 0.24, L * 0.93, q * W * 0.09); c.stroke(); }
        for (let q = 0; q < 26; q++) { c.fillStyle = 'rgba(82,16,112,.6)'; c.beginPath(); const x = k.r(2.6, L * 0.6); c.ellipse(x, k.r(-0.5, 0.5) * W * Math.sin(x / L * 3.1), 0.16, 0.1, 0, 0, 7); c.fill(); } c.restore(); }
    },
    logo: (c) => {
      c.fillStyle = '#1c0d44'; c.beginPath(); c.arc(0, 0, 3.05, 0, 7); c.fill();
      for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4 + 0.39); c.fillStyle = i % 2 ? '#e0559c' : PINK; petal(c, 2.85, 0.72); c.fillStyle = 'rgba(255,240,250,.35)'; petal(c, 2.4, 0.28); c.restore(); }
      c.fillStyle = '#7a3a12'; c.beginPath(); c.arc(0, 0, 1.06, 0, 7); c.fill(); c.fillStyle = POLLEN; c.beginPath(); c.arc(0, 0, 0.92, 0, 7); c.fill(); c.strokeStyle = '#7a3a12'; c.lineWidth = 0.08; for (const f of [() => { c.moveTo(-0.92, 0); c.lineTo(0.92, 0); }, () => { c.moveTo(0, -0.92); c.lineTo(0, 0.92); }, () => c.arc(-1.05, 0, 0.72, -0.95, 0.95), () => c.arc(1.05, 0, 0.72, 2.19, 4.09)]) { c.beginPath(); f(); c.stroke(); }
    },
    over: (c) => { for (let i = 0; i < 170; i++) { c.fillStyle = k.pick(['#ffd7e6', '#ffb3cf', '#fff0f5']); c.beginPath(); c.ellipse(k.r(-17, 17), k.r(-9.5, 9.5), 0.12, 0.07, k.r(0, 3), 0, 7); c.fill(); } },
  });
  k.hoops({ pole: '#2f7a48', mark: '#c23a86', board: CREAM });

  yield;
  // Clipped box hedge, with the plants politely labelled.
  const box = canvasTex(256, 64, (c) => { c.fillStyle = '#2c6b38'; c.fillRect(0, 0, 256, 64); for (let i = 0; i < 900; i++) { c.fillStyle = k.pick(['#245c31', '#3a8444', '#4c9a50', '#5fae58']); c.beginPath(); c.ellipse(k.r(0, 256), k.r(0, 64), 4, 2.2, k.r(0, 3), 0, 7); c.fill(); } });
  for (let x = -15.75; x < 17; x += 3.5) k.box(3.46, 0.92, 0.7, lam('#ffffff', { map: box }), x, 0.46, -8.95);
  ['NO PICKING. ROLLING OK.', 'KEEP OFF THE GLASS', 'SWISHUS NOTHINGBUTNETICA', 'BLOOMS IN THE FOURTH'].forEach((t, i) => { k.box(6.7, 0.66, 0.08, lam('#1f5a3a'), -12.6 + i * 8.4, 0.52, -8.56); k.sign(6.5, 0.56, (c, W, H) => k.letters(c, t, W / 2, H * 0.56, H * 0.62, { fill: i % 2 ? '#ffd75e' : CREAM, max: W * 0.95 }), -12.6 + i * 8.4, 0.52, -8.51, 0, false); });

  yield;
  // Tulips and friends in ribbons: one draw call for all of them.
  const HUES = ['#ff4f7e', '#ffd23f', '#ffffff', '#ff8a3c', '#a24fe0', '#ff9ccb'], beds = [];
  const bed = (x1, x2, z1, z2, n, cols, y = 0) => { for (let i = 0; i < n; i++) { const u = k.rand(), v = k.rand(), wave = Math.sin(u * 9 + z1) * 0.16; beds.push([x1 + (x2 - x1) * u, y, z1 + (z2 - z1) * v, cols[Math.min(cols.length - 1, Math.max(0, Math.floor((v + wave) * cols.length)))], k.r(0.8, 1.3)]); } };
  bed(-29, -18.6, -12.6, -8.4, 420, ['#a24fe0', '#ffffff', '#ff4f7e', '#ffd23f']); bed(18.6, 29, -12.6, -8.4, 420, ['#ff8a3c', '#ffd23f', '#ffffff', '#ff4f7e']);
  bed(-40, -13, -24.4, -22, 640, ['#ffd23f', '#ff8a3c', '#ff4f7e']); bed(13, 40, -24.4, -22, 640, ['#ff9ccb', '#ffffff', '#a24fe0']); for (const s of [-1, 1]) for (const x of [20, 34]) bed(s * x - 4.5, s * x + 4.5, -30.4, -28.6, 240, HUES.slice(0, 3));
  const stems = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.42, 5).translate(0, 0.21, 0), lam(LEAF), beds.length), cups = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 7, 5).scale(1, 1.25, 1).translate(0, 0.5, 0), lam('#ffffff', { emissive: '#3a2030' }), beds.length), o = new THREE.Object3D(), tone = new THREE.Color();
  beds.forEach(([x, y, z, col, s], i) => { o.position.set(x, y, z); o.rotation.set(k.r(-0.15, 0.15), 0, k.r(-0.15, 0.15)); o.scale.setScalar(s); o.updateMatrix(); stems.setMatrixAt(i, o.matrix); cups.setMatrixAt(i, o.matrix); cups.setColorAt(i, tone.set(col)); }); stems.frustumCulled = cups.frustumCulled = false; k.group.add(stems, cups);
  for (const [x, z, w, d] of [[-23.8, -10.5, 10.8, 4.6], [23.8, -10.5, 10.8, 4.6], [-26.5, -23.2, 27.4, 2.8], [26.5, -23.2, 27.4, 2.8]]) k.ground(lam('#5a3a34'), w, d, -0.02, z, x);

  yield;
  // The lily pool, dead still, with the big Victoria pads.
  const rimS = lam('#e9e2d0'), pool = [24.4, 7], PZ = -17.4; k.ground(lam('#2f7f8c'), pool[0], pool[1], -0.02, PZ, 0, { gloss: 0.5, puddle: 0.75, rough: 0.35 });
  for (const s of [-1, 1]) { k.box(pool[0] + 1, 0.34, 0.5, rimS, 0, 0.12, PZ + s * (pool[1] / 2 + 0.2)); k.box(0.5, 0.34, pool[1] + 0.8, rimS, s * (pool[0] / 2 + 0.2), 0.12, PZ); }
  const pad = lam('#4faa55'), padRim = lam('#8a4a72'), padTop = lam('#79c766'), white = lam('#fff2f8', { emissive: '#40202e' }), blush = lam('#ff86ba', { emissive: '#4a1830' });
  for (const [x, z, r] of [[-10.4, -15.6, 0.95], [-8, -18.8, 1.25], [-5.4, -16, 0.8], [-3.9, -19.4, 0.95], [0, -15.6, 1.2], [0.4, -19.4, 0.9], [4.2, -15.8, 0.95], [5.8, -18.6, 1], [8, -19.2, 1.2], [10.6, -16.4, 0.9], [-11, -19.6, 0.7], [11.2, -19.8, 0.7]]) {
    k.cyl(r, r * 0.95, 0.12, padRim, x, 0.06, z, undefined, 22); k.cyl(r * 0.93, r * 0.93, 0.05, r > 0.95 ? padTop : pad, x, 0.12, z, undefined, 22);
    if (r < 0.98) for (const [n, R, up, m] of [[8, 0.42, 0.55, white], [8, 0.3, 0.95, blush], [5, 0.12, 1.3, lam(POLLEN)]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R, q = k.add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 5), m), x + Math.cos(a) * R, 0.2 + up * 0.26, z + Math.sin(a) * R); q.scale.set(0.55, 0.4, 1.7); q.rotation.set(-up * 0.9, Math.PI / 2 - a, 0, 'YXZ'); }
  }
  for (const s of [-1, 1]) { const x = s * 2.2, jet = k.live(k.add(new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 5, 4), glow('#eafcff', { power: 1.15 }), 60))); jet.frustumCulled = false; k.cyl(0.16, 0.22, 0.5, rimS, x, 0.2, PZ); k.tick((t) => { for (let i = 0; i < 60; i++) { const u = (t * 0.7 + i / 60 * 5) % 1, a = i % 6 * 1.047, v = u * 1.15; o.position.set(x + Math.cos(a) * v * 1.1, 0.4 + v * 4.6 - v * v * 4.4, PZ + Math.sin(a) * v * 1.1); o.rotation.set(0, 0, 0); o.scale.setScalar(1.2 - u * 0.5); o.updateMatrix(); jet.setMatrixAt(i, o.matrix); } jet.instanceMatrix.needsUpdate = true; }); }

  yield;
  // Hero: the glasshouse. A palm dome in the middle, wings either side, corner pavilions at the ends.
  const iron = lam('#fbf7ec'), HZ = -36, stone = lam('#e3d6bd');
  const glazing = canvasTex(512, 512, (c) => {          // panes, with the jungle pressing up behind them
    const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#d9f3ee'); g.addColorStop(0.5, '#9fd6c6'); g.addColorStop(1, '#4f9a78'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) { const x = k.r(0, 512), y = k.r(170, 540), L = k.r(50, 130); c.strokeStyle = k.pick(['rgba(34,110,70,.55)', 'rgba(60,150,84,.5)', 'rgba(20,86,66,.5)']); c.lineWidth = k.r(4, 12); c.lineCap = 'round'; for (const a of [-0.9, -0.35, 0.35, 0.9]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.sin(a) * L * 0.6, y - L * 0.8, x + Math.sin(a) * L, y - L * 0.35); c.stroke(); } }
    for (let i = 0; i < 26; i++) { c.fillStyle = k.pick(['#ff6fae', '#ffb347', '#d65ad0']); c.beginPath(); c.arc(k.r(0, 512), k.r(290, 500), k.r(5, 10), 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.3)'; for (const x of [40, 210, 380]) { c.beginPath(); c.moveTo(x, 512); c.lineTo(x + 170, 0); c.lineTo(x + 220, 0); c.lineTo(x + 50, 512); c.fill(); }
    c.fillStyle = '#fbf7ec'; for (let i = 0; i < 8; i++) c.fillRect(i * 64 - 3, 0, i % 4 ? 5 : 12, 512); for (let i = 0; i < 8; i++) c.fillRect(0, i * 64 - 2, 512, i % 4 ? 4 : 9);
  }); glazing.wrapS = glazing.wrapT = THREE.RepeatWrapping;
  const glass = lam('#ffffff', { map: glazing, emissive: '#ffffff', emissiveMap: glazing, emissiveIntensity: 0.22 });
  const tile = (m, u, v) => { const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v); return m; };
  // An arched hall lying along x.
  const hall = (x1, x2, z, w, wall, rise) => {
    const L = x2 - x1; k.box(L, 0.7, w + 0.3, stone, (x1 + x2) / 2, 0.35, z); tile(k.surf(1, 1, (u, v) => [x1 + L * u, 0.7 + (wall - 0.7) * v, z + w / 2], glass), L / 6, 0.75);
    tile(k.surf(1, 12, (u, v) => { const a = v * Math.PI / 2; return [x1 + L * u, wall + Math.sin(a) * rise, z + Math.cos(a) * w / 2]; }, glass), L / 6, 0.9); k.box(L, 0.24, 0.3, iron, (x1 + x2) / 2, wall, z + w / 2 + 0.05); k.box(L, 0.4, 0.5, iron, (x1 + x2) / 2, wall + rise, z);
    for (let x = x1; x <= x2 + 0.01; x += L / Math.round(L / 3)) { k.box(0.24, wall, 0.24, iron, x, wall / 2, z + w / 2 + 0.05); for (let j = 0, last = null; j <= 8; j++) { const a = j / 8 * Math.PI / 2, p = [x, wall + Math.sin(a) * rise, z + Math.cos(a) * w / 2 + 0.04]; if (last) k.bar(last, p, 0.1, iron); last = p; } }
  };
  // A round pavilion: drum, dome, lantern on top.
  const dome = (x, z, R, wall, rise) => {
    k.cyl(R + 0.4, R + 0.6, 0.8, stone, x, 0.4, z, undefined, 40); const n = Math.round(R * 2.6), curve = (v) => [Math.cos(v * 1.45) * R, wall + 0.9 + Math.sin(v * 1.45) * rise];
    tile(k.surf(40, 1, (u, v) => { const a = (u - 0.5) * 6.283; return [Math.sin(a) * R, 0.8 + (wall - 0.8) * v, Math.cos(a) * R]; }, glass, undefined, x, 0, z), Math.round(R), 0.9); tile(k.surf(40, 14, (u, v) => { const a = (u - 0.5) * 6.283, [r, y] = curve(v); return [Math.sin(a) * r, y, Math.cos(a) * r]; }, glass, undefined, x, 0, z), Math.round(R), 1.2);
    k.cyl(R + 0.35, R + 0.2, 0.9, iron, x, wall + 0.45, z, undefined, 40); k.cyl(R + 0.6, R + 0.6, 0.2, iron, x, wall + 0.95, z, undefined, 40);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283; if (Math.cos(a) < -0.2) continue; k.bar([x + Math.sin(a) * R, 0.8, z + Math.cos(a) * R], [x + Math.sin(a) * R, wall, z + Math.cos(a) * R], 0.14, iron); let last = null; for (let j = 0; j <= 9; j++) { const [r, y] = curve(j / 9), p = [x + Math.sin(a) * (r + 0.05), y, z + Math.cos(a) * (r + 0.05)]; if (last) k.bar(last, p, 0.1, iron); last = p; } }
    const [r, y] = curve(1), q = R * 0.24; k.cyl(q, q, q * 1.1, iron, x, y + q * 0.55, z, undefined, 16); k.add(new THREE.Mesh(new THREE.SphereGeometry(q, 16, 8, 0, 6.3, 0, 1.57), glass), x, y + q * 1.1, z); k.cyl(0.05, 0.16, q * 1.5, iron, x, y + q * 2.7, z, undefined, 8); return r;
  };
  hall(-31, -8, HZ, 8, 4.4, 3.2); hall(8, 31, HZ, 8, 4.4, 3.2);
  yield;
  dome(0, HZ, 9.6, 6.6, 8.4);
  yield;
  dome(-34, HZ, 5.6, 5, 4.6);
  yield;
  dome(34, HZ, 5.6, 5, 4.6);
  yield;
  // The front door, under its own little gable.
  k.box(5.4, 5, 3, iron, 0, 2.5, HZ + 9.6); k.box(3.6, 3.8, 0.1, lam('#2f7d60'), 0, 1.9, HZ + 11.12); for (const x of [-0.9, 0.9]) k.box(1.5, 3.2, 0.12, glass, x, 1.8, HZ + 11.16); k.sign(5, 0.9, (c, W, H) => k.letters(c, 'PALM COURT', W / 2, H * 0.56, H * 0.8, { fill: '#1f6b46', max: W * 0.94 }), 0, 4.45, HZ + 11.14, 0, false); const gab = k.cyl(0.01, 3.2, 1.6, iron, 0, 5.8, HZ + 9.6, undefined, 4); gab.rotation.y = Math.PI / 4;
  for (let i = 0; i < 4; i++) k.box(7 - i * 0.5, 0.2, 0.6, stone, 0, 0.7 - i * 0.2, HZ + 11.4 + i * 0.5);

  yield;
  // Cherries in bloom, topiary, and the older trees behind.
  const bloom = [k.leaves(['#c4487e', '#ef7fae', '#ffb0cf', '#fff2f7']), k.leaves(['#d9678f', '#ffa6c4', '#ffd3e2', '#ffffff'])], green = [k.leaves(['#1f5f42', '#3a8d4e', '#64b45a', '#a8d86a']), k.leaves(['#256a48', '#4a9c54', '#83c860', '#d2e87a'])];
  for (const [x, z, h, m] of [[-20, -14.4, 7.6, 0], [-27, -15.4, 8.8, 1], [-34.5, -14, 8, 0], [20.4, -14.4, 7.8, 1], [27.6, -15.6, 9, 0], [35, -14, 8.2, 1]]) k.tree(x, z, h, bloom[m]); for (let i = 0; i < 14; i++) { const x = -70 + i * 10.8; k.tree(x, -52, k.r(13, 18), green[i % 2]); } for (const [x, z, h] of [[-47, -27, 11], [48, -27, 12], [-56, -20, 12], [57, -20, 11]]) k.tree(x, z, h, green[1]);
  const topi = lam('#2f7a40'); for (const x of [-14.6, 14.6]) { k.cyl(0.6, 0.48, 0.9, lam('#c4693e'), x, 0.45, -13.4); k.cyl(0.07, 0.07, 2.6, lam('#5a3a2e'), x, 1.9, -13.4); for (const [y, r] of [[1.7, 0.8], [2.9, 0.6], [3.8, 0.4]]) k.add(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), topi), x, y, -13.4); }

  yield;
  // Petals coming down, and butterflies with nowhere to be.
  const N = 90, fall = new THREE.InstancedMesh(new THREE.CircleGeometry(0.075, 5).scale(1.3, 0.8, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N), fl = Array.from({ length: N }, () => [k.r(-21, 21), k.r(0, 9), k.r(-14, 1), k.r(0, 6), k.r(0.35, 0.8)]);
  fl.forEach((_, i) => fall.setColorAt(i, tone.set(k.pick(['#ffd7e6', '#ff9cc4', '#fff0f5'])))); fall.frustumCulled = false; k.group.add(fall);
  k.tick((t) => { fl.forEach(([x, y, z, p, v], i) => { const h = 9 - ((t * v + y) % 9); o.position.set(x + Math.sin(t * 0.8 + p) * 1.1 - (9 - h) * 0.3, h, z); o.rotation.set(t * 1.6 + p, t * 1.1, p); o.scale.setScalar(1); o.updateMatrix(); fall.setMatrixAt(i, o.matrix); }); fall.instanceMatrix.needsUpdate = true; });
  const wing = new THREE.CircleGeometry(0.2, 10, -1.2, 2.4).scale(1, 1.3, 1); for (let i = 0; i < 7; i++) { const b = k.live(k.add(new THREE.Group())), m = lam(['#ff8a3c', '#4f7bff', '#ffd23f'][i % 3], { side: THREE.DoubleSide, emissive: '#402010' }), l = k.add(new THREE.Mesh(wing, m), 0, 0, 0, b), r = k.add(new THREE.Mesh(wing, m), 0, 0, 0, b), p = i * 2.1, x = -22 + i * 7.4; k.tick((t) => { const f = Math.sin(t * 17 + p) * 1.1; b.position.set(x + Math.sin(t * 0.5 + p) * 3, 2.6 + Math.sin(t * 1.3 + p) * 0.8, -12.4 + Math.cos(t * 0.4 + p) * 1.6); b.rotation.set(-0.9, Math.cos(t * 0.5 + p), 0); l.rotation.y = f; r.rotation.y = Math.PI - f; }); }

  k.lamp(0, 6, -27, '#fff0c8', 60, 22);
  const sides = (n, x, z, y) => [...row(k, n, -x, -5, z, { y }), ...row(k, n, 5, x, z, { y })];      // left open in the middle, to see the pool and the door
  yield;
  makeCrowd(k, [...sides(15, 16.5, -9.9, 0), ...sides(15, 16.5, -10.9, 0.4), ...sides(13, 16, -11.9, 0.8), ...row(k, 9, -13, -3.4, -23), ...row(k, 9, 3.4, 13, -23)], { tint: ['#8a7aa6', '#fff6e6'], rim: '#fff4c8' });
  for (const s of [-1, 1]) k.box(12.4, 0.8, 1.9, lam('#6b4a8e'), s * 10.9, 0.35, -11.5);
  return {
    kit: k, sun: [-11, 15, 10], sunColor: '#fff0cf', sunPower: 3.1, hemi: ['#d2f0ff', '#8fbf72', 1.65], fog: ['#cfe8e0', 80, 320],
    rim: ['#fff0b0', '#ff9fd2'], grade: { sat: 1.14, shadow: [0.95, 0.94, 1.1], light: [1.03, 1.01, 0.96], bloom: 0.11, vig: 0.5 },
  };
}
