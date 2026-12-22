// Brings a character to life: a bone rig posed from game state every frame.
import * as THREE from 'three';
import { makeParts, BONES, J } from './body.js';
import { IDLES, PARTIES, arms } from './poses.js';
import { clamp } from './sim.js';

const inkMat = new THREE.MeshBasicMaterial({ color: '#120d16', side: THREE.BackSide });
const JOINTS = ['by', 'lx', 'lz', 'spin', 'flip', 'tx', 'ty', 'hx', 'hy', 'hz', 'lsx', 'lsz', 'ltw', 'lex', 'rsx', 'rsz', 'rtw', 'rex',
  'lhx', 'lhz', 'lkx', 'rhx', 'rhz', 'rkx', 'lwx', 'lwy', 'lwz', 'rwx', 'rwy', 'rwz', 'lc', 'rc', 'li', 'ri'];

export class Baller {
  constructor(def, crew, moods) {
    this.def = def; this.crew = crew;
    this.phase = def.num; this.pose = Object.fromEntries(JOINTS.map((j) => [j, 0]));
    this.parts = makeParts(def, crew, moods);
    this.root = new THREE.Group();
    const b = this.b = {}, bone = (name, parent, x, y, z) => { b[name] = new THREE.Bone(); b[name].position.set(x, y, z); parent.add(b[name]); return b[name]; };
    bone('body', this.root, 0, J.body, 0); bone('torso', b.body, 0, J.torso - J.body, 0);
    bone('head', b.torso, 0, J.neck - J.torso, 0); bone('hair', b.head, 0, 0.2, -0.08);
    for (const [k, s] of [['l', 1], ['r', -1]]) {
      const h = 1.12 * (0.86 + def.body.m * 0.14);
      bone(k + 'Sh', b.torso, s * (0.2 * def.body.w + 0.012), J.sh - J.torso, -0.006).rotation.order = 'XZY';
      bone(k + 'El', b[k + 'Sh'], 0, -J.elbow, 0); bone(k + 'Wr', b[k + 'El'], 0, -J.wrist, 0.006).rotation.order = 'YXZ';
      bone(k + 'Fi', b[k + 'Wr'], 0, -0.1 * h, 0); bone(k + 'Ix', b[k + 'Wr'], 0, -0.1 * h, 0);
      bone(k + 'Hip', b.body, s * 0.098 * (0.75 + 0.25 * def.body.w), J.hip - J.body, 0);
      bone(k + 'Kn', b[k + 'Hip'], 0, -J.knee, 0); bone(k + 'An', b[k + 'Kn'], 0, -J.ankle, 0);
    }
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(BONES.map((n) => b[n]));
    for (const [geo, mat, main] of [[this.parts.g, this.parts.mats, true], [this.parts.shell, inkMat, false]]) {
      const m = new THREE.SkinnedMesh(geo, mat);
      m.frustumCulled = false; m.castShadow = main; m.receiveShadow = false;
      this.root.add(m); m.bind(this.skeleton, new THREE.Matrix4());
    }
    this.root.scale.setScalar(def.h / 1.98);
    this.sway = { x: 0, z: 0 }; this.grip = new THREE.Vector3();
    this.setMood('cool');
  }

  setMood(m) { if (this.mood !== m) { this.mood = m; this.parts.mats[2].map = this.parts.moods[m]; } }
  react(mood, secs) { this.moodT = secs; this.setMood(mood); }

  target(p, g, time) {
    const speed = Math.hypot(p.vx, p.vz), a = clamp(speed / 7, 0, 1), s = Math.sin(this.phase), c = Math.cos(this.phase), W = this.def.swag;
    const has = g.ball.holder === p, T = {}, t = time + this.def.num * 1.7, breathe = Math.sin(t * 2.4) * 0.012;
    for (const j of JOINTS) T[j] = 0;
    // Base layer: a loose stance blended into a run. Swag scales the bounce, the lean and the arm swing.
    const A = a * W.arms, drive = 0.95 + 0.1 * W.bounce;
    Object.assign(T, {
      by: -0.045 + breathe - 0.03 * a + Math.abs(c) * 0.075 * a * W.bounce, lx: W.lean + 0.06 + 0.24 * a, lz: s * 0.05 * a * W.bounce, tx: 0.03, ty: -s * 0.3 * A, hx: -W.lean * 0.6 - 0.16 * a, hy: s * 0.2 * A,
      lhx: -0.24 - s * 1.05 * a * drive, lkx: 0.34 + a * (0.3 + 1.2 * Math.max(0, c)), lhz: 0.1 * (1 - a * 0.7), rhx: -0.24 + s * 1.05 * a * drive, rkx: 0.34 + a * (0.3 + 1.2 * Math.max(0, -c)), rhz: -0.1 * (1 - a * 0.7),
      lsx: -0.1 + s * 1.05 * A, lsz: 0.2, ltw: -0.25, lex: -0.35 - a * 1.15 - s * 0.25 * a, rsx: -0.1 - s * 1.05 * A, rsz: -0.2, rtw: 0.25, rex: -0.35 - a * 1.15 + s * 0.25 * a, lc: 0.45, rc: 0.45,
    });
    const u = p.t, still = 1 - clamp(speed / 1.5, 0, 1);
    if (g.lineup || (g.phase === 'tip' && !(Math.abs(p.x) < 2))) Object.assign(T, IDLES[W.idle](t));
    else if (!has && g.phase === 'play' && g.offense !== p.team && p.state === 'run') {
      Object.assign(T, { by: T.by - 0.13, lx: 0.34, hx: -0.3, lhz: 0.32, rhz: -0.32, lkx: T.lkx + 0.34, rkx: T.rkx + 0.34, lhx: T.lhx - 0.18, rhx: T.rhx - 0.18, lc: 0.12, rc: 0.12, li: 0.05, ri: 0.05,
        ...arms([-0.75 + Math.sin(t * 5) * 0.12, 0.95, 0, -0.6], [-0.75 - Math.sin(t * 5) * 0.12, 0.95, 0, -0.6]), lwx: -0.5, rwx: -0.5 });
    }
    switch (p.state) {
      case 'run':
        if (has) {
          const d = this.dribble(time, speed);
          Object.assign(T, { by: T.by - 0.1, lx: T.lx + 0.1, hx: -0.28, rsx: -0.5 - d * 0.3, rsz: -0.26, rtw: 0, rex: -0.75 - d * 0.42, rwy: 1.4, rwx: -0.35 + d * 0.5, rc: 0.1, ri: 0.1, lsx: -0.55, lsz: 0.6, ltw: -0.5, lex: -1.25, lhz: 0.2, rhz: -0.2 });
          if (still > 0.5) { T.lhx -= 0.25; T.rhx += 0.12; T.hy = Math.sin(t * 1.6) * 0.3; }      // sizing you up
        } else if (g.phase === 'scored' || g.phase === 'over') {
          if (g.scorer === p || (g.phase === 'over' && g.winner === p.team)) Object.assign(T, a > 0.5 ? { ...arms([T.lsx, 0.2, 0.25, T.lex], PARTIES[W.party](t, g.phaseT).rsx < -1.4 ? [-2.7, 0.2, 0, -0.3] : [T.rsx, 0.2, 0.25, T.rex]), rc: 1, ri: 0 } : { ...PARTIES[W.party](t, g.phase === 'over' ? g.phaseT % 2 : g.phaseT) });
          else if (g.phase === 'over') Object.assign(T, { ...arms([-2.5, 0.75, 0.6, -2.1]), hx: 0.3, lx: 0.1 });     // hands on head
          else if (g.scorer?.team === p.team) Object.assign(T, { rsx: -2.5 + Math.sin(t * 9) * 0.3, rsz: -0.25, rex: -0.5, rc: 1 });
        }
        break;
      case 'shoot': {
        const up = clamp(u / 0.2, 0, 1), gone = !has;
        Object.assign(T, { lx: -0.06, ty: 0.12, by: 0, lhx: -0.12, rhx: -0.3, lkx: 0.25, rkx: 0.55, hx: -0.22, rsx: -1.3 - 1.25 * up, rsz: 0.02, rtw: 0, rex: gone ? -0.12 : -1.5 + up * 0.35, rwx: gone ? 1.2 : -0.95, rwy: 1.4, rc: 0.1, ri: 0.1,
          lsx: -1.3 - 0.95 * up, lsz: 0.16, ltw: -0.35, lex: gone ? -0.8 : -1.3, lc: 0.05, li: 0.05 });
        break;
      }
      case 'jump': Object.assign(T, { by: 0.02, lx: -0.03, hx: -0.3, ...arms([-2.95, 0.14, 0, -0.1], [-3.05, 0.1, 0, -0.05]), lc: 0, rc: 0, lhx: 0.12, rhx: -0.5, lkx: 0.75, rkx: 1.0, ty: 0.1 }); break;
      case 'steal': {
        const f = Math.sin(clamp(u / 0.42, 0, 1) * Math.PI);
        Object.assign(T, p.shove
          ? { lx: 0.2 + 0.25 * f, ...arms([-1.5, 0.08, 0, -1.4 + 1.4 * f]), lwx: -1.1, rwx: -1.1, lc: 0, rc: 0, lhx: -0.8, rhx: 0.5, lkx: 0.8 }
          : { lx: 0.35 + 0.35 * f, ty: 0.65 * f, rsx: -1.4, rsz: 0.2, rex: -0.12, rc: 0, lsx: 0.35, lsz: 0.7, lhx: 0.55, rhx: -1.05, rkx: 1.0, lkx: 0.4, by: -0.2, hx: -0.4 });
        break;
      }
      case 'trick': {
        const k = clamp(u / 0.42, 0, 1), w = Math.sin(k * Math.PI), z = Math.sin(k * Math.PI * 2);
        Object.assign(T, { by: -0.25 * w, lhz: 0.42, rhz: -0.42, lhx: -0.6, rhx: -0.6, lkx: 1.0, rkx: 1.0, lx: 0.34, rsx: -0.7, rex: -0.6, lsx: -0.7, lex: -0.6, rwy: 1.4, lwy: -1.4, lc: 0.1, rc: 0.1, hx: -0.35 });
        if (p.kind === 1) T.spin = k * Math.PI * 2;
        else if (p.kind === 2) Object.assign(T, { rsx: 0.8 * w, lsx: 0.8 * w, ty: 0.8 * w });
        else Object.assign(T, { lz: z * 0.42, ty: z * 0.9, hy: -z * 0.7, lhx: -0.5 - z * 0.5, rhx: -0.5 + z * 0.5 });
        break;
      }
      case 'stumble': {
        const w = Math.sin(u * 15) * (1.1 - u);
        Object.assign(T, { by: -0.3, lx: -0.42, lz: w * 0.55, ...arms([-1.4 + w, 1.35, 0, -0.3], [-1.4 - w, 1.35, 0, -0.3]), lc: 0, rc: 0, lhx: -1.15, rhx: 0.2 + w, lkx: 1.2, rkx: 1.3, hx: 0.2, hz: w * 0.4 });
        break;
      }
      case 'down': {
        const rise = clamp((u - 0.8) / 0.45, 0, 1), fall = clamp(u / 0.22, 0, 1) * (1 - rise);
        Object.assign(T, { flip: -1.42 * fall, by: -0.8 * fall - 0.9 * rise * (1 - rise), ...arms([-1.2, 1.2, 0, -0.4], [-0.8, 1.3, 0, -0.6]), lhx: -1.0 * fall, rhx: -0.3 * fall, lkx: 1.1, rkx: 0.5, hx: 0.3 * fall, lc: 0.1, rc: 0.1 });
        break;
      }
      case 'dunk': {
        const k = clamp((u - p.wait) / p.T, 0, 1);
        if (p.oop && u < p.wait) break;
        Object.assign(T, { by: 0, lx: 0.02, hx: -0.35, lhx: -1.35, lkx: 1.7, rhx: 0.25, rkx: 1.25, lsx: -0.5, lsz: 1.05, lex: -0.4, lc: 0, rsx: -3.35, rsz: -0.08, rtw: 0, rex: -0.85, rwy: 1.4, rwx: -0.3, rc: 0.3, ri: 0.3, ty: 0.25 });
        if (p.kind === 1) Object.assign(T, { ...arms([-3.25, 0.02, 0, -1.0]), lhx: -1.1, rhx: -1.0, lkx: 1.6, rkx: 1.7, ty: 0 });
        if (p.kind === 2) Object.assign(T, { lhx: -0.8, rhx: 0.75, lkx: 0.5, rkx: 0.9, rsx: -3.7 + k * 0.5, lx: 0.2 });      // full gallop
        if (p.kind === 3) T.spin = k * Math.PI * 2;
        if (p.kind === 4) T.flip = -k * Math.PI * 2;
        if (k > 0.86 || p.slammed) Object.assign(T, { rsx: -2.7, rex: -0.05, rwx: 0.9, lx: 0.2 });
        if (p.slammed) Object.assign(T, { ...arms([-2.8, 0.1, 0, -0.08]), lc: 1, rc: 1, li: 1, ri: 1, lhx: -0.9, rhx: -0.55, lkx: 1.3, rkx: 1.2, by: Math.sin(time * 13) * 0.04, spin: 0, flip: 0, ty: 0 });
        break;
      }
    }
    return T;
  }

  dribble(time, speed) { return Math.abs(Math.sin(time * (6.6 + speed * 0.45))); }

  // Faces follow the game unless something just happened to them.
  think(p, g, dt) {
    this.moodT = Math.max(0, (this.moodT || 0) - dt);
    if (this.moodT > 0) return;
    if (p.state === 'down' || p.state === 'stumble') this.setMood('shock');
    else if (p.state === 'dunk' || p.fire) this.setMood(p.slammed ? 'hype' : 'grit');
    else if (g.phase === 'over') this.setMood(g.winner === p.team ? 'hype' : 'shock');
    else if (g.phase === 'scored') this.setMood(g.scorer === p ? 'hype' : g.scorer?.team === p.team ? 'hype' : 'grit');
    else this.setMood(['shoot', 'jump', 'steal', 'trick'].includes(p.state) || p.sprint ? 'grit' : 'cool');
  }

  update(p, g, dt, time, alpha) {
    const speed = Math.hypot(p.vx, p.vz);
    this.phase += dt * (3 + speed * 1.7);
    this.think(p, g, dt);
    this.apply(this.target(p, g, time), dt);
    this.root.position.set(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha, p.pz + (p.z - p.pz) * alpha);
    // Winners turn to the camera once it's over.
    if (g.phase === 'over' && g.winner === p.team) { const d = Math.atan2(Math.sin(0.15 - p.face), Math.cos(0.15 - p.face)); p.face += d * (1 - Math.exp(-dt * 5)); }
    this.root.rotation.y = p.face;
    // Loose hair trails behind the movement.
    const f = p.vx * Math.sin(p.face) + p.vz * Math.cos(p.face), r = p.vx * Math.cos(p.face) - p.vz * Math.sin(p.face), k = 1 - Math.exp(-dt * 7);
    this.sway.x += (clamp(f * 0.085 - p.vy * 0.09, -0.8, 1) + Math.sin(this.phase * 2) * 0.05 - this.sway.x) * k; this.sway.z += (clamp(-r * 0.07, -0.5, 0.5) - this.sway.z) * k;
    this.b.hair.rotation.set(this.sway.x, 0, this.sway.z);
  }

  apply(T, dt) {
    const k = 1 - Math.exp(-dt * 19), P = this.pose, b = this.b;
    for (const j of JOINTS) P[j] = j === 'spin' || j === 'flip' ? T[j] : P[j] + (T[j] - P[j]) * k;
    b.body.position.y = J.body + P.by;
    b.body.rotation.set(P.lx * 0.45 + P.flip, P.spin, P.lz, 'YXZ');
    b.torso.rotation.set(P.tx + P.lx * 0.55, P.ty, 0);
    b.head.rotation.set(P.hx, P.hy - P.ty * 0.7, P.hz);
    for (const [q, s] of [['l', 1], ['r', -1]]) {
      b[q + 'Sh'].rotation.set(P[q + 'sx'], P[q + 'tw'], P[q + 'sz']); b[q + 'El'].rotation.x = P[q + 'ex'];
      b[q + 'Wr'].rotation.set(P[q + 'wx'], P[q + 'wy'], P[q + 'wz']);
      const curl = P[q + 'c'], point = Math.min(curl, P[q + 'i'] || (T[q + 'i'] === undefined ? curl : 0));
      b[q + 'Fi'].rotation.z = -s * curl * 1.7; b[q + 'Ix'].rotation.z = -s * point * 1.7;
      b[q + 'Hip'].rotation.set(P[q + 'hx'], 0, P[q + 'hz']); b[q + 'Kn'].rotation.x = P[q + 'kx'];
      b[q + 'An'].rotation.set(clamp(-(P[q + 'hx'] + P[q + 'kx'] + P.lx * 0.45) * 0.8, -0.55, 0.6), 0, -P[q + 'hz']);
    }
  }

  // Where the held ball should be drawn, in world space. Returns the dribble height, 0 at the floor.
  ballAt(p, time, out) {
    this.root.updateMatrixWorld(true);
    out.set(0, -0.12, 0); this.b.rWr.localToWorld(out);
    const fx = Math.sin(p.face), fz = Math.cos(p.face);
    if (p.state === 'run' || p.state === 'trick') {
      const d = this.dribble(time, Math.hypot(p.vx, p.vz));
      out.x += fx * 0.06; out.z += fz * 0.06;
      out.y = 0.155 + Math.max(0.2, out.y - 0.32) * d;
      return d;
    }
    out.y += 0.13;
    return 1;
  }

  free() { const q = this.parts; q.g.dispose(); q.shell.dispose(); q.mats.forEach((m) => { m.map?.dispose(); m.dispose(); }); Object.values(q.moods).forEach((t) => t.dispose()); }
  dispose() { this.root.removeFromParent(); this.skeleton.dispose(); }
}
