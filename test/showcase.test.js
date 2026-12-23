import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { entrance, score } from '../src/routine.js';
import { CREWS } from '../src/teams.js';

// The browser finds three through an import map, so point node at the same vendored file.
const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const THREE = await import('three');
const { J } = await import('../src/body.js');
const { show } = await import('../src/showcase.js');
const { SIZE } = await import('../src/sim.js');

// The bones of a Baller, without the mesh, which needs a canvas.
function rig(def) {
  const root = new THREE.Group(), b = {}, bone = (name, parent, x, y, z) => { b[name] = new THREE.Bone(); b[name].position.set(x, y, z); parent.add(b[name]); return b[name]; };
  bone('body', root, 0, J.body, 0); bone('torso', b.body, 0, J.torso - J.body, 0); bone('head', b.torso, 0, J.neck - J.torso, 0);
  for (const [k, s] of [['l', 1], ['r', -1]]) {
    bone(k + 'Sh', b.torso, s * (0.2 * def.body.w + 0.012), J.sh - J.torso, -0.006).rotation.order = 'XZY';
    bone(k + 'El', b[k + 'Sh'], 0, -J.elbow, 0); bone(k + 'Wr', b[k + 'El'], 0, -J.wrist, 0.006).rotation.order = 'YXZ';
    bone(k + 'Fi', b[k + 'Wr'], 0, -0.1, 0); bone(k + 'Ix', b[k + 'Wr'], 0, -0.1, 0);
    bone(k + 'Hip', b.body, s * 0.098 * (0.75 + 0.25 * def.body.w), J.hip - J.body, 0); bone(k + 'Kn', b[k + 'Hip'], 0, -J.knee, 0); bone(k + 'An', b[k + 'Kn'], 0, -J.ankle, 0);
  }
  root.scale.setScalar(def.h / 1.98 * SIZE);
  return { b, def, root };
}
const everyone = CREWS.flatMap((c) => c.players.map((def, slot) => ({ def, slot })));

test('on the bones: no pops, planted feet, and a palm that stays on a ball that misses the legs', () => {
  const dt = 1 / 120, ball = new THREE.Vector3(), at = new THREE.Vector3(), worst = [];
  for (const { def, slot } of everyone) {
    const r = rig(def), s = score(slot, def), radius = 0.17 / r.root.scale.y, was = {};
    let y = null; const peak = {}; const note = (k, v, t) => { if (!Number.isNaN(peak[k]?.v) && !(v <= (peak[k]?.v ?? 0))) peak[k] = { v, t, act: `${now.act} ${now.phase.toFixed(2)}` }; }; let now;
    for (let t = 0; t < entrance(slot, def).span + s.span * 1.2; t += dt) {
      const P = now = show(r, slot, t, ball); r.root.updateMatrixWorld(true);
      if (y !== null) note('ball', Math.abs(ball.y - y), t); y = ball.y;
      for (const k in r.b) { const q = r.b[k].quaternion; if (was[k]) note(k, 2 * Math.acos(Math.min(1, Math.abs(q.dot(was[k])))), t); (was[k] ??= new THREE.Quaternion()).copy(q); }
      for (const [k, i] of [['rAn', 0], ['lAn', 1]]) { r.root.worldToLocal(r.b[k].getWorldPosition(at)); note('slide', Math.hypot(at.x - P.feet[i].x, at.z - P.feet[i].z - 0.05 * Math.sin(P.feet[i].heel)), t); }
      for (const k of ['r', 'l']) {      // shin and thigh as lines with some thickness
        const pts = ['Hip', 'Kn', 'An'].map((j) => r.root.worldToLocal(r.b[k + j].getWorldPosition(new THREE.Vector3())));
        for (const [i, thick] of [[0, 0.075], [1, 0.045]]) note(i ? 'shin' : 'thigh', radius + thick - new THREE.Line3(pts[i], pts[i + 1]).closestPointToPoint(ball, true, at).distanceTo(ball), t);
      }
      if (P.phase < 0.42) { const k = P.hands[1] > P.hands[0] ? 'lWr' : 'rWr'; r.root.worldToLocal(r.b[k].localToWorld(at.set(0, -0.085, 0))); note('grip', Math.abs(at.distanceTo(ball) - radius), t); }
    }
    for (const [k, { v, t, act }] of Object.entries(peak)) { const cap = { ball: 0.06, slide: 0.005, grip: 0.07, shin: 0, thigh: 0.02 }[k] ?? 0.25; if (!(v <= cap)) worst.push(`${def.name} ${k} ${v.toFixed(3)} at ${t.toFixed(2)} (${act})`); }
  }
  assert.deepEqual(worst, []);
});

test('the first thing anyone sees is a player standing tall, tossing the ball up off an open palm', () => {
  const ball = new THREE.Vector3(), palm = new THREE.Vector3(), top = new THREE.Vector3();
  for (const { def, slot } of everyone) {
    const r = rig(def), E = entrance(slot, def), radius = 0.17 / r.root.scale.y; let peaks = 0, was = 0, rising = false, low = 9;
    for (let t = 0; t < E.span; t += 1 / 120) {
      const P = show(r, slot, t, ball); r.root.updateMatrixWorld(true); r.root.worldToLocal(r.b.rWr.localToWorld(palm.set(0, -0.085, 0))); r.root.worldToLocal(r.b.head.localToWorld(top.set(0, 0.29, 0)));
      if (t < E.turn) { assert.ok(P.hips.y > -0.08, `${def.name} sags at ${t.toFixed(2)}`); assert.ok(ball.y + radius < top.y + 0.35, `${def.name} throws it out of the picture`); }
      if (t < E.throws[2].at && P.phase < 0.42) assert.ok(ball.y - palm.y > radius * 0.8, `${def.name} has a hand beside the ball at ${t.toFixed(2)}`);
      if (rising && ball.y < was && was > 1.55) peaks++; rising = ball.y > was; was = ball.y; low = Math.min(low, ball.y);
    }
    assert.equal(peaks, 3, def.name); assert.ok(low < radius + 0.03, `${def.name} lets the last one bounce`); assert.ok(E.span > 3 && E.span < 5, `${def.name} ${E.span}`);
  }
});

test('stepping into the spotlight starts from the pose they were standing in and ends on the routine', async () => {
  const { Baller } = await import('../src/players.js');
  for (const { def, slot } of everyone) {
    const b = Object.create(Baller.prototype), ball = new THREE.Vector3(); Object.assign(b, { def, setMood() {} }); b.rig(def);
    b.b.torso.rotation.set(0.3, 0.6, 0); b.b.rSh.rotation.set(-1.2, 0, -0.4); const stood = b.b.rSh.quaternion.clone();
    b.keepPose(); let before = stood.clone(), most = 0, first;
    for (let t = 1 / 60; b.was; t += 1 / 60) { show(b, slot, t, ball); b.settle(1 / 60); const q = b.b.rSh.quaternion, turn = 2 * Math.acos(Math.min(1, Math.abs(q.dot(before)))); first ??= turn; most = Math.max(most, turn); before = q.clone(); }
    assert.ok(first < 0.05, `${def.name} starts where they stood: ${first}`); assert.ok(most < 0.35, `${def.name} never snaps: ${most}`);
    const end = before.clone(); show(b, slot, 0.5 + 1 / 60, ball); assert.ok(Math.abs(end.dot(b.b.rSh.quaternion)) > 0.99, `${def.name} ends on the routine`);
  }
});
