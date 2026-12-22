// Building blocks shared by every court.
import * as THREE from 'three';
import { toon, inked, canvasTex } from './toon.js';
import { HL, HW, HOOP_X, RIM_Y, ARC } from './sim.js';

export function seeded(a) {
  return () => { a = (a * 16807 + 11) % 2147483647; return a / 2147483647; };
}

export const lam = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });
export const glow = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, ...opts });

export class Kit {
  constructor(seed) {
    this.group = new THREE.Group();
    this.rand = seeded(seed);
    this.ticks = [];       // (time, dt, hype) callbacks
    this.nets = [];
  }
  r(a, b) { return a + this.rand() * (b - a); }
  pick(list) { return list[Math.floor(this.rand() * list.length)]; }
  add(mesh, x = 0, y = 0, z = 0, parent = this.group) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }
  box(w, h, d, mat, x, y, z, parent) { return this.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z, parent); }
  cyl(r1, r2, h, mat, x, y, z, parent, seg = 14) { return this.add(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat), x, y, z, parent); }
  tick(fn) { this.ticks.push(fn); }

  // A straight bar between two points: cables, braces, railings.
  bar(a, b, r, mat, parent) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = this.cyl(r, r, A.distanceTo(B), mat, 0, 0, 0, parent, 6);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
    return m;
  }

  // Sky dome. stops: [position 0 (zenith) .. 1 (horizon), colour].
  sky(stops, draw) {
    const tex = canvasTex(2048, 1024, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h / 2);
      stops.forEach(([p, col]) => g.addColorStop(p, col));
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      if (draw) draw(c, w, h);
    });
    const geo = new THREE.SphereGeometry(230, 40, 24);
    geo.scale(-1, 1, 1);
    this.add(new THREE.Mesh(geo, glow('#ffffff', { map: tex, fog: false, depthWrite: false }))).renderOrder = -10;
  }

  clouds(c, w, h, color, n) {
    c.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const x = this.r(0, w), y = this.r(h * 0.26, h * 0.46), s = this.r(18, 60);
      for (let j = 0; j < 7; j++) { c.beginPath(); c.ellipse(x + (j - 3) * s * 0.6, y - Math.sin(j / 6 * Math.PI) * s * 0.35, s * 0.6, s * 0.2, 0, 0, 7); c.fill(); }
    }
  }

  // Painted skyline billboard. bodies: list of fills, back row first.
  skyline({ z, y = 0, w = 420, h = 52, rows, windows, hero }) {
    const tex = canvasTex(4096, 512, (c, W, H) => {
      const px = W / w;
      rows.forEach(([fill, lo, hi, minW, maxW]) => {
        for (let x = -20; x < W;) {
          const bw = this.r(minW, maxW) * px, bh = this.r(lo, hi) * px;
          c.fillStyle = fill; c.fillRect(x, H - bh, bw + 1, bh);
          if (this.rand() < 0.3) c.fillRect(x + bw * 0.25, H - bh - 1.6 * px, bw * 0.5, 1.7 * px);
          if (this.rand() < 0.16) c.fillRect(x + bw / 2 - 1, H - bh - 5 * px, 3, 5 * px);
          if (windows) {
            for (let wy = H - bh + 8; wy < H - 4; wy += 9) for (let wx = x + 5; wx < x + bw - 6; wx += 8) if (this.rand() < windows.p) {
              c.fillStyle = this.pick(windows.colors); c.fillRect(wx, wy, 4, 5);
            }
          }
          x += bw + (this.rand() < 0.2 ? this.r(0, 3) * px : 0);
        }
      });
      if (hero) hero(c, W, H, px);
    });
    const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow('#ffffff', { map: tex, transparent: true, fog: false })), 0, y + h / 2, z);
    m.renderOrder = -5;
    return m;
  }

  // Facade material whose tile holds cols x rows window bays, each bay 3.2 x 3.4 m.
  facade({ wall, trim, glass, lit = [], litP = 0, brick = false, cols = 6, rows = 6, win = [0.24, 0.2, 0.52, 0.58] }) {
    const map = canvasTex(512, 512, (c, W, H) => {
      const bw = W / cols, bh = H / rows;
      c.fillStyle = wall; c.fillRect(0, 0, W, H);
      if (brick) for (let y = 0; y < H; y += 5) for (let x = (y % 10) ? 0 : -6; x < W; x += 12) {
        c.fillStyle = `rgba(${this.rand() < 0.5 ? '0,0,0' : '255,220,190'},${this.r(0.03, 0.13)})`; c.fillRect(x, y, 11, 4);
      }
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = i * bw + win[0] * bw, y = j * bh + win[1] * bh, w = win[2] * bw, h = win[3] * bh;
        c.fillStyle = trim; c.fillRect(x - 4, y - 5, w + 8, h + 10);
        c.fillStyle = this.rand() < litP ? this.pick(lit) : glass; c.fillRect(x, y, w, h);
        c.fillStyle = trim; c.fillRect(x, y + h * 0.48, w, 2);
      }
    }, { repeat: [1, 1] });
    const mat = lam('#ffffff', litP ? { map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.75 } : { map });
    mat.userData.tile = [cols * 3.2, rows * 3.4];
    return mat;
  }

  building(w, h, d, mat, x, y, z, roof = '#3a3533') {
    const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, [tw, th] = mat.userData.tile;
    for (let i = 0; i < 24; i++) {
      const f = Math.floor(i / 4), span = f < 2 ? d : w;
      if (f === 2 || f === 3) continue;
      uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(span / 3.2)) * 3.2 / tw, uv.getY(i) * Math.max(1, Math.round(h / 3.4)) * 3.4 / th);
    }
    const top = lam(roof);
    return this.add(new THREE.Mesh(geo, [mat, mat, top, top, mat, mat]), x, y + h / 2, z);
  }

  ground(mat, w = 260, d = 260, y = -0.03, z = 0, x = 0) {
    const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat), x, y, z);
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    return m;
  }

  water(color, y, z, w = 420, d = 200) {
    const map = canvasTex(512, 512, (c, W, H) => {
      c.fillStyle = color[0]; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 420; i++) {
        c.fillStyle = color[1 + Math.floor(this.rand() * (color.length - 1))];
        c.globalAlpha = this.r(0.25, 0.8);
        c.beginPath(); c.ellipse(this.r(0, W), this.r(0, H), this.r(8, 34), this.r(1, 2.6), 0, 0, 7); c.fill();
      }
    }, { repeat: [w / 22, d / 22] });
    this.ground(glow('#ffffff', { map }), w, d, y, z);
    this.tick((t) => { map.offset.set(Math.sin(t * 0.14) * 0.12, t * 0.012); });
  }

  // ---------------------------------------------------------------- court surface
  floor({ base, court, key, line, arcFill, grain = 1, logo, over }) {
    const S = 64, W = 34 * S, H = 19 * S;
    const map = canvasTex(W, H, (c) => {
      c.fillStyle = base; c.fillRect(0, 0, W, H);
      c.translate(W / 2, H / 2); c.scale(S, S);        // now in metres, centre court at 0,0
      c.fillStyle = court; c.fillRect(-HL, -HW, HL * 2, HW * 2);
      for (const s of [-1, 1]) {
        c.save(); c.beginPath(); c.rect(-HL, -HW, HL * 2, HW * 2); c.clip();
        if (arcFill) { c.fillStyle = arcFill; c.beginPath(); c.arc(s * HOOP_X, 0, ARC, 0, 7); c.fill(); }
        c.fillStyle = key; c.fillRect(s > 0 ? HL - 5.8 : -HL, -2.3, 5.8, 4.6);
        c.beginPath(); c.arc(s * (HL - 5.8), 0, 1.75, 0, 7); c.fill();
        c.strokeStyle = line; c.lineWidth = 0.09;
        c.strokeRect(s > 0 ? HL - 5.8 : -HL, -2.3, 5.8, 4.6);
        c.beginPath(); c.arc(s * (HL - 5.8), 0, 1.75, 0, 7); c.stroke();
        c.beginPath(); c.arc(s * HOOP_X, 0, ARC, 0, 7); c.stroke();
        c.beginPath(); c.arc(s * HOOP_X, 0, 1.15, 0, 7); c.stroke();
        c.restore();
      }
      c.strokeStyle = line; c.lineWidth = 0.1;
      c.strokeRect(-HL, -HW, HL * 2, HW * 2);
      c.beginPath(); c.moveTo(0, -HW); c.lineTo(0, HW); c.stroke();
      c.beginPath(); c.arc(0, 0, 1.9, 0, 7); c.stroke();
      if (logo) { c.save(); logo(c); c.restore(); }
      for (let i = 0; i < 9000 * grain; i++) {          // worn paint and grit
        c.fillStyle = this.rand() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.09)';
        const s = this.r(0.02, 0.07); c.fillRect(this.r(-17, 17), this.r(-9.5, 9.5), s, s);
      }
      c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 0.025;
      for (let i = 0; i < 9 * grain; i++) {             // cracks
        let x = this.r(-16, 16), z = this.r(-9, 9), a = this.r(0, 6);
        c.beginPath(); c.moveTo(x, z);
        for (let j = 0; j < 9; j++) { a += this.r(-0.7, 0.7); x += Math.cos(a) * 0.4; z += Math.sin(a) * 0.4; c.lineTo(x, z); }
        c.stroke();
      }
      if (over) over(c);
    });
    this.ground(lam('#ffffff', { map }), 34, 19, 0);
  }

  hoops({ pole = '#2c3138', board = '#f4f4ee', mark = '#d8232a', chain = false }) {
    const netTex = canvasTex(128, 128, (c) => {
      c.clearRect(0, 0, 128, 128); c.strokeStyle = chain ? '#c9d0d6' : '#ffffff'; c.lineWidth = 6;
      for (let i = -4; i < 9; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 128, 128); c.moveTo(i * 32 + 128, 0); c.lineTo(i * 32, 128); c.stroke(); }
    }, { repeat: [2, 1] });
    const face = canvasTex(256, 150, (c) => {
      c.fillStyle = board; c.fillRect(0, 0, 256, 150);
      c.strokeStyle = mark; c.lineWidth = 9; c.strokeRect(5, 5, 246, 140); c.strokeRect(92, 62, 72, 56);
    });
    for (const s of [-1, 1]) {
      const steel = toon(pole), g = this.add(new THREE.Group());
      const post = this.add(inked(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 12), steel, 0.02), s * (HL + 1.5), 1.8, 0, g);
      post.castShadow = true;
      this.bar([s * (HL + 1.5), 3.5, 0], [s * 12.2, 3.5, 0], 0.07, steel, g);
      this.bar([s * (HL + 1.5), 2.6, 0], [s * 12.2, 3.25, 0], 0.05, steel, g);
      const mats = [face, face].map((m) => toon('#ffffff', { map: m })), side = toon(pole);
      const bb = this.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.12, 1.9), [mats[0], mats[1], side, side, side, side]), s * 12.14, 3.5, 0, g);
      bb.castShadow = true;
      const rim = this.add(inked(new THREE.TorusGeometry(0.27, 0.026, 8, 26), toon('#ff5a1f'), 0.012), s * HOOP_X, RIM_Y, 0, g);
      rim.rotation.x = Math.PI / 2;
      this.box(0.18, 0.05, 0.16, toon('#ff5a1f'), s * 12.03, RIM_Y, 0, g);
      const netGeo = new THREE.CylinderGeometry(0.265, 0.16, 0.46, 16, 3, true); netGeo.translate(0, -0.23, 0);
      const net = this.add(new THREE.Mesh(netGeo, glow('#ffffff', { map: netTex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.35 })), s * HOOP_X, RIM_Y, 0, g);
      this.nets.push({ mesh: net, side: s, kick: 0 });
    }
  }

  fence(x1, z1, x2, z2, h, color = '#9fb0b4', y = 0) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (!this.linkTex) this.linkTex = canvasTex(64, 64, (c) => {
      c.clearRect(0, 0, 64, 64); c.strokeStyle = '#ffffff'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(0, 32); c.lineTo(32, 0); c.lineTo(64, 32); c.lineTo(32, 64); c.closePath(); c.stroke();
    });
    const map = this.linkTex.clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(len / 0.34, h / 0.34); map.needsUpdate = true;
    const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(len, h), glow(color, { map, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })), (x1 + x2) / 2, y + h / 2, (z1 + z2) / 2);
    m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    const steel = toon('#5e6e70'), n = Math.max(2, Math.round(len / 3.6));
    for (let i = 0; i <= n; i++) this.cyl(0.055, 0.055, h, steel, x1 + (x2 - x1) * i / n, y + h / 2, z1 + (z2 - z1) * i / n);
    for (const yy of [0.06, h / 2, h]) this.bar([x1, y + yy, z1], [x2, y + yy, z2], 0.04, steel);
  }

  // Spectators: {x, y, z, sit}. They bob to the beat and jump when the crowd gets loud.
  crowd(spots) {
    const n = spots.length, skins = ['#5b3a28', '#8a5a3c', '#c98d63', '#edc19c', '#6e4630', '#d79f77'];
    const tops = ['#e8463a', '#2a6fdb', '#f4c20d', '#f5f1e6', '#24a06b', '#ff7a2f', '#272b3a', '#7fc8d9', '#d65f9a'];
    const mk = (geo) => { const m = new THREE.InstancedMesh(geo, toon('#ffffff'), n); this.group.add(m); m.castShadow = false; m.frustumCulled = false; return m; };
    const bodyG = new THREE.CapsuleGeometry(0.21, 0.42, 4, 10), headG = new THREE.SphereGeometry(0.18, 12, 10);
    const hairG = new THREE.SphereGeometry(0.195, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), legG = new THREE.BoxGeometry(0.34, 0.8, 0.22), armG = new THREE.CapsuleGeometry(0.06, 0.42, 3, 8);
    armG.translate(0, 0.22, 0);
    const [body, head, hair, legs, armL, armR] = [bodyG, headG, hairG, legG, armG, armG].map(mk);
    const col = new THREE.Color();
    spots.forEach((s, i) => {
      s.o = this.r(0, 6.28); s.k = this.r(0.92, 1.1); s.e = this.r(0.4, 1);
      const skin = this.pick(skins);
      body.setColorAt(i, col.set(this.pick(tops)));
      for (const m of [head, armL, armR]) m.setColorAt(i, col.set(skin));
      hair.setColorAt(i, col.set(this.pick(['#1d1512', '#3b2418', '#151a2c', '#e8463a', '#c9a25a'])));
      legs.setColorAt(i, col.set(this.pick(['#27324a', '#3a3a40', '#6b5b45', '#1c1c22'])));
    });
    const o = new THREE.Object3D();
    const set = (m, i, x, y, z, rx = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
    this.tick((t, dt, hype) => {
      spots.forEach((s, i) => {
        const b = Math.abs(Math.sin(t * (3 + hype * 5) + s.o)) * (0.03 + hype * 0.4 * s.e * (s.sit ? 0.3 : 1)), y = (s.y || 0) + b;
        const base = s.sit ? 0.42 : 1.13;
        o.scale.setScalar(s.k);
        set(body, i, s.x, y + base, s.z);
        set(head, i, s.x, y + base + 0.58, s.z);
        set(hair, i, s.x, y + base + 0.61, s.z - 0.015);
        set(legs, i, s.x, s.sit ? y - 0.22 : y + 0.4, s.z + (s.sit ? 0.32 : 0));
        const up = 0.35 + hype * 2.5 * s.e, w = Math.sin(t * 9 + s.o) * 0.3 * hype;
        set(armL, i, s.x + 0.23, y + base + 0.27, s.z, 0, up - Math.PI + w > -0.2 ? -0.2 : up - Math.PI + w);
        set(armR, i, s.x - 0.23, y + base + 0.27, s.z, 0, Math.PI - up + w < 0.2 ? 0.2 : Math.PI - up + w);
      });
      for (const m of [body, head, hair, legs, armL, armR]) m.instanceMatrix.needsUpdate = true;
    });
  }

  tree(x, z, h, leaf = ['#3f8f4a', '#57a84f', '#2f7a45'], y = 0) {
    const bark = toon('#6b5642');
    this.cyl(0.13, 0.24, h * 0.62, bark, x, y + h * 0.31, z);
    for (let i = 0; i < 7; i++) {
      const s = h * this.r(0.15, 0.25);
      this.add(new THREE.Mesh(new THREE.IcosahedronGeometry(s, 2), toon(this.pick(leaf))), x + this.r(-0.22, 0.22) * h, y + h * this.r(0.62, 0.95), z + this.r(-0.15, 0.15) * h);
    }
  }

  sign(w, h, draw, x, y, z, ry = 0, lit = true) {
    const map = canvasTex(Math.round(w * 128), Math.round(h * 128), draw);
    const m = this.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? glow('#ffffff', { map, transparent: true }) : lam('#ffffff', { map, transparent: true })), x, y, z);
    m.rotation.y = ry;
    return m;
  }

  // Tagged lettering. Uses the spray font once the page has loaded it.
  graffiti(text, w, h, colors, x, y, z, ry = 0) {
    return this.sign(w, h, (c, W, H) => {
      c.font = `${H * 0.72}px "Sedgwick Ave Display", "Marker Felt", cursive`;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = H * 0.2; c.strokeStyle = colors[1]; c.strokeText(text, W / 2, H * 0.52, W * 0.88);
      c.fillStyle = colors[0]; c.fillText(text, W / 2, H * 0.52, W * 0.88);
      c.fillStyle = 'rgba(255,255,255,.55)'; c.save(); c.beginPath(); c.rect(0, 0, W, H * 0.4); c.clip(); c.fillText(text, W / 2, H * 0.5, W * 0.88); c.restore();
    }, x, y, z, ry, false);
  }
}
