// The five courts. Each returns its lighting plus a Kit full of scenery.
// The camera sits at +z looking toward -z, so scenery goes behind z = -9 and off to the sides.
import * as THREE from 'three';
import { Kit, lam, glow } from './kit.js';
import { toon, canvasTex } from './toon.js';

const row = (k, n, x1, x2, z, opt = {}) => Array.from({ length: n }, (_, i) => ({
  x: x1 + (x2 - x1) * (i + 0.5) / n + k.r(-0.2, 0.2), z: z + k.r(-0.2, 0.2), y: 0, ...opt,
}));

function manhattanBridge() {
  const k = new Kit(11);
  k.sky([[0, '#3f78b8'], [0.55, '#8fb7d2'], [0.82, '#f6cf9a'], [1, '#ffb066']], (c, w, h) => k.clouds(c, w, h, 'rgba(255,236,214,.5)', 14));
  const cobble = canvasTex(256, 256, (c) => {
    c.fillStyle = '#5b5752'; c.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) {
      const v = k.r(100, 142) | 0; c.fillStyle = `rgb(${v + 6},${v},${v - 8})`;
      c.beginPath(); c.roundRect(x * 32 + (y % 2) * 16 + 2, y * 16 + 2, 28, 12, 4); c.fill();
    }
  }, { repeat: [60, 60] });
  k.ground(lam('#ffffff', { map: cobble }), 200, 120, -0.03, 8);
  k.floor({
    base: '#454c57', court: '#27477f', arcFill: '#2f5594', key: '#ff6319', line: '#fff3df',
    logo: (c) => {          // the bridge, as centre-court art
      c.strokeStyle = '#ff6319'; c.lineWidth = 0.16;
      c.beginPath(); c.moveTo(-4.6, 0.9); c.lineTo(4.6, 0.9); c.stroke();
      c.lineWidth = 0.22; for (const x of [-2.1, 2.1]) { c.beginPath(); c.moveTo(x, 1.7); c.lineTo(x, -1.9); c.stroke(); }
      c.lineWidth = 0.08; c.beginPath(); c.moveTo(-4.6, 0.5); c.quadraticCurveTo(-3.2, 0.2, -2.1, -1.8); c.quadraticCurveTo(0, 1.9, 2.1, -1.8); c.quadraticCurveTo(3.2, 0.2, 4.6, 0.5); c.stroke();
    },
    over: (c) => {          // girder shadows from the deck overhead
      c.fillStyle = 'rgba(10,14,40,.2)';
      for (let i = -5; i < 6; i++) { c.beginPath(); c.moveTo(i * 4.6 - 3, -9.5); c.lineTo(i * 4.6 - 1.4, -9.5); c.lineTo(i * 4.6 + 2.6, 9.5); c.lineTo(i * 4.6 + 1, 9.5); c.fill(); }
    },
  });
  k.hoops({ pole: '#33587c', mark: '#ff6319' });

  // Steel: tower down by the river with the deck running overhead.
  const steel = lam('#5d86a6'), dark = lam('#3c5d79'), Z = -78;
  for (const x of [-9, 9]) {
    for (const dx of [-1.5, 1.5]) k.box(1, 46, 2.4, steel, x + dx, 23, Z);
    for (let y = 2; y < 44; y += 5) { k.bar([x - 1.5, y, Z + 1], [x + 1.5, y + 5, Z + 1], 0.16, dark); k.bar([x + 1.5, y, Z + 1], [x - 1.5, y + 5, Z + 1], 0.16, dark); }
    k.add(new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), steel), x, 48, Z);
    k.box(5, 1.2, 4, dark, x, 46.2, Z);
  }
  const arch = k.add(new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.8, 8, 26, Math.PI), steel), 0, 34, Z);
  arch.scale.y = 0.9;
  k.box(18, 1.4, 2.4, steel, 0, 42.6, Z); k.box(18, 1, 2, steel, 0, 12.4, Z);
  for (const s of [-1, 1]) { k.bar([-7.5, 1, Z], [7.5, 12, Z], 0.24, dark); k.bar([7.5, 1, Z], [-7.5, 12, Z], 0.24, dark); }
  k.box(15, 0.8, 170, dark, 0, 16.4, -52);
  for (let z = 26; z > -136; z -= 5.4) {
    k.box(20, 0.9, 0.5, steel, 0, 15.4, z);
    for (const x of [-9.8, 9.8]) k.bar([x, 15.2, z], [x, 19.6, z - 5.4], 0.13, steel);
  }
  for (const x of [-9.8, 9.8]) { k.box(0.5, 0.7, 170, steel, x, 15.2, -52); k.box(0.5, 0.6, 170, steel, x, 19.8, -52); }
  for (const x of [-9, 9]) for (let i = 0; i < 12; i++) {      // main cables and suspenders
    const y = (u) => 20 + 27 * u * u, a = i / 12, b = (i + 1) / 12;
    k.bar([x, y(a), Z + 64 * (1 - a)], [x, y(b), Z + 64 * (1 - b)], 0.28, dark);
    k.bar([x, 19.6, Z + 64 * (1 - a)], [x, y(a), Z + 64 * (1 - a)], 0.07, dark);
  }

  // The Q rolls over every so often.
  const train = k.add(new THREE.Group()), car = lam('#c9d1d6');
  for (let i = 0; i < 6; i++) {
    k.box(2.6, 3, 13, car, 0, 0, i * 13.6, train); k.box(2.7, 0.8, 12, glow('#ffe7ae'), 0, 0.4, i * 13.6, train); k.box(2.72, 0.24, 13, lam('#1d4fa0'), 0, -0.7, i * 13.6, train);
  }
  k.tick((t, dt, hype, fx) => {
    const c = t % 24; train.visible = c < 7; train.position.set(11.4, 17.4, 30 - c * 34);
    if (c < dt * 1.5 && fx) fx.rumble();
  });

  // Brick warehouses squeeze the view toward the river.
  const brick = k.facade({ wall: '#9a4a35', trim: '#6c2f24', glass: '#2b3946', brick: true, lit: ['#ffd98a'], litP: 0.14 });
  const pale = k.facade({ wall: '#b98d6b', trim: '#7d5b45', glass: '#33424c', brick: true, lit: ['#ffd98a'], litP: 0.1 });
  k.building(20, 25, 34, brick, -30, 0, -34); k.building(20, 31, 34, pale, 31, 0, -34);
  k.building(14, 18, 16, pale, -31, 0, -9); k.building(14, 21, 16, brick, 32, 0, -9);
  // Stone anchorage wall with arched bays right behind the court.
  const stone = canvasTex(512, 256, (c, W, H) => {
    c.fillStyle = '#a79a86'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) { const v = k.r(142, 178) | 0; c.fillStyle = `rgb(${v},${v - 12},${v - 32})`; c.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 32 + 1.5, 61, 29); }
  }, { repeat: [1, 1] });
  for (const [x, w] of [[-17.4, 10], [17.4, 10]]) {
    k.box(w, 9, 5, lam('#ffffff', { map: stone }), x, 4.5, -16.5);
    k.box(w + 0.6, 0.7, 5.6, lam('#8d806d'), x, 9.2, -16.5);
    const hole = lam('#241f22');
    k.box(4.2, 4.2, 0.1, hole, x, 2.1, -13.96);
    const top = k.add(new THREE.Mesh(new THREE.CircleGeometry(2.1, 24, 0, Math.PI), hole), x, 4.2, -13.94); top.scale.y = 1;
  }
  k.graffiti('no sleep', 6, 1.9, ['#ffd23c', '#1b2a5b'], -17.4, 1.5, -13.8);
  k.graffiti('got next?', 6.4, 1.9, ['#7fe0e8', '#a3153f'], 17.4, 1.5, -13.8);
  k.water(['#5d7f92', '#86a5b0', '#f2c08a', '#3f6276'], -0.6, -140, 420, 140);
  k.skyline({ z: -150, y: -1, w: 420, h: 52, rows: [['#c79f88', 10, 26, 6, 15], ['#a9857c', 6, 18, 7, 16]],
    hero: (c, W, H, px) => {   // midtown spire, framed by the tower legs
      c.fillStyle = '#8f6d6c'; for (const [w, h] of [[13, 20], [9, 29], [6, 34], [2.4, 38], [0.7, 46]]) c.fillRect(W / 2 - w * px / 2, H - h * px, w * px, h * px);
    } });
  for (const x of [-11, 11]) { k.cyl(0.09, 0.12, 6, lam('#2b2f35'), x, 3, -9.6); k.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), glow('#fff0c4')), x, 6.1, -9.6); }
  k.crowd([...row(k, 15, -11, 11, -9), ...row(k, 13, -10, 10, -10.1, { y: 0.35 }), ...row(k, 4, -20, -15.5, -6), ...row(k, 4, 15.5, 20, -6)]);
  return { kit: k, sun: [-14, 15, 12], sunColor: '#ffdcae', sunPower: 2.7, hemi: ['#c9def2', '#8a6a55', 1.7], fog: ['#f3c998', 60, 230] };
}

function chelseaPiers() {
  const k = new Kit(23);
  k.sky([[0, '#23508c'], [0.45, '#5b8fb4'], [0.72, '#ffb27a'], [0.9, '#ff7a4d'], [1, '#ffd27a']], (c, w, h) => {
    k.clouds(c, w, h, 'rgba(255,120,96,.42)', 18); k.clouds(c, w, h, 'rgba(255,214,150,.5)', 8);
    const g = c.createRadialGradient(w * 0.785, h * 0.475, 4, w * 0.785, h * 0.475, 190);
    g.addColorStop(0, '#fffbe0'); g.addColorStop(0.14, '#fff0a8'); g.addColorStop(0.17, 'rgba(255,220,130,.6)'); g.addColorStop(1, 'rgba(255,180,90,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  k.water(['#2f6f8d', '#58a0ae', '#ffb27a', '#205773', '#ffd9a0'], -2.2, -60, 460, 320);
  const glint = canvasTex(128, 512, (c) => { for (let i = 0; i < 150; i++) { const y = i * 3.4, w = 16 + y * 0.09; c.fillStyle = `rgba(255,240,180,${k.r(0.25, 0.9)})`; c.fillRect(64 - k.r(0, w), y, k.r(6, w), 2.4); } });
  const path = k.ground(glow('#ffffff', { map: glint, transparent: true, fog: false }), 26, 150, -2.1, -95, 24);
  k.tick((t) => { path.material.opacity = 0.75 + Math.sin(t * 2.2) * 0.2; });
  const planks = canvasTex(512, 512, (c) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 4; x++) { const v = k.r(-12, 14); c.fillStyle = `rgb(${158 + v},${116 + v},${82 + v})`; c.fillRect(x * 128 + (y % 2) * 64 - 64, y * 16, 127, 15); c.fillStyle = 'rgba(60,34,20,.55)'; c.fillRect(0, y * 16 + 14.6, 512, 1.6); }
  }, { repeat: [9, 6] });
  k.ground(lam('#ffffff', { map: planks }), 50, 34, -0.03, 4);
  k.box(50, 0.7, 0.5, lam('#6b4630'), 0, -0.4, -13);
  for (let x = -24; x <= 24; x += 4) k.cyl(0.32, 0.32, 5, lam('#54382a'), x, -1.6, -13.1);
  k.floor({
    base: '#b98458', court: '#1557c0', arcFill: '#2a71d8', key: '#f6f3ea', line: '#ffffff', grain: 0.8,
    logo: (c) => {     // wave crest
      c.strokeStyle = '#8fd3ec'; c.lineWidth = 0.22;
      for (let i = 0; i < 4; i++) { c.beginPath(); for (let x = -4.6; x <= 4.6; x += 0.1) c.lineTo(x, -2.1 + i * 1.4 + Math.sin(x * 2 + i) * 0.36); c.stroke(); }
    },
  });
  k.hoops({ pole: '#f2efe6', mark: '#1557c0' });
  // Railing and bulbs.
  const rail = toon('#f2efe6');
  for (const y of [0.55, 1.05]) k.bar([-24, y, -12.6], [24, y, -12.6], 0.05, rail);
  for (let x = -24; x <= 24; x += 2) k.cyl(0.05, 0.05, 1.05, rail, x, 0.52, -12.6);
  const posts = [-21, -10.5, 0, 10.5, 21];
  posts.forEach((x) => k.cyl(0.09, 0.13, 7, toon('#1d3557'), x, 3.5, -12.2));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), glow('#fff1b8'), 60), m4 = new THREE.Matrix4(); let n = 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 15; j++) { const u = j / 14; m4.setPosition(posts[i] + 10.5 * u, 6.9 - Math.sin(u * Math.PI) * 1.3, -12.2); bulbs.setMatrixAt(n++, m4); }
  k.group.add(bulbs);
  // Long blue pier shed on the left.
  const shed = lam('#2b5f94');
  k.box(16, 7, 40, shed, -34, 3.2, -24); k.box(16.6, 0.8, 40.6, lam('#f2efe6'), -34, 6.9, -24);
  for (let z = -42; z < -5; z += 5) k.box(0.1, 3.4, 3.2, glow('#ffdf9a'), -25.95, 3, z);
  k.sign(11, 2, (c, W, H) => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, W, H); c.fillStyle = '#17406f'; c.font = `900 ${H * 0.76}px Helvetica, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PIER 62', W / 2, H * 0.54); }, -32.5, 8.4, -3.7, 0.35);
  // Driving-range netting on the right.
  for (let i = 0; i < 6; i++) k.cyl(0.16, 0.24, 27, lam('#e8e4d8'), 31, 11, -12 - i * 11);
  k.fence(31, -12, 31, -67, 24, '#e6eef0', -1);
  // Boats.
  const sail = (x, z, s, v) => {
    const g = k.add(new THREE.Group(), x, -2, z); g.scale.setScalar(s);
    const hull = k.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.35, 0.9, 12), toon('#ffffff')), 0, 0.4, 0, g); hull.scale.set(3.4, 1, 1);
    k.cyl(0.07, 0.07, 8, toon('#6b4630'), 0, 4.6, 0, g);
    for (const [a, col] of [[1, '#fffaf0'], [-1, '#ff6b4a']]) {
      const shp = new THREE.Shape(); shp.moveTo(0, 0); shp.lineTo(a * (a > 0 ? 3 : 2.2), 0); shp.lineTo(0, a > 0 ? 7.2 : 6); k.add(new THREE.Mesh(new THREE.ShapeGeometry(shp), toon(col, { side: THREE.DoubleSide })), a * 0.12, 1.4, 0, g);
    }
    k.tick((t) => { g.position.x = ((x + t * v + 90) % 180 + 180) % 180 - 90; g.rotation.z = Math.sin(t * 0.9 + x) * 0.05; g.position.y = -2 + Math.sin(t * 1.1 + x) * 0.12; });
  };
  sail(-20, -42, 1, 0.9); sail(16, -58, 1.15, 0.6); sail(48, -78, 1.3, -0.7);
  const ferry = k.add(new THREE.Group(), 0, -2, -92);
  k.box(20, 2.6, 5, toon('#ff7a2f'), 0, 1.3, 0, ferry); k.box(17, 2.4, 4.4, toon('#fff4df'), 0, 3.8, 0, ferry); k.box(15, 0.8, 4.5, glow('#38506a'), 0, 4, 0, ferry); k.box(5, 1.6, 3, toon('#ff7a2f'), 1, 5.8, 0, ferry);
  k.tick((t) => { ferry.position.x = 95 - (t * 2.6) % 190; });
  k.skyline({ z: -160, y: -2.4, w: 440, h: 40, rows: [['#c4655a', 4, 13, 7, 16], ['#8f4a57', 2, 9, 8, 20]], hero: (c, W, H, px) => {
    c.fillStyle = '#7d3f52'; for (const [x, w, h] of [[-70, 9, 21], [-58, 7, 16], [-48, 8, 18]]) c.fillRect(W / 2 + x * px, H - h * px, w * px, h * px);
  } });
  k.crowd([...row(k, 15, -13, 13, -9.3), ...row(k, 12, -12, 12, -10.5), ...row(k, 4, -20.5, -16, -4), ...row(k, 4, 16, 20.5, -4)]);
  return { kit: k, sun: [13, 12, -9], sunColor: '#ffc48a', sunPower: 2.5, hemi: ['#ffd9bd', '#5f7f96', 2.3], fog: ['#ff9d6b', 90, 330] };
}

function rooftop() {
  const k = new Kit(37);
  k.sky([[0, '#070b1e'], [0.6, '#122452'], [0.9, '#26508a'], [1, '#4a7fb0']], (c, w, h) => {
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${k.r(0.2, 0.9)})`; c.fillRect(k.r(0, w), k.r(0, h * 0.42), 1.6, 1.6); }
    c.fillStyle = 'rgba(214,232,255,.14)'; c.beginPath(); c.arc(w * 0.69, h * 0.42, 46, 0, 7); c.fill();
    c.fillStyle = '#f3f0dc'; c.beginPath(); c.arc(w * 0.69, h * 0.42, 24, 0, 7); c.fill();
  });
  const gravel = canvasTex(256, 256, (c) => { c.fillStyle = '#3a4050'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = k.r(50, 92) | 0; c.fillStyle = `rgb(${v},${v + 5},${v + 18})`; c.fillRect(k.r(0, 256), k.r(0, 256), 3, 3); } }, { repeat: [16, 10] });
  k.ground(lam('#ffffff', { map: gravel }), 50, 36, -0.03, 5);
  k.floor({
    base: '#2b3040', court: '#5b2a7e', arcFill: '#6d3596', key: '#19b7b0', line: '#f6f2ff', grain: 0.7,
    logo: (c) => {      // helipad H
      c.strokeStyle = '#ffd23c'; c.lineWidth = 0.28; c.beginPath(); c.arc(0, 0, 2.9, 0, 7); c.stroke();
      c.fillStyle = '#ffd23c'; c.fillRect(-1.5, -1.5, 0.6, 3); c.fillRect(0.9, -1.5, 0.6, 3); c.fillRect(-1, -0.3, 2, 0.6);
    },
  });
  k.hoops({ pole: '#c7cbe0', mark: '#19b7b0' });
  const coping = lam('#59617a'), wall = lam('#444b62');
  k.box(50, 1.2, 0.5, wall, 0, 0.6, -12.8); k.box(50.4, 0.2, 0.8, coping, 0, 1.25, -12.8);
  for (const s of [-1, 1]) { k.box(0.5, 1.2, 26, wall, s * 25, 0.6, 0); k.box(0.8, 0.2, 26, coping, s * 25, 1.25, 0); }
  // Wooden water tank, the unofficial city bird.
  const tank = (x, y, z, s) => {
    const g = k.add(new THREE.Group(), x, y, z), wood = toon('#8a5a3a'), iron = toon('#2b2f3d'); g.scale.setScalar(s);
    k.cyl(1.9, 2, 3.6, wood, 0, 4.4, 0, g, 22); k.add(new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.3, 22), toon('#5e4032')), 0, 6.85, 0, g);
    for (const yy of [3.1, 4.1, 5.1]) k.cyl(2.03, 2.03, 0.09, iron, 0, yy, 0, g, 22);
    for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) k.cyl(0.11, 0.11, 2.6, iron, a, 1.3, b, g);
    k.box(3.4, 0.2, 3.4, iron, 0, 2.6, 0, g);
  };
  tank(-19.5, 0, -9.6, 1.05);
  const metal = toon('#8d96ab');
  for (const [x, z] of [[18.6, -10], [21.6, -10]]) {
    k.box(2.4, 1.9, 2.2, metal, x, 0.95, z);
    const fan = k.add(new THREE.Group(), x, 1.95, z); k.box(1.7, 0.05, 0.3, toon('#2b2f3d'), 0, 0, 0, fan); k.box(0.3, 0.05, 1.7, toon('#2b2f3d'), 0, 0, 0, fan);
    k.tick((t) => { fan.rotation.y = t * 7; });
  }
  // City below and beyond.
  const styles = [
    k.facade({ wall: '#1b2440', trim: '#141b32', glass: '#22304f', lit: ['#ffd98a', '#ffeec2', '#9fd4ff'], litP: 0.42, win: [0.16, 0.2, 0.68, 0.56] }),
    k.facade({ wall: '#2a2238', trim: '#1c172a', glass: '#2c2a48', lit: ['#ffc56b', '#fff0c9'], litP: 0.34 }),
    k.facade({ wall: '#14304a', trim: '#1f4a6a', glass: '#1a3c5c', lit: ['#bfe9ff', '#ffe6a6'], litP: 0.3, win: [0.06, 0.08, 0.88, 0.8] }),
  ];
  for (let i = 0; i < 46; i++) {
    const back = i % 3, z = -30 - back * 24 - k.r(0, 10), x = -78 + (i / 45) * 156 + k.r(-3, 3), h = 58 + k.r(-6, 13) + back * 4;
    if (Math.abs(x + 12) < 9 && back < 2) continue;
    k.building(k.r(8, 14), h, k.r(8, 13), k.pick(styles), x, -60, z, '#1a1f30');
    if (k.rand() < 0.3) k.cyl(0.1, 0.18, 7, lam('#1a1f30'), x, h - 57, z);
  }
  const hero = (parts, x, z, mat) => parts.forEach(([w, top, bottom]) => k.building(w, top - bottom, w, mat, x, bottom, z));
  hero([[17, 6, -60], [12, 15, 6], [8, 21, 15], [4, 24, 21]], -12, -74, styles[1]);
  k.cyl(0.2, 1.1, 9, glow('#ff7b3a'), -12, 28, -74); k.box(8.3, 1.6, 8.3, glow('#ff8a45'), -12, 20.4, -74); k.box(4.2, 1.4, 4.2, glow('#4a8dff'), -12, 23.4, -74);
  hero([[12, 13, -60]], 26, -70, styles[0]);          // tiered crown and needle
  for (let i = 0; i < 5; i++) { const c = k.add(new THREE.Mesh(new THREE.SphereGeometry(5.6 - i * 1.05, 20, 12, 0, 6.3, 0, 1.57), i % 2 ? glow('#fff3cf') : lam('#c5cede')), 26, 13 + i * 1.7, -70); c.scale.y = 0.75; }
  k.cyl(0.05, 0.5, 9, lam('#e4e9f2'), 26, 27, -70);
  k.skyline({ z: -170, y: -22, w: 460, h: 57, rows: [['#152a55', 22, 40, 6, 14], ['#0e1c3f', 18, 33, 7, 16]], windows: { p: 0.24, colors: ['#ffd98a', '#8ec5ef', '#fff0c9'] } });
  // Neon and floodlights.
  const neon = k.sign(9.5, 3, (c, W, H) => {
    c.font = `${H * 0.7}px "Sedgwick Ave Display", cursive`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.shadowBlur = 40; c.shadowColor = '#ff3d7f'; c.strokeStyle = '#ff3d7f'; c.lineWidth = 14; for (let i = 0; i < 2; i++) c.strokeText('Who got next', W / 2, H / 2, W * 0.86);
    c.shadowBlur = 0; c.fillStyle = '#fff0f5'; c.fillText('Who got next', W / 2, H / 2, W * 0.86);
  }, 13.5, 4.3, -13.6);
  for (const x of [9.6, 17.4]) k.cyl(0.08, 0.08, 5, toon('#2b2f3d'), x, 2.5, -13.7);
  k.tick((t) => { neon.material.opacity = Math.sin(t * 31) > 0.96 && Math.sin(t * 1.7) > 0.3 ? 0.35 : 1; neon.material.transparent = true; });
  for (const x of [-13.5, 0, 13.5]) { k.cyl(0.09, 0.12, 8, toon('#c7cbe0'), x - 1, 4, -11.8); k.box(1.9, 0.7, 0.3, glow('#f4fbff'), x - 1, 8, -11.7).rotation.x = 0.4; }
  const heli = k.add(new THREE.Group()), hb = lam('#0c1224');
  k.add(new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), hb), 0, 0, 0, heli).scale.set(1.6, 1, 1); k.box(3.4, 0.3, 0.3, hb, -2.8, 0.3, 0, heli);
  const rotor = k.box(6.4, 0.06, 0.3, hb, 0, 1.35, 0, heli), beacon = k.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), glow('#ff3030')), 0, -1.1, 0, heli);
  k.tick((t) => { heli.position.set(Math.sin(t * 0.11) * 55, 13 + Math.sin(t * 0.4), -58); heli.rotation.y = Math.cos(t * 0.11) > 0 ? 0 : Math.PI; rotor.rotation.y = t * 26; beacon.visible = Math.sin(t * 6) > 0; });
  k.crowd([...row(k, 14, -12, 12, -9.2), ...row(k, 10, -11, 8, -10.4), ...row(k, 3, 17, 21, -6), ...row(k, 3, -21, -17, -5.5)]);
  return { kit: k, sun: [7, 17, 9], sunColor: '#dfe9ff', sunPower: 2.5, hemi: ['#7f9be0', '#5a3a78', 1.7], fog: ['#203f70', 70, 260] };
}

function westFourth() {
  const k = new Kit(53);
  k.sky([[0, '#2f86d6'], [0.6, '#7cbfeb'], [1, '#d8effa']], (c, w, h) => k.clouds(c, w, h, 'rgba(255,255,255,.85)', 16));
  const walk = canvasTex(256, 256, (c) => { c.fillStyle = '#b9b5ab'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#97938a'; c.lineWidth = 3; for (const p of [0, 128]) { c.strokeRect(p, 0, 128, 128); c.strokeRect(p, 128, 128, 128); } for (let i = 0; i < 500; i++) { c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(k.r(0, 256), k.r(0, 256), 2, 2); } }, { repeat: [40, 30] });
  k.ground(lam('#ffffff', { map: walk }), 160, 120, -0.03, 0);
  k.floor({
    base: '#2f6d4c', court: '#3c8a5c', arcFill: '#47996a', key: '#c8372d', line: '#fffdf2', grain: 1.5,
    logo: (c) => {
      c.fillStyle = '#c8372d'; c.beginPath(); c.arc(0, 0, 1.85, 0, 7); c.fill();
      c.fillStyle = '#fffdf2'; c.font = '900 1.5px Helvetica, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('W4', 0, 0.1);
    },
  });
  k.hoops({ pole: '#1f5a3c', mark: '#c8372d', chain: true });
  // The Cage.
  k.fence(-16.6, -9.3, 16.6, -9.3, 5.6);
  k.fence(-16.6, -9.3, -16.6, 9, 5.6); k.fence(16.6, -9.3, 16.6, 9, 5.6);
  k.sign(5, 1.1, (c, W, H) => {
    c.fillStyle = '#111'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.fillRect(0, 10, W, 4);
    c.font = `700 ${H * 0.46}px Helvetica, Arial, sans-serif`; c.textBaseline = 'middle'; c.fillText('W 4 St', 24, H * 0.57);
    [['A', '#0039a6'], ['C', '#0039a6'], ['E', '#0039a6'], ['B', '#ff6319'], ['D', '#ff6319'], ['F', '#ff6319']].forEach(([t, col], i) => {
      c.fillStyle = col; c.beginPath(); c.arc(W * 0.43 + i * 60, H * 0.56, 27, 0, 7); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 ${H * 0.3}px Helvetica, Arial, sans-serif`; c.fillText(t, W * 0.43 + i * 60, H * 0.58);
    });
  }, 0, 4.6, -9.2);
  // Sixth Avenue: asphalt, cabs, brownstones with fire escapes.
  k.ground(lam('#4a4d52'), 160, 11, -0.01, -20);
  for (let x = -60; x < 60; x += 6) k.ground(lam('#f1ead2'), 2.6, 0.18, 0, -20, x);
  const cab = (z, v, off, color) => {
    const g = k.add(new THREE.Group(), 0, 0, z), paint = toon(color);
    k.box(4.4, 0.75, 1.9, paint, 0, 0.72, 0, g); k.box(2.4, 0.7, 1.7, toon('#28323c'), -0.1, 1.4, 0, g); k.box(2.2, 0.1, 1.72, paint, -0.1, 1.78, 0, g);
    if (color === '#f7c325') k.box(0.7, 0.26, 0.4, glow('#fff6cf'), -0.1, 1.98, 0, g);
    for (const x of [-1.4, 1.4]) for (const s of [-0.95, 0.95]) k.cyl(0.36, 0.36, 0.2, toon('#17181b'), x, 0.36, s, g).rotation.x = Math.PI / 2;
    k.tick((t) => { g.position.x = ((t * v + off) % 130 + 130) % 130 - 65; });
  };
  cab(-17.6, 9, 0, '#f7c325'); cab(-17.6, 9, 42, '#f7c325'); cab(-22.2, -7.5, 20, '#f7c325'); cab(-22.2, -7.5, 75, '#2a6fdb'); cab(-17.6, 9, 88, '#d8d8d2');
  const looks = [['#a5452f', '#e6d3b6', '#2f3c46'], ['#7f3a2b', '#d9c3a3', '#33434d'], ['#c98f5e', '#7b4a2c', '#2f3c46'], ['#b55b43', '#f0e2c8', '#2b3842'], ['#d9c4a0', '#7a644a', '#35454f']]
    .map(([wall, trim, glass]) => k.facade({ wall, trim, glass, brick: true }));
  const shops = [['PIZZA', '#c8372d'], ['RECORDS', '#1f3f7a'], ['BODEGA', '#f4b81c'], ['SHOE REPAIR', '#1f5a3c'], ['BAGELS', '#7a2e5d'], ['TATTOO', '#17181b'], ['COFFEE', '#6b4630'], ['BOOKS', '#205773']];
  let x = -64;
  for (let i = 0; i < 9; i++) {
    const w = 12.8 + (i % 3) * 1.6, h = 17 + ((i * 5) % 4) * 3.4;
    k.building(w - 0.2, h, 12, looks[i % 5], x + w / 2, 0, -34); k.box(w + 0.2, 0.8, 12.6, lam('#5a4232'), x + w / 2, h + 0.2, -34);
    const [name, col] = shops[i % 8];
    k.box(w - 1, 3.2, 0.3, lam('#20262b'), x + w / 2, 1.7, -27.95);
    k.sign(w - 1, 1.1, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.fillStyle = col === '#f4b81c' ? '#1c1c1c' : '#fff7e6'; c.font = `900 ${H * 0.7}px Helvetica, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, W / 2, H * 0.55); }, x + w / 2, 3.8, -27.7);
    if (i % 2 === 0) {
      const iron = lam('#22262b'), fx = x + w / 2;
      for (let y = 5.6; y < h - 2; y += 3.4) { k.box(5.4, 0.1, 1.2, iron, fx, y, -27.4); for (const yy of [0.5, 0.95]) k.box(5.4, 0.06, 0.06, iron, fx, y + yy, -26.8); for (let b = -2.6; b <= 2.7; b += 0.65) k.box(0.05, 0.95, 0.05, iron, fx + b, y + 0.5, -26.8); if (y < h - 5.4) k.bar([fx - 1.8, y, -27.1], [fx + 1.8, y + 3.4, -27.1], 0.07, iron); }
    }
    x += w;
  }
  for (const tx of [-21, -12.5, -4, 5, 13.5, 23]) k.tree(tx + k.r(-1, 1), -13, k.r(7.2, 9));
  // Subway entrance.
  const green = toon('#1d5c43');
  for (const dx of [0, 3.4]) { k.cyl(0.09, 0.09, 2.6, green, 18.6 + dx, 1.3, -11.4); k.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), glow('#4fe08c')), 18.6 + dx, 2.85, -11.4); }
  for (let i = 0; i < 9; i++) k.box(0.06, 1, 0.06, green, 18.6 + i * 0.425, 0.5, -11.4);
  k.bar([18.6, 1.05, -11.4], [22, 1.05, -11.4], 0.05, green);
  k.crowd([...row(k, 24, -16, 16, -10.1), ...row(k, 18, -15, 15, -11.1), ...row(k, 7, -12, -4, -8.5), ...row(k, 6, 4, 12, -8.5)]);
  return { kit: k, sun: [9, 17, 9], sunColor: '#fff4d8', sunPower: 2.9, hemi: ['#d4ecff', '#7c9a72', 1.8], fog: ['#cfe8f5', 70, 260] };
}

function emptyPool() {
  const k = new Kit(71), D = 2.9;            // pool depth
  k.sky([[0, '#1f9fc4'], [0.55, '#7fd6de'], [1, '#fff0cf']], (c, w, h) => k.clouds(c, w, h, 'rgba(255,255,255,.7)', 12));
  k.floor({
    base: '#a9dbe0', court: '#bfe8ea', arcFill: '#fccc0a', key: '#0b6f78', line: '#0b3f4a', grain: 1.7,
    logo: (c) => {      // lane lines run right under the game
      c.fillStyle = 'rgba(11,63,74,.8)'; for (const z of [-5.4, 5.4]) { c.fillRect(-6, z - 0.14, 12, 0.28); c.fillRect(-6, z - 0.6, 0.28, 1.2); c.fillRect(5.72, z - 0.6, 0.28, 1.2); }
      c.fillStyle = '#ff5b4a'; c.beginPath(); c.arc(0, 0, 1.85, 0, 7); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 0.5; c.beginPath(); c.arc(0, 0, 1.5, 0.4, 1.2); c.stroke(); c.beginPath(); c.arc(0, 0, 1.5, 2, 2.8); c.stroke(); c.beginPath(); c.arc(0, 0, 1.5, 3.55, 4.3); c.stroke(); c.beginPath(); c.arc(0, 0, 1.5, 5.1, 5.9); c.stroke();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 0.55, 0, 7); c.fill();
    },
    over: (c) => { for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(60,110,100,.10)'; c.beginPath(); c.ellipse(k.r(-16, 16), k.r(-9, 9), k.r(0.4, 2), k.r(0.3, 1), k.r(0, 3), 0, 7); c.fill(); } },
  });
  k.hoops({ pole: '#ff5b4a', mark: '#0b6f78' });
  // Walls: inward-facing planes only, so the near wall never blocks the camera.
  const tile = (len, marks) => canvasTex(Math.min(4096, len * 100), 290, (c, W, H) => {
    c.fillStyle = '#9fdbe2'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.5; for (let x = 0; x < W; x += 22) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y < H; y += 22) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (let x = 0; x < W; x += 22) { c.fillStyle = (x / 22) % 2 ? '#0b6f78' : '#fffdf2'; c.fillRect(x, 14, 22, 22); c.fillStyle = (x / 22) % 2 ? '#fffdf2' : '#0b6f78'; c.fillRect(x, 36, 22, 22); }
    for (let i = 0; i < 24; i++) { const x = k.r(0, W); const g = c.createLinearGradient(0, 58, 0, H); g.addColorStop(0, 'rgba(90,80,50,.3)'); g.addColorStop(1, 'rgba(90,80,50,0)'); c.fillStyle = g; c.fillRect(x, 58, k.r(5, 26), H); }
    c.fillStyle = '#0b3f4a'; c.font = '900 50px Helvetica, Arial, sans-serif'; c.textAlign = 'center'; marks.forEach(([u, t]) => c.fillText(t, W * u, 112));
  });
  const wall = (len, x, z, ry, marks) => { const m = k.add(new THREE.Mesh(new THREE.PlaneGeometry(len, D), lam('#ffffff', { map: tile(len, marks) })), x, D / 2, z); m.rotation.y = ry; m.receiveShadow = true; };
  wall(35, 0, -9.5, 0, [[0.06, '9 FT'], [0.5, 'NO DIVING'], [0.94, '9 FT']]);
  wall(19, -17.5, 0, Math.PI / 2, [[0.5, '9 FT']]); wall(19, 17.5, 0, -Math.PI / 2, [[0.5, '9 FT']]);
  const deckTex = canvasTex(256, 256, (c) => { c.fillStyle = '#e6d9c0'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#cdbd9f'; c.lineWidth = 3; c.strokeRect(0, 0, 256, 256); }, { repeat: [40, 14] });
  k.ground(lam('#ffffff', { map: deckTex }), 120, 40, D, -29.5);
  for (const s of [-1, 1]) k.ground(lam('#e6d9c0'), 42, 30, D, 5.5, s * 38.5);
  const lip = lam('#fffdf2');
  k.box(36, 0.22, 0.7, lip, 0, D + 0.05, -9.75); for (const s of [-1, 1]) k.box(0.7, 0.22, 19.4, lip, s * 17.75, D + 0.05, 0);
  k.graffiti('deep end', 7, 2, ['#ff5b4a', '#0b2f3a'], -10, 1.12, -9.4); k.graffiti('MARCO', 5.4, 1.9, ['#fccc0a', '#a3153f'], 9.4, 1.12, -9.4); k.graffiti('polo!', 3.2, 1.3, ['#ffffff', '#0b6f78'], 14.6, 0.9, -9.38);
  const chrome = toon('#eef4f5');
  for (const x of [-15.4, 4.6]) { for (const d of [0, 0.7]) { k.bar([x + d, 0.7, -9.3], [x + d, D + 0.9, -9.3], 0.045, chrome); k.bar([x + d, D + 0.9, -9.3], [x + d, D + 0.7, -10.2], 0.045, chrome); } for (let y = 0.9; y < D; y += 0.5) k.bar([x, y, -9.3], [x + 0.7, y, -9.3], 0.045, chrome); }
  // Diving boards, lifeguard chairs, umbrellas.
  k.box(0.8, 0.12, 5, toon('#fffdf2'), -4.2, D + 1.5, -10.8); k.box(1.1, 1.4, 1.2, toon('#0b6f78'), -4.2, D + 0.75, -12.4);
  for (const x of [-13, 13]) {
    const red = toon('#ff5b4a');
    for (const a of [-0.6, 0.6]) for (const b of [-0.6, 0.6]) k.bar([x + a * 1.5, D, -13 + b * 1.5], [x + a, D + 2.6, -13 + b], 0.07, toon('#fffdf2'));
    k.box(1.4, 0.14, 1.4, red, x, D + 2.6, -13); k.box(1.4, 1.2, 0.14, red, x, D + 3.2, -13.6);
  }
  for (const [x, c1] of [[-22, '#fccc0a'], [-17.4, '#ff5b4a'], [8.4, '#ffffff'], [18.4, '#fccc0a'], [23, '#0b6f78']]) {
    k.cyl(0.05, 0.05, 2.6, chrome, x, D + 1.3, -14.5); k.add(new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.8, 10), toon(c1, { side: THREE.DoubleSide })), x, D + 2.9, -14.5);
  }
  // Brick bathhouse with big arches.
  const brick = canvasTex(256, 256, (c) => { c.fillStyle = '#a34d33'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 32; y++) for (let x = -1; x < 9; x++) { const v = k.r(-20, 18); c.fillStyle = `rgb(${172 + v},${84 + v},${58 + v})`; c.fillRect(x * 32 + (y % 2) * 16 + 1, y * 8 + 1, 30, 6); } }, { repeat: [14, 2.4] });
  const bm = lam('#ffffff', { map: brick });
  k.box(66, 10, 8, bm, 0, D + 5, -30); k.box(67, 0.8, 9, lam('#f0e2c8'), 0, D + 10.2, -30); k.box(17, 15, 9.6, bm, 0, D + 7.5, -30); k.box(18, 0.9, 10.6, lam('#f0e2c8'), 0, D + 15.2, -30);
  const arch = (x, w, h, z) => {
    const trim = lam('#f0e2c8'), dark = lam('#23474f');
    k.box(w + 0.8, h, 0.1, trim, x, D + h / 2, z); k.add(new THREE.Mesh(new THREE.CircleGeometry(w / 2 + 0.4, 26, 0, Math.PI), trim), x, D + h, z + 0.05);
    k.box(w, h, 0.1, dark, x, D + h / 2, z + 0.06); k.add(new THREE.Mesh(new THREE.CircleGeometry(w / 2, 26, 0, Math.PI), dark), x, D + h, z + 0.12);
  };
  for (const x of [-29, -23.4, -17.8, -12.2, 12.2, 17.8, 23.4, 29]) arch(x, 3.4, 4.6, -25.95);
  for (const x of [-5, 0, 5]) arch(x, 3.4, 6.6, -25.15);
  k.sign(12, 1.5, (c, W, H) => { c.fillStyle = '#0b6f78'; c.fillRect(0, 0, W, H); c.fillStyle = '#fffdf2'; c.font = `900 ${H * 0.62}px Helvetica, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POOL CLOSED', W / 2, H * 0.54); }, 0, D + 11.6, -25.1);
  for (const x of [-40, -33, 36, 43]) k.tree(x, -22, 9, undefined, D);
  for (let i = 0; i < 12; i++) k.tree(-55 + i * 10, -42, k.r(13, 17), ['#4c9a5a', '#69b05c', '#3a8450'], D);
  k.crowd([...row(k, 19, -16, -5.6, -9.75, { y: D, sit: true }).filter((_, i) => i % 2 === 0), ...row(k, 20, -2, 16.5, -9.75, { y: D, sit: true }).filter((_, i) => i % 5), ...row(k, 11, -11, 11, -11.6, { y: D }), ...row(k, 5, 24, 30, -11, { y: D })]);
  return { kit: k, sun: [-10, 17, 8], sunColor: '#fff3d0', sunPower: 2.8, hemi: ['#d9f5f7', '#8cc0bd', 1.9], fog: ['#dff2ea', 70, 240] };
}

export const COURTS = [
  { id: 'bridge', name: 'Under the Manhattan Bridge', station: 'York St', lines: [['F', '#ff6319']], home: 0, bpm: 92, build: manhattanBridge },
  { id: 'piers', name: 'Chelsea Piers', station: '23 St', lines: [['C', '#0039a6'], ['E', '#0039a6']], home: 1, bpm: 88, build: chelseaPiers },
  { id: 'roof', name: 'Skyscraper Rooftop', station: '34 St', lines: [['B', '#ff6319'], ['D', '#ff6319'], ['Q', '#fccc0a']], home: 2, bpm: 98, build: rooftop },
  { id: 'west4', name: 'West 4th Street', station: 'W 4 St', lines: [['A', '#0039a6'], ['C', '#0039a6'], ['E', '#0039a6'], ['B', '#ff6319'], ['D', '#ff6319'], ['F', '#ff6319']], home: 3, bpm: 95, build: westFourth },
  { id: 'pool', name: 'The Empty Pool', station: 'Bedford Av', lines: [['L', '#8a8d90']], home: 4, bpm: 90, build: emptyPool },
];
