// Brings a character to life: a bone rig posed from game state every frame.
import * as THREE from 'three';
import { makeParts, freeParts, inkMat, BONES, J, LEG } from './body.js';
import { Drape, spareBones } from './fabric.js';
import { IDLES, PARTIES, SORES, TRIPS, FALLS, arms } from './poses.js';
import { SLAMS, slamPose } from './dunks.js';
import { show, solve, mirror } from './showcase.js';
import { EXTRA_FACES, perform, sizeUp, single, LEFT } from './routine.js';
import { clamp, HOOP_X, INTRO, RIM_Y, SIZE, TRICK_T, SHOT_IDEAL, SIGNATURE, signature } from './sim.js';
import { THAW } from './finale.js';
import { carry, mannerFor, settle, tempo } from './manner.js';
import { BONES as MOVERS, CLIPS, sample, flipSides, bounce, gait } from './moves.js';

// Rig parts by group, so a pose can borrow just the legs, or just the arms, from the recordings.
const GROUP = { body: 'core', torso: 'core', head: 'head', lSh: 'arms', lEl: 'arms', rSh: 'arms', rEl: 'arms' }, Q = MOVERS.map(() => new THREE.Quaternion()), ID = new THREE.Quaternion(), QT = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P3 = new THREE.Vector3();
// Keeps heads out of each other when somebody is being guarded tightly. Whoever hasn't got the ball leans back from the hips,
// a little more each frame until there is daylight, then lets go slowly. list: ballers with their players, after they have all moved.
const SKULL = 0.158, HA = new THREE.Vector3(), HB = new THREE.Vector3();
export function apart(ballers, g, dt) {
  const busy = (p) => p.state === 'dunk' || p.state === 'down' || g.ball.holder === p;
  for (const b of ballers) if (b.shy) { const k = Math.exp(-dt * 2.5); b.shy.x *= k; b.shy.z *= k; }
  for (let i = 0; i < ballers.length; i++) for (let j = i + 1; j < ballers.length; j++) {
    const p = g.players[i], q = g.players[j], A = ballers[i], B = ballers[j];
    if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 > 2.2 || busy(p) && busy(q)) continue;
    A.b.head.updateWorldMatrix(true, false); B.b.head.updateWorldMatrix(true, false);
    A.b.head.localToWorld(HA.set(0, 0.17, 0)); B.b.head.localToWorld(HB.set(0, 0.17, 0));
    let x = HA.x - HB.x, z = HA.z - HB.z, d = Math.hypot(x, z);
    // A little early if they are closing fast, or two players running past each other would already have collided.
    const soon = clamp(-(x * (p.vx - q.vx) + z * (p.vz - q.vz)) / (d || 1), 0, 5) * 0.07, close = SKULL * (A.root.scale.y + B.root.scale.y) + 0.07 + soon - HA.distanceTo(HB); if (close <= 0) continue;
    if (d < 0.03) { x = p.x - q.x; z = p.z - q.z; d = Math.hypot(x, z) || 1; }
    const push = Math.min(close * dt * 24, dt * 2.6) / d, share = busy(p) ? 0 : busy(q) ? 1 : 0.5;
    for (const [b, w] of [[A, share], [B, share - 1]]) if (w) { const s = b.shy ??= { x: 0, z: 0 }; s.x += x * push * w * 1.6; s.z += z * push * w * 1.6; const m = Math.hypot(s.x, s.z); if (m > 0.5) { s.x *= 0.5 / m; s.z *= 0.5 / m; } }
  }
}

const EASED = [...MOVERS, 'lWr', 'rWr'];      // the recordings stop at the elbow, but wrists have to carry over between moves too
const JOINTS = ['by', 'lx', 'lz', 'spin', 'flip', 'tx', 'ty', 'hx', 'hy', 'hz', 'lsx', 'lsz', 'ltw', 'lex', 'rsx', 'rsz', 'rtw', 'rex',
  'lhx', 'lhz', 'lkx', 'rhx', 'rhz', 'rkx', 'lwx', 'lwy', 'lwz', 'rwx', 'rwy', 'rwz', 'lc', 'rc', 'li', 'ri'];

// Half of an arm's swing, without its twist. Half a turn has no single middle, so it is measured from a direction out to
// the side: the only pose left without an answer is an arm pointing up and across the head, where arms never go.
function halfway(s) {
  const from = new THREE.Vector3(s * 1.8, -1, 0.2).normalize(), d = new THREE.Vector3(), rest = new THREE.Quaternion();
  const mid = (out) => out.setFromUnitVectors(from, d.add(from).normalize());
  d.set(0, -1, 0); mid(rest).invert();
  return (arm, out) => { d.set(0, -1, 0).applyQuaternion(arm); return mid(out).multiply(rest); };
}

const SOLE = J.hip - J.knee - J.ankle, LEGS = [['lHip', 'lKn', 'lAn'], ['rHip', 'rKn', 'rAn']], M1 = new THREE.Matrix4();      // SOLE: from the ankle bone down to the floor in a flat shoe
const ease = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); }, SIDE = { 1: 'l', [-1]: 'r' }, V1 = new THREE.Vector3(), A1 = new THREE.Vector3(), A2 = new THREE.Vector3(), A3 = new THREE.Vector3(), M2 = new THREE.Matrix4(), Q2 = new THREE.Quaternion();
export class Baller {
  constructor(def, crew, moods, own) {
    this.def = def; this.crew = crew;
    this.phase = def.num; this.pose = Object.fromEntries(JOINTS.map((j) => [j, 0]));
    this.parts = makeParts(def, crew, moods, own);
    this.rig(def);
    const bones = BONES.map((n) => this.b[n]), spare = spareBones();
    this.skeleton = new THREE.Skeleton([...bones, ...spare], [...bones.map((b) => b.matrixWorld.clone().invert()), ...spare.map(() => new THREE.Matrix4())]);
    for (const [geo, mat, main] of [[this.parts.g, this.parts.mats, true], [this.parts.shell, inkMat, false]]) {
      const m = new THREE.SkinnedMesh(geo, mat);
      m.frustumCulled = false; m.castShadow = main; m.receiveShadow = false;
      this.root.add(m); m.bind(this.skeleton, new THREE.Matrix4());
    }
    this.root.scale.setScalar(def.h / 1.98 * (def.street ? 1 : SIZE));
    this.cloth = new Drape(this);
    this.setMood('cool');
  }

  // Bones and motion state, which work without the mesh.
  rig(def) {
    this.root = new THREE.Group();
    const b = this.b = {}, bone = (name, parent, x, y, z) => { b[name] = new THREE.Bone(); b[name].position.set(x, y, z); parent.add(b[name]); return b[name]; };
    bone('body', this.root, 0, J.body, 0); bone('torso', b.body, 0, J.torso - J.body, 0);
    bone('head', b.torso, 0, J.neck - J.torso, 0); bone('hair', b.head, 0, 0.2, -0.08);
    for (const [k, s] of [['l', 1], ['r', -1]]) {
      const h = 1.1 * (0.86 + def.body.m * 0.14);
      bone(k + 'Sh', b.torso, s * (0.2 * def.body.w + 0.012), J.sh - J.torso, -0.006).rotation.order = 'XZY';
      // Turns half as far as the arm whenever the rig updates, so a shoulder raised overhead keeps its shape instead of folding flat.
      const arm = b[k + 'Sh'], half = bone(k + 'Sd', b.torso, ...arm.position), midway = halfway(s);
      half.updateMatrix = function () { midway(arm.quaternion, this.quaternion); THREE.Object3D.prototype.updateMatrix.call(this); };
      bone(k + 'El', b[k + 'Sh'], 0, -J.elbow, 0); bone(k + 'Wr', b[k + 'El'], 0, -J.wrist, 0.006).rotation.order = 'YXZ';
      bone(k + 'Fi', b[k + 'Wr'], 0, -0.1 * h, 0); bone(k + 'Ix', b[k + 'Wr'], 0, -0.1 * h, 0);
      // Fold the fingertips into the palm on a fist, leaving a pointing index independent.
      for (const digit of ['Fi', 'Ix']) {
        const base = b[k + digit], tip = bone(k + digit + 'Tip', base, -s * 0.009 * h, -0.04 * h, 0);
        tip.updateMatrix = function () {
          tip.rotation.z = base.rotation.z * Math.min(0.94, 0.22 + Math.abs(base.rotation.z) * 0.45);
          THREE.Object3D.prototype.updateMatrix.call(this);
        };
      }
      // The thumb rests beside the palm and swings across the front of the fingers as they close.
      const fist = b[k + 'Fi'], open = new THREE.Vector3(-s * 0.3, -0.83, 0.42).normalize(), shut = new THREE.Vector3(-s * 0.7, -0.6, -0.34).normalize();
      const wrap = new THREE.Quaternion().setFromUnitVectors(open, shut), rest = new THREE.Quaternion(), thumb = bone(k + 'Th', b[k + 'Wr'], -s * 0.006 * h, -0.024 * h, 0.031 * h);
      thumb.updateMatrix = function () {
        thumb.quaternion.copy(rest).slerp(wrap, clamp(Math.abs(fist.rotation.z) / 1.85, 0, 1) ** 1.3);
        THREE.Object3D.prototype.updateMatrix.call(this);
      };
      bone(k + 'Hip', b.body, s * 0.098 * (0.75 + 0.25 * def.body.w), J.hip - J.body, 0);
      bone(k + 'Kn', b[k + 'Hip'], 0, -J.knee, 0); bone(k + 'An', b[k + 'Kn'], 0, -J.ankle, 0);
    }
    this.root.updateMatrixWorld(true);
    this.last = EASED.map(() => new THREE.Quaternion()); this.gap = EASED.map(() => new THREE.Quaternion());
    Object.assign(this, { key: '', clip: null, u: 0, ease: 1, easeT: 0.2, hipAt: new THREE.Vector3(), hipGap: new THREE.Vector3(), tilt: { x: 0, z: 0, vx: 0, vz: 0 }, dip: 0, dipV: 0, side: 0, look: 0, ballUp: 1 });
    this.sway = { x: 0, z: 0 }; this.grip = new THREE.Vector3();
    // The hand on the ball, how long the player has stood sizing it up, and where the ball was last drawn.
    Object.assign(this, { hand: 0, from: 0, froms: {}, sizeT: 0, low: 0, plan: null, planBall: new THREE.Vector3(), ballMode: '', ballLast: new THREE.Vector3(), ballGap: new THREE.Vector3(), ballEase: 1 });
  }

  setMood(m) { if (this.mood !== m) { this.mood = m; this.parts.mats[2].map = this.parts.face(m); } }
  react(mood, secs) { this.moodT = secs; this.setMood(mood); }
  // A gesture to go with it: 'sore' for whoever got beaten, 'proud' for whoever did it.
  feel(way) { this.act = { way, t: 0 }; }
  // What their body is saying right now, if they have a moment to say it. Never with the ball, never at a run.
  gesture(p, g, speed, has) {
    if (p.state !== 'run' || has || g.lineup) return null;
    if (g.phase === 'over') return g.winner === p.team ? null : 'sore';
    if (this.act && speed < 3) return this.act.way;
    return g.phase === 'scored' && g.scorer && g.scorer.team !== p.team && p !== g.inbounder && speed < 1.5 && g.phaseT < 1.9 ? 'sore' : null;
  }

  // Hand-posed layer: attitude, celebrations and the moves nobody has recorded. The recordings carry everything else.
  target(p, g, time) {
    const W = this.def.swag, T = {}, t = time + this.def.num * 1.7, u = p.t, has = g.ball.holder === p, speed = Math.hypot(p.vx, p.vz), says = this.says = this.gesture(p, g, speed, has);
    for (const j of JOINTS) T[j] = 0;
    Object.assign(T, { by: -0.045, lx: W.lean, lhx: -0.24, rhx: -0.24, lkx: 0.34, rkx: 0.34, lhz: 0.1, rhz: -0.1, lsx: -0.1, rsx: -0.1, lsz: 0.2, rsz: -0.2, lex: -0.35, rex: -0.35, lc: 0.4, rc: 0.4 });
    if (g.lineup || (g.phase === 'tip' && !(Math.abs(p.x) < 2))) Object.assign(T, IDLES[W.idle](t));
    if (p.state !== 'dunk' || (p.kind < 3)) this.wound = null;
    switch (p.state) {
      case 'run':
        if (this.inb) Object.assign(T, { ...arms([-1.05, 0.32, 0.55, -1.25]), lwy: -0.5, rwy: 0.5, lc: 0.25, rc: 0.25 });      // two hands on it, looking for a cutter
        else if (has) { const d = -0.35 + this.ballUp * 0.5; Object.assign(T, this.hand ? { lwy: -1.4, lwx: d, lc: 0.1, li: 0.1 } : { rwy: 1.4, rwx: d, rc: 0.1, ri: 0.1 }); }
        else if (says) Object.assign(T, (says === 'sore' ? SORES[W.sore] : PARTIES[W.party])(t, this.act?.t ?? (g.phase === 'over' ? g.phaseT % 3 : g.phaseT)));
        else if (g.phase === 'scored' || g.phase === 'over') {
          const won = g.phase === 'over' ? g.winner === p.team : g.scorer?.team === p.team;
          if (g.scorer === p || (g.phase === 'over' && won)) Object.assign(T, speed > 3.5 ? { ...arms([-0.5, 0.2, 0.25, -1], PARTIES[W.party](t, g.phaseT).rsx < -1.4 ? [-2.7, 0.2, 0, -0.3] : [-0.6, 0.2, 0.25, -1]), rc: 1, ri: 0 } : PARTIES[W.party](t, g.phase === 'over' ? g.phaseT % 2 : g.phaseT));
          else if (won) Object.assign(T, { ...arms([-0.4, 0.2, 0.2, -0.9], [-2.5 + Math.sin(t * 9) * 0.3, 0.25, 0, -0.5]), rc: 1 });
        } else if (g.phase === 'play' && g.offense !== p.team) Object.assign(T, { lc: 0.05, rc: 0.05, li: 0.05, ri: 0.05, lwx: -0.5, rwx: -0.5 });
        break;
      case 'shoot': {
        Object.assign(T, { rwx: has ? -0.95 : 1.2, rwy: 1.4, rc: 0.1, ri: 0.1, lc: 0.05, li: 0.05 });
        if (p.partyShot) {
          // Coil across the chest, then kick out into a one-handed sky hook.
          const lift = has ? clamp(u / SHOT_IDEAL, 0, 1) : 1, coil = 1 - lift;
          Object.assign(T, { by: -0.16 * coil, lx: 0.25 * coil - 0.18 * lift,
            ty: -0.85 * coil + 0.25 * lift, hx: -0.35, lz: 0.16 * lift,
            ...arms([-1.3 + lift, 0.2 + lift, 0.75 * coil, -1.1 * coil],
              [-1.1 - 1.68 * lift, 0.35, 0.8 * coil, -1.36 * coil - 0.12]),
            lhx: -1.2 * lift, lkx: 1.25 * lift, rhx: 0.36 * lift, rkx: 0.7 });
        }
        break;
      }
      case 'trick': {
        Object.assign(T, { rwy: 1.4, lwy: -1.4, lc: 0.1, rc: 0.1 });
        break;
      }
      case 'jump':
        if (g.phase === 'tip') Object.assign(T, { hx: -0.48, ...arms([-2.53, 0, 0, -0.12], [0.3, 0.5, 0, -0.65]), lc: 0 });
        else Object.assign(T, { hx: -0.3, ...arms([-2.95, 0.14, 0, -0.1], [-3.05, 0.1, 0, -0.05]), lc: 0, rc: 0 });
        break;
      case 'steal': {
        const f = Math.sin(clamp(u / 0.42, 0, 1) * Math.PI);
        Object.assign(T, p.shove
          ? { lx: 0.2 + 0.25 * f, ...arms([-1.5, 0.08, 0, -1.4 + 1.4 * f]), lwx: -1.1, rwx: -1.1, lc: 0, rc: 0, lhx: -0.8, rhx: 0.5, lkx: 0.8 }
          : { lx: 0.35 + 0.35 * f, ty: 0.65 * f, rsx: -1.4, rsz: 0.2, rex: -0.12, rc: 0, lsx: 0.35, lsz: 0.7, lhx: 0.55, rhx: -1.05, rkx: 1.0, lkx: 0.4, by: -0.2, hx: -0.4 });
        break;
      }
      case 'stumble': Object.assign(T, TRIPS[W.trip](u)); break;
      case 'down': {
        const rise = clamp((u - 0.8) / 0.45, 0, 1), fall = clamp(u / 0.22, 0, 1) * (1 - rise);
        Object.assign(T, { lc: 0.1, rc: 0.1 }, FALLS[W.fall](fall)); T.by -= 0.9 * rise * (1 - rise);
        break;
      }
      case 'dunk': {
        const k = clamp((u - p.wait) / p.T, 0, 1);
        if (p.oop && u < p.wait) break;
        Object.assign(T, { by: 0, lx: 0.02, hx: -0.35, lhx: -1.35, lkx: 1.7, rhx: 0.25, rkx: 1.25, lsx: -0.5, lsz: 1.05, lex: -0.4, lc: 0, rsx: -3.35, rsz: -0.08, rtw: 0, rex: -0.85, rwy: 1.4, rwx: -0.3, rc: 0.3, ri: 0.3, ty: 0.25 });
        if (p.kind === 1) Object.assign(T, { ...arms([-3.25, 0.02, 0, -1.0]), lhx: -1.1, rhx: -1.0, lkx: 1.6, rkx: 1.7, ty: 0 });
        if (p.kind === 2) Object.assign(T, { lhx: -0.8, rhx: 0.75, lkx: 0.5, rkx: 0.9, rsx: -3.7 + k * 0.5, lx: 0.2 });      // full gallop
        const turn = clamp((k - 0.16) / 0.84, 0, 1) * Math.PI * 2;      // not straight away: held on, it becomes a signature instead
        if (p.kind === 3) T.spin = turn;
        if (p.kind === 4) T.flip = -turn;
        if (p.kind >= 3 && p.kind !== SIGNATURE.kind) this.wound = { spin: T.spin, flip: T.flip };      // how far round they had got, to come out of it smoothly
        const own = signature(p);
        if (own) {
          const m = clamp((k - p.sigK) / (0.72 - p.sigK), 0, 1), move = slamPose(this.def, m); Object.assign(T, move);
          if (this.wound) { const w = 1 - THREE.MathUtils.smoothstep(m, 0, 0.55); T.spin += this.wound.spin * w; T.flip += this.wound.flip * w; }
          if (p.oop && g.ball.holder !== p) Object.assign(T, { rsx: -2.7, rsz: -0.15, rtw: 0, rex: -0.25 });      // hand up for the lob, whatever the rest is doing
        } else if (!p.slammed) {              // gather, stretch, then whip the arm through
          const load = Math.sin(clamp(k / 0.55, 0, 1) * Math.PI / 2), hang = Math.sin(k * Math.PI);
          T.rsx += (1 - load) * 1.9 - hang * 0.25; T.rex -= (1 - load) * 1.1 + hang * 0.35; T.lx += 0.22 - k * 0.42; T.ty += (k - 0.5) * 0.7 * (p.kind === 1 ? 0.3 : 1);
          T.lhx -= hang * 0.35; T.lkx += hang * 0.35; T.rhx += (k - 0.4) * 0.5; T.rkx += hang * 0.3; T.lsx -= hang * 0.5; T.lsz += hang * 0.35; if (p.kind === 1) T.lsx = T.rsx;
        }
        if (p.partyShot && !p.slammed) {
          // Tuck both knees and windmill the ball up behind the back.
          const tuck = Math.sin(Math.PI * k);
          Object.assign(T, { spin: 0, flip: 0, ty: -0.7 * tuck, lx: -0.2 * tuck,
            lhx: -1.7 * tuck, rhx: -1.1 * tuck, lkx: 1.9 * tuck, rkx: 1.7 * tuck,
            ...arms([-0.9, 1.38, 0, -0.2], [-1.2 + 4.55 * k, 0.65 * tuck, 0, -0.2]) });
        }
        if (k > 0.86 || p.slammed) Object.assign(T, { rsx: p.partyShot ? 2 * Math.PI - 2.7 : -2.7, rex: -0.05, rwx: 0.9, lx: 0.2 });
        if (p.slammed) { const s = Math.sin((u - p.hangT) * 11) * 0.4; T.lhx = -0.5 + s; T.rhx = -0.3 + s; T.lkx = 0.9 - s; T.rkx = 1 - s * 0.6; T.lx = -0.1 - s * 0.3; }      // swing on the rim
        if (p.slammed) Object.assign(T, { ...arms([-2.8, 0.1, 0, -0.08]), lc: 1, rc: 1, li: 1, ri: 1, lhx: -0.9, rhx: -0.55, lkx: 1.3, rkx: 1.2, by: Math.sin(time * 13) * 0.04, spin: 0, flip: 0, ty: 0 }, own ? { hy: 0, lz: 0, ...SLAMS[W.slam].hang(u - p.hangT) } : {});
        break;
      }
    }
    // Keep the elbow moving forward through the rim instead of interpolating
    // backward by a whole turn when the hang pose takes over.
    if (p.state === 'dunk' && p.partyShot && p.slammed) T.rsx += Math.PI * 2;
    return T;
  }

  // Ball handling: which hand has it, and the moves solved from the ball backwards instead of played from a recording.
  handle(p, g, dt) {
    const has = g.ball.holder === p, sp = Math.hypot(p.vx, p.vz), live = has && g.phase === 'play' && !g.lineup && !g.podium;
    this.plan = null; this.sizing = false;
    if (!has) { this.hand = 0; this.side = 0; this.ballMode = ''; } else if (p.state !== 'run' && p.state !== 'trick') this.hand = +(p.state === 'dunk' && signature(p) && !p.slammed && (((p.t - p.wait) / p.T - p.sigK) / (0.72 - p.sigK)) < (SLAMS[this.def.swag.slam].left || 0));
    if (has && p.state === 'trick' && this.trick !== p.trickN) this.from = this.froms[p.trickN] ??= this.hand;      // remembered, so a replay starts from the same hand
    // Standing with a live dribble: size the defender up.
    this.sizeT = live && p.state === 'run' && sp < 0.6 ? this.sizeT + dt : 0;
    if (this.sizeT > 0.12) {
      if (!this.sized) { this.sized = sizeUp(p.idx, this.def); this.from = this.hand; }
      this.plan = perform(p.idx, this.def, this.sizeT - 0.12, this.sized); this.sizing = true;
      this.hand = (this.plan.hands[LEFT] > 0.5 ? 1 : 0) ^ this.from;
    } else this.sized = null;
    if (has && p.state === 'trick' && p.kind >= 2) this.plan = single(p.idx, this.def, p.kind === 2 ? 'back' : 'legs', p.t / TRICK_T);
    if (this.plan) { solve(this, p.idx, this.plan, this.planBall); if (this.from) mirror(this.b, this.planBall); this.grip.copy(this.b.body.position); }
    // A handler on the move stays low over the ball.
    this.low += ((live && !this.plan && (p.state === 'run' || p.state === 'trick') ? (sp < 3 ? 0.07 : 0.045) : 0) - this.low) * (1 - Math.exp(-dt * 8));
  }

  // Pick the recording for this moment and move its playhead. Returns how much of each body part it drives.
  choose(p, g, dt) {
    const has = g.ball.holder === p, sp = Math.hypot(p.vx, p.vz), full = { core: 1, legs: 1, arms: 1, head: has ? 0.3 : 0.7 }, still = sp < 0.6;
    const play = (name, u) => { this.name = name; this.u = clamp(u, 0, 1); };
    if (this.sizing) { this.name = 'dstand'; return null; }
    if (p.state === 'shoot' && p.partyShot) return null;
    if (p.state === 'shoot') { play('shoot', (0.1 + p.t * 1.02) / CLIPS.shoot.t); return full; }
    if (p.state === 'trick') {
      if (this.trick !== p.trickN) { this.trick = p.trickN; const c = Math.cos(p.face), s = Math.sin(p.face), left = (p.vx * c - p.vz * s > 0) !== (this.from === 1); this.move = p.kind === 1 ? (left ? 'spinL' : 'spinR') : p.kind === 3 ? 'fake' : left ? 'crossL' : 'crossR'; }
      play(this.move, p.t / TRICK_T);
      if (p.kind >= 2) { if (has && p.t > TRICK_T * 0.6) this.hand = 1 - this.from; return { core: 0, legs: p.kind === 2 ? 1 : 0, arms: 0, head: 0.3 }; }
      if (has && !this.move.startsWith('spin') && this.u > CLIPS[this.move].hits[0]) this.hand = 1 - this.from;
      return full;
    }
    if (p.state === 'jump') { play('hop', (0.3 + p.t * 0.62) / CLIPS.hop.t); return { core: 0.8, legs: 1, arms: 0, head: 0.3 }; }
    if (p.state === 'dunk') {
      const k = clamp((p.t - p.wait) / p.T, 0, 1); play('layup', (0.2 + k * 0.5) / CLIPS.layup.t);
      return p.partyShot || p.slammed || p.kind > 1 ? null : { core: 1 - k * 0.6, legs: 1 - k * 0.35, arms: 0.45 * (1 - k), head: 0 };
    }
    if (p.state === 'down' || p.state === 'stumble') return null;
    if (this.inb) { const name = gait(p, false, false, this.name), c = CLIPS[name]; if (name !== this.name) this.u = 0; this.name = name; this.u = (this.u + dt / c.t) % 1; return { core: 0.6, legs: 1, arms: 0, head: 0.3 }; }
    const set = g.phase === 'tip' && g.phaseT > INTRO, guarding = set || !has && g.phase === 'play' && g.offense !== p.team, name = gait(p, has, guarding || p.state === 'steal', this.name), c = CLIPS[name]; this.guarding = guarding;
    const moving = c.v > 0.8, from = CLIPS[this.name];
    if (name !== this.name && !(moving && from?.loop && from.v > 0.8)) this.u = Math.random() * 0.2;      // otherwise keep the stride
    this.name = name;
    this.u = (((this.u + (name === 'back' ? -1 : 1) * dt / c.t * (moving ? clamp(sp / c.v, 0.75, 1.85) * tempo(this.def, this.manner) : 1)) % 1) + 1) % 1;
    if (g.lineup || g.podium && !still || (g.phase === 'tip' && !set)) return { core: 0.4, legs: 0.35, arms: 0, head: 0.4 };
    if (p.state === 'steal') return { core: 0.35, legs: 0.6, arms: 0, head: 0 };
    if (this.says || !has && (g.phase === 'over' || (g.phase === 'scored' && g.scorer?.team === p.team))) return { core: still ? 0.15 : 0.8, legs: still ? 0 : 1, arms: 0, head: 0 };
    return full;
  }

  // The recordings dribble right-handed, so a left-handed dribble plays them in a mirror. A move keeps the side it began on.
  flipped(p) { return (p.state === 'trick' ? this.from : p.state === 'run' && this.hand) === 1; }

  // Lay the recording over the hand-made pose, then carry over whatever motion was already there.
  blend(p, g, dt) {
    const w = this.choose(p, g, dt), b = this.b, c = CLIPS[this.name], has = g.ball.holder === p, way = this.manner = mannerFor(p, g, this.name, this.guarding, !w || this.plan || this.inb || g.lineup || g.podium), key = p.state + (way === 'run' || way === 'guard' ? '' : way) + (w ? this.name + (this.flipped(p) ? 'L' : '') : this.sizing ? 'size' : '') + (this.plan ? 'p' : '') + (p.slammed ? 1 : 0) + (this.says || (g.phase === 'scored' && g.scorer?.team === p.team ? 's' : '')) + (p.state === 'dunk' && signature(p) ? 'own' : '') + (p.state === 'trick' ? p.trickN : '');
    const hip = P3.set(b.body.position.x, b.body.position.y - J.body, b.body.position.z);
    this.set = settle(this.set || 0, way, this.name, this.guarding, dt);
    if (w) { const m = sample(c, this.u, Q).multiplyScalar(LEG / 0.85); if (this.flipped(p)) flipSides(Q, m); hip.lerp(m, w.legs); MOVERS.forEach((n, i) => b[n].quaternion.slerp(Q[i], w[GROUP[n] || 'legs'])); carry(b, hip, this.def, way, this.name, w, p, has, this.hand === 1, this.set); if (this.low > 0.002) this.bend(this.low, hip); }
    if (key !== this.key) {                    // new move: remember how far we are from it, and let that fade
      this.easeT = { shoot: 0.14, trick: 0.12, dunk: 0.16, steal: 0.1, jump: 0.12, down: 0.1, stumble: 0.12 }[p.state] || (this.key ? 0.24 : 0.001); this.ease = 0; this.key = key;
      EASED.forEach((n, i) => this.gap[i].copy(this.last[i]).multiply(QT.copy(b[n].quaternion).invert())); this.hipGap.copy(this.hipAt).sub(hip);
    }
    this.ease = Math.min(1, this.ease + dt / this.easeT);
    const left = (1 - this.ease) ** 2 * (1 + 2 * this.ease);
    EASED.forEach((n, i) => { const q = b[n].quaternion; if (left > 0) q.premultiply(QT.copy(ID).slerp(this.gap[i], left)); this.last[i].copy(q); });
    hip.addScaledVector(this.hipGap, left); this.hipAt.copy(hip);

    // Knees soak up landings and hard stops.
    this.dipV += (-this.dip * 240 - this.dipV * 19) * dt; this.dip = clamp(this.dip + this.dipV * dt, -0.05, 0.26);
    if (this.dip > 0.004 && w && p.y <= 0) this.bend(this.dip, hip);
    hip.y -= this.plant(p, hip, dt);
    b.body.position.set(hip.x, J.body + hip.y, hip.z);
    // Leaning away from somebody's face (see apart, below).
    const shy = this.shy, far = shy ? Math.hypot(shy.x, shy.z) : 0;
    if (far > 0.002) { const s = Math.sin(p.face), c = Math.cos(p.face); b.torso.quaternion.premultiply(QT.setFromAxisAngle(P3.set((shy.x * s + shy.z * c) / far, 0, (shy.z * s - shy.x * c) / far), far)); b.head.quaternion.premultiply(QT.setFromAxisAngle(P3, -far * 0.6)); }
    // Where the hips ended up carries the ball along, less so near the floor.
    if (this.plan) this.planBall.addScaledVector(P3.copy(b.body.position).sub(this.grip), clamp(this.planBall.y / 0.6, 0, 1));

    // Eyes on the ball.
    const o = g.ball.holder === p ? { x: Math.sign(p.team ? -1 : 1) * 11.7, z: 0 } : g.ball, a = Math.atan2(o.x - p.x, o.z - p.z) - p.face, want = g.lineup || g.podium || !w || p.state === 'trick' ? 0 : clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1, 1) * 0.55;
    this.look += (want - this.look) * (1 - Math.exp(-dt * 9)); b.head.quaternion.premultiply(QT.setFromAxisAngle(UP, this.look));
    this.ballUp = w && c.hits ? bounce(c, this.u) : 1;
  }

  // The recordings and the hand-made poses don't agree on where the floor is, so players used to hover a hand's width above it.
  // Find the lowest point of either shoe and move the hips by that much. A shoe is never left in the floor. Settling onto it is
  // quick after a landing and slow otherwise, so a run keeps its moment off the ground. In the air this lets go, because a dunk
  // has to reach the rim.
  plant(p, hip, dt) {
    const b = this.b, up = J.body + hip.y - b.body.position.y, tilt = this.tilt, sx = Math.sin(tilt.x), cx = Math.cos(tilt.x), sz = Math.sin(tilt.z), cz = Math.cos(tilt.z);
    let low = Infinity;
    b.body.updateMatrix();
    for (const leg of LEGS) {
      M1.copy(b.body.matrix);
      for (const n of leg) { b[n].updateMatrix(); M1.multiply(b[n].matrix); }
      const e = M1.elements;
      for (let end = 0; end < 2; end++) {      // heel, then toe, with the whole body's lean on top
        const z = end ? 0.24 : -0.12, x = e[12] - SOLE * e[4] + z * e[8], y = e[13] + up - SOLE * e[5] + z * e[9], d = e[14] - SOLE * e[6] + z * e[10];
        low = Math.min(low, (x * sz + y * cz) * cx - d * sx);
      }
    }
    const free = p.y > 0 || p.state === 'dunk', want = free ? 0 : clamp(p.state === 'down' ? Math.min(0, low) : low, -0.5, 0.3), now = this.sunk ?? want;
    this.landed = free ? 0 : (this.landed ?? 1) + dt;
    return this.sunk = !free && want < now ? want : now + (want - now) * (1 - Math.exp(-dt * (free ? 10 : this.landed < 0.3 ? 35 : 5)));
  }

  // Lower the hips by d and fold the legs to match.
  bend(d, hip) { const b = this.b, a = Math.acos(1 - d / LEG); for (const q of ['l', 'r']) { b[q + 'Hip'].rotateX(-a); b[q + 'Kn'].rotateX(2 * a); b[q + 'An'].rotateX(-a); } hip.y -= d; }

  // Weight: the whole body tips into a sprint and against a hard stop, on a spring so it overshoots a little.
  lean(p, dt) {
    const s = Math.sin(p.face), c = Math.cos(p.face), ax = clamp((p.vx - (this.pvx ?? 0)) / Math.max(dt, 0.004), -40, 40), az = clamp((p.vz - (this.pvz ?? 0)) / Math.max(dt, 0.004), -40, 40), on = p.y <= 0 && p.state !== 'dunk' ? 1 : 0, l = this.tilt;
    if (dt > 0) { this.pvx = p.vx; this.pvz = p.vz; }
    const f = (ax * s + az * c) * 0.011 * on, r = -(ax * c - az * s) * 0.011 * on;
    l.vx += ((f - l.x) * 130 - l.vx * 15) * dt; l.vz += ((r - l.z) * 130 - l.vz * 15) * dt; l.x = clamp(l.x + l.vx * dt, -0.32, 0.32); l.z = clamp(l.z + l.vz * dt, -0.32, 0.32);
    this.root.rotation.set(l.x, p.face, l.z, 'YXZ');
  }

  // Faces follow the game unless something just happened to them.
  think(p, g, dt) {
    this.moodT = Math.max(0, (this.moodT || 0) - dt);
    if (this.act && ((this.act.t += dt) > 1.4 || p.state !== 'run' && this.act.t > 0.8)) this.act = null;
    if (this.moodT > 0) return;
    if (g.lineup && p.idx != null) return this.setMood(['cool', 'cool', 'grit'][p.idx]);
    if (p.state === 'down' || p.state === 'stumble') this.setMood('shock');
    else if (p.state === 'dunk' && !p.slammed && signature(p) && SLAMS[this.def.swag.slam].face) this.setMood(SLAMS[this.def.swag.slam].face);
    else if (p.state === 'dunk' || p.fire) this.setMood(p.slammed ? 'hype' : 'grit');
    else if (g.phase === 'over') this.setMood(g.winner === p.team ? 'hype' : 'shock');
    else if (g.phase === 'scored') this.setMood(g.scorer === p ? 'hype' : g.scorer?.team === p.team ? 'hype' : 'grit');
    else this.setMood(['shoot', 'jump', 'steal', 'trick'].includes(p.state) || p.sprint ? 'grit' : 'cool');
  }

  update(p, g, dt, time, alpha) {
    if (g.finale === 'freeze' && p.hit > 0 && p.hit < THAW) {      // solid ice: whatever they were doing, they still are
      this.setMood('shock'); this.root.position.set(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha, p.pz + (p.z - p.pz) * alpha); return;
    }
    const speed = Math.hypot(p.vx, p.vz);
    this.phase += dt * (3 + speed * 1.7);
    this.inb = g.phase === 'inbound' && g.ball.holder === p;
    this.lean(p, dt);      // first, so the feet are planted with the lean already in
    if (g.lineup && p.id != null && p.id === g.featured) this.perform(p, dt);
    else { this.think(p, g, dt); this.apply(this.target(p, g, time), dt); this.handle(p, g, dt); this.blend(p, g, dt); }
    if (this.was) this.settle(dt);
    if (g.finale === 'freeze' && p.hit >= THAW) this.root.rotation.z += Math.sin(p.hit * 58) * 0.035 * Math.max(0, 1 - (p.hit - THAW) / 1.4);      // out of the ice, still shivering
    if (p.y <= 0 && this.wasUp > 0.15) this.dipV = 1.9 + this.wasUp * 0.7;
    this.wasUp = p.y > 0 ? Math.max(this.wasUp || 0, p.y) : 0;
    this.root.position.set(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha, p.pz + (p.z - p.pz) * alpha);
    this.reachRim(p, g, dt);
    // Loose hair trails behind the movement.
    const f = p.vx * Math.sin(p.face) + p.vz * Math.cos(p.face), r = p.vx * Math.cos(p.face) - p.vz * Math.sin(p.face), k = 1 - Math.exp(-dt * 7);
    this.sway.x += (clamp(f * 0.085 - p.vy * 0.09, -0.8, 1) + Math.sin(this.phase * 2) * 0.05 - this.sway.x) * k; this.sway.z += (clamp(-r * 0.07, -0.5, 0.5) - this.sway.z) * k;
    this.b.hair.rotation.set(this.sway.x, 0, this.sway.z);
    this.cloth?.step(dt);
  }

  // Dunks aim at the real hoop. The hand takes the ball down through the middle of the ring, then the fingers close over the
  // front of it and the body hangs from there. The poses only have to be roughly right; this bends the arms the rest of the
  // way and brings the body along when the arms alone can't reach.
  reachRim(p, g, dt) {
    const on = p.state === 'dunk' && (p.slammed || g.ball.holder === p), k = clamp((p.t - p.wait) / p.T, 0, 1), want = !on ? 0 : p.slammed ? 1 : ease((k - 0.68) / 0.28);
    const w = this.rimW = this.rimW === undefined ? want : this.rimW + clamp(want - this.rimW, -dt * 7, dt * 14);
    if (!(w > 0.002)) return;
    const R = this.rim ??= { ball: new THREE.Vector3(), into: new THREE.Vector3(), left: new THREE.Vector3(), move: new THREE.Vector3(), hands: [1, -1].map((s) => ({ s, at: new THREE.Vector3(), way: new THREE.Vector3(), palm: new THREE.Vector3(), w: 0 })) };
    const b = this.b, size = this.root.scale.y;
    if (on) { R.x = Math.sign(this.root.position.x) * HOOP_X; R.hang = p.slammed ? ease((p.t - p.hangT) / 0.13) : 0; R.two = this.twoHands(p); R.drop = ease((k - 0.68) / 0.32); }
    const { into, left, ball, move } = R, h = R.hang;
    into.set(R.x - this.root.position.x, 0, -this.root.position.z).normalize(); left.set(into.z, 0, -into.x);
    ball.set(R.x, RIM_Y + 0.38 - 0.3 * R.drop, 0).addScaledVector(into, -0.04);
    this.root.updateMatrixWorld(true); move.set(0, 0, 0); let sum = 0;
    for (const H of R.hands) {
      const { s, at, way, palm } = H;
      // Over the ring: on top of the ball, or one hand on each side of it.
      palm.set(0, -1, 0).addScaledVector(left, R.two ? -s * 1.2 : 0).normalize(); way.copy(into).addScaledVector(palm, 0.2);
      at.copy(ball).addScaledVector(palm, -0.19).addScaledVector(into, -0.1 * size);
      // Hanging: palm against the outside of the ring, fingers up and over.
      V1.copy(into).multiplyScalar(-Math.cos(0.38)).addScaledVector(left, s * Math.sin(0.38));
      palm.lerp(P3.copy(V1).negate(), h).normalize(); way.lerp(P3.set(0, 1, 0).addScaledVector(V1, -0.2), h).addScaledVector(palm, -way.dot(palm)).normalize();
      P3.set(R.x, RIM_Y, 0).addScaledVector(V1, 0.27 + 0.045 * size); P3.y -= 0.115 * size; at.lerp(P3, h);
      H.w = s === -1 || R.two ? 1 : h; sum += H.w;
      V1.setFromMatrixPosition(b[SIDE[s] + 'Sh'].matrixWorld).sub(at).negate(); const far = V1.length(), arm = (J.elbow + J.wrist) * 0.97 * size;
      if (far > arm) move.addScaledVector(V1, (1 - arm / far) * H.w);
    }
    b.body.position.add(move.multiplyScalar(w / sum / size).applyQuaternion(QT.copy(this.root.quaternion).invert())); this.root.updateMatrixWorld(true);
    for (const H of R.hands) if (H.w > 0) this.reach(H, w * H.w);
  }

  twoHands(p) { return !p.partyShot && (signature(p) ? !!SLAMS[this.def.swag.slam].two : p.kind === 1); }

  // Bend one arm so its wrist lands on H.at with the fingers along H.way and the palm facing H.palm, all in world space.
  reach({ s, at, way, palm }, w) {
    const b = this.b, q = SIDE[s], sh = b[q + 'Sh'], el = b[q + 'El'], wr = b[q + 'Wr'], a = J.elbow, c = J.wrist;
    const to = b.torso.worldToLocal(V1.copy(at)).sub(sh.position), d = clamp(to.length(), 0.12, (a + c) * 0.999), bent = Math.acos(clamp((a * a + c * c - d * d) / (2 * a * c), -1, 1)) - Math.PI;
    // The bent arm lies in a plane across the elbow's hinge: turn that whole shape so its far end points at the target.
    to.normalize(); A1.set(1, 0, 0); A2.set(0, -a - c * Math.cos(bent), -c * Math.sin(bent)).normalize(); A3.crossVectors(A1, A2); M1.makeBasis(A1, A2, A3).transpose();
    A1.addScaledVector(to, -to.x); if (A1.lengthSq() < 1e-6) A1.set(0, 0, -to.x);      // reaching straight out sideways, along the hinge itself
    A1.normalize(); A3.crossVectors(A1, to); M2.makeBasis(A1, to, A3).multiply(M1);
    sh.quaternion.slerp(QT.setFromRotationMatrix(M2), w); el.quaternion.slerp(QT.setFromAxisAngle(A1.set(1, 0, 0), bent), w);
    sh.updateWorldMatrix(false, true);
    A1.copy(palm).multiplyScalar(-s); A2.copy(way).negate(); A3.crossVectors(A1, A2); QT.setFromRotationMatrix(M1.makeBasis(A1, A2, A3));
    wr.quaternion.slerp(QT.premultiply(el.getWorldQuaternion(Q2).invert()), w);
  }

  apply(T, dt) {
    const k = 1 - Math.exp(-dt * 19), P = this.pose, b = this.b;
    if (P.rsx > Math.PI && T.rsx < 0) P.rsx -= 2 * Math.PI;
    for (const j of JOINTS) P[j] = j === 'spin' || j === 'flip' ? T[j] : P[j] + (T[j] - P[j]) * k;
    b.body.position.set(0, J.body + P.by, 0);
    b.body.rotation.set(P.lx * 0.45 + P.flip, P.spin, P.lz, 'YXZ');
    b.torso.rotation.set(P.tx + P.lx * 0.55, P.ty, 0);
    b.head.rotation.set(P.hx, P.hy - P.ty * 0.7, P.hz);
    for (const [q, s] of [['l', 1], ['r', -1]]) {
      b[q + 'Sh'].rotation.set(P[q + 'sx'], P[q + 'tw'], P[q + 'sz']); b[q + 'El'].rotation.set(P[q + 'ex'], 0, 0);
      b[q + 'Wr'].rotation.set(P[q + 'wx'], P[q + 'wy'], P[q + 'wz']);
      const curl = P[q + 'c'], point = Math.min(curl, P[q + 'i'] || (T[q + 'i'] === undefined ? curl : 0));
      b[q + 'Fi'].rotation.z = -s * curl * 1.85; b[q + 'Ix'].rotation.z = -s * point * 1.85;
      b[q + 'Hip'].rotation.set(P[q + 'hx'], 0, P[q + 'hz']); b[q + 'Kn'].rotation.set(P[q + 'kx'], 0, 0);
      b[q + 'An'].rotation.set(clamp(-(P[q + 'hx'] + P[q + 'kx'] + P.lx * 0.45) * 0.8, -0.55, 0.6), 0, -P[q + 'hz']);
    }
  }

  // Crew screen: run the routine from the top each time this player comes up.
  perform(p, dt) {
    this.showT = (this.showT ?? -dt) + dt;
    this.setMood(show(this, p.idx, this.showT, this.showBall ??= new THREE.Vector3()).face);
    // Paint the extra expressions ahead of need, one a frame.
    const next = EXTRA_FACES.find((k) => !this.parts.moods[k]); if (next && this.showT > 0) this.parts.face(next);
  }

  // Stepping in or out of the spotlight: keep hold of the pose as it stands, and let it melt into whatever comes next.
  keepPose() { const B = Object.values(this.b); this.was = { t: 0, at: this.b.body.position.clone(), turns: B.map((b) => [b, b.quaternion.clone()]) }; }
  settle(dt) {
    const w = this.was, t = w.t = Math.min(1, w.t + dt / 0.5), k = 1 - t * t * (3 - 2 * t);
    for (const [b, q] of w.turns) b.quaternion.slerp(q, k);
    this.b.body.position.lerp(w.at, k); if (t === 1) this.was = null;
  }
  // How much of the light reaches them, 0 to 1.
  shade(k) { for (const m of this.parts.mats) if (m.userData.shade) m.userData.shade.value = k; }

  // Leaving the spotlight: start fresh next time, and hand back the expressions only this screen uses.
  bow() {
    this.showT = undefined; this.setMood('cool');
    for (const k of EXTRA_FACES) { this.parts.moods[k]?.dispose(); delete this.parts.moods[k]; }
  }

  // Where the held ball should be drawn, in world space. Returns the dribble height, 0 at the floor.
  ballAt(p, dt, out) {
    this.root.updateMatrixWorld(true);
    const mode = !this.plan ? this.name + p.state : this.sizing ? 'size' : 'move' + p.trickN, high = this.plan ? this.planned(out) : this.carried(p, dt, out), at = this.root.position;
    // Changing over between them, the ball glides from where it was instead of jumping, turning with the body as it does.
    if (mode !== this.ballMode) { if (this.ballMode) { this.ballGap.copy(this.ballLast).sub(out).add(at).applyAxisAngle(UP, -p.face); this.ballEase = 0; } this.ballMode = mode; }
    this.ballEase = Math.min(1, this.ballEase + dt / 0.22);
    out.addScaledVector(P3.copy(this.ballGap).applyAxisAngle(UP, p.face), (1 - this.ballEase) ** 2 * (1 + 2 * this.ballEase));
    if (p.y <= 0) out.y = Math.max(0.155, out.y);
    this.ballLast.copy(out).sub(at);
    // It only counts as a bounce once the drawn ball is down there too.
    return this.ballEase < 1 ? Math.max(high, clamp((out.y - 0.17) / 0.45, 0, 1)) : high;
  }

  planned(out) {
    this.side = this.hand; this.root.localToWorld(out.copy(this.planBall));
    return clamp((out.y - 0.17) / 0.45, 0, 1);
  }

  carried(p, dt, out) {
    // A crossover leaves one hand before the bounce and meets the other after it.
    if (p.state === 'trick' && this.name.startsWith('cross')) { const k = clamp((this.u - CLIPS[this.name].hits[0]) / 0.4 + 0.45, 0, 1); this.side = this.from ? 1 - k : k; }
    else this.side += ((p.state === 'dunk' && this.twoHands(p) ? 0.5 : this.hand) - this.side) * (1 - Math.exp(-dt * 16));
    this.b.rWr.localToWorld(out.set(0, -0.12, 0)); if (this.side > 0.01) out.lerp(this.b.lWr.localToWorld(P3.set(0, -0.12, 0)), this.side);
    const fx = Math.sin(p.face), fz = Math.cos(p.face);
    if (this.inb) { out.lerp(this.b.lWr.localToWorld(P3.set(0, -0.12, 0)), 0.5); out.x += fx * 0.12; out.z += fz * 0.12; return 1; }
    if (p.state === 'run' || p.state === 'trick') {
      const d = this.ballUp;
      out.x += fx * 0.08; out.z += fz * 0.08;
      out.y = 0.155 + Math.max(0.2, out.y - 0.32) * d;
      return d;
    }
    out.y += 0.13;
    if (this.rim && this.rimW > 0.002 && p.state === 'dunk') out.lerp(this.rim.ball, this.rimW);
    return 1;
  }

  free() { freeParts(this.parts).forEach((m) => m.dispose()); }
  dispose() { if (this.showT !== undefined) this.bow(); this.shade(1); this.root.removeFromParent(); this.skeleton.dispose(); }
}
