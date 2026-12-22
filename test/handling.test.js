import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createGame, step, NO_INPUT, DT, SIZE } from '../src/sim.js';
import { CREWS } from '../src/teams.js';

// The browser finds three through an import map, so point node at the same vendored file.
const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const THREE = await import('three');
const { Baller } = await import('../src/players.js');
const { Stage } = await import('../src/stage.js');

// A dribble starts at a random point early in the stride. The very start is the hardest on the ball, so always test that one.
Math.random = () => 0.03;

// A Baller with bones and motion but no mesh, which would need a canvas.
function bones(def) {
  const b = Object.create(Baller.prototype);
  Object.assign(b, { def, phase: def.num, pose: new Proxy({}, { get: (o, k) => o[k] ?? 0 }), setMood() {} });
  b.rig(def); b.root.scale.setScalar(def.h / 1.98 * SIZE);
  return b;
}

// Play a script of inputs for one handler alone on the floor and call look() on every frame.
function play(crew, slot, script, look) {
  const g = createGame(CREWS[crew], CREWS[(crew + 1) % CREWS.length], [0], 27);
  g.phase = 'play'; g.offense = 0;
  for (const q of g.players) Object.assign(q, { x: -12, z: q.id - 2.5 });
  const p = g.players[slot]; g.humans[0].pid = p.id;
  Object.assign(p, { x: -6, z: 0, turbo: 1 }); Object.assign(g.ball, { mode: 'held', holder: p, x: -6, z: 0 });
  const b = bones(p.def), ball = new THREE.Vector3(); let t = 0;
  for (const [secs, input] of script) for (let i = 0; i < secs / DT; i++) {
    p.px = p.x; p.py = p.y; p.pz = p.z; g.tricks = 0; g.possT = 0; p.turbo = 1; p.cool = 0;
    step(g, [{ ...NO_INPUT, ...input, trick: !!input.trick && i === 0 }]);
    if (g.ball.holder !== p) return t;
    b.update(p, g, DT, t += DT, 1); b.ballAt(p, DT, ball); look(b, p, ball, t, g);
  }
  return t;
}
const UP = new THREE.Vector3(0, 1, 0), everyone = CREWS.flatMap((c, crew) => [0, 1, 2].map((slot) => ({ crew, slot, name: c.players[slot].name })));
const SCRIPT = [[3, {}], [0.7, { x: 1 }], [0.9, { x: 1, trick: true }], [0.9, { x: -1, trick: true }], [0.9, { z: 1, trick: true }], [0.9, { x: 1, trick: true }], [0.9, { x: -1, trick: true }],
  [0.9, { x: 1, trick: true, turbo: true }], [0.9, { x: -1, trick: true, turbo: true }], [0.9, { z: 1, trick: true, turbo: true }], [0.9, { z: -1, trick: true, turbo: true }], [6, {}]];

test('a live handler never snaps: bones, ball and floor contact, through every move and back to a standstill', () => {
  const bad = [], kinds = new Set();
  for (const who of everyone) {
    const was = {}, rel = new THREE.Vector3(), last = new THREE.Vector3(), peak = {}; let first = true;
    // A spin carries the ball a full turn around the body in half a second, so it covers more ground per frame.
    const note = (k, v, t, p) => { if (!(v <= (peak[k]?.v ?? 0))) peak[k] = { v, t, s: p.state + (p.state === 'trick' ? p.kind : '') }; };
    const t = play(who.crew, who.slot, SCRIPT, (b, p, ball, t) => {
      rel.copy(ball).sub(b.root.position).applyAxisAngle(UP, -p.face);
      if (!first) { note(p.state === 'trick' && p.kind === 1 ? 'spun' : 'ball', Math.hypot(rel.x - last.x, rel.z - last.z), t, p); note('bounce', Math.abs(rel.y - last.y), t, p); } last.copy(rel); first = false;
      note('sunk', 0.155 - ball.y, t, p); if (p.state === 'trick') kinds.add(p.kind);
      // The feet were placed for these hips, so once eased in, the hips must be where the move put them.
      if (b.sizing ? b.sizeT > 0.5 : p.state === 'trick' && p.kind === 3 && p.t > 0.15) note('hips', Math.hypot(b.b.body.position.x - b.grip.x, b.b.body.position.z - b.grip.z), t, p);
      for (const k in b.b) { if (k === 'hair') continue; const q = b.b[k].quaternion; if (was[k]) note(k, 2 * Math.acos(Math.min(1, Math.abs(q.dot(was[k])))), t, p); (was[k] ??= new THREE.Quaternion()).copy(q); }
      b.root.updateMatrixWorld(true);
    });
    assert.ok(t > 14, `${who.name} lost the ball at ${t}`);
    for (const [k, { v, t, s }] of Object.entries(peak)) if (!(v <= ({ ball: 0.28, spun: 0.38, bounce: 0.36, sunk: 0.001, hips: 0.001 }[k] ?? 0.6))) bad.push(`${who.name} ${k} ${v.toFixed(3)} at ${t.toFixed(2)} (${s})`);
  }
  assert.deepEqual(bad, []); assert.deepEqual([...kinds].sort(), [0, 1, 2, 3]);
});

test('a replay shows each move from the hand it was made with', () => {
  const live = []; let b, p, g, t; const shots = [];
  play(0, 0, [[0.5, { x: 1 }], [0.9, { x: 1, trick: true }], [0.9, { x: -1, trick: true }]], (...a) => { [b, p, , t, g] = a; if (p.state === 'trick') { shots.push({ ...p }); live.push(b.from); } });
  assert.deepEqual([...new Set(live)], [0, 1]);
  b.trick = null; b.ballMode = '';
  shots.forEach((s, i) => { Object.assign(p, s); b.update(p, g, DT, t += DT, 1); assert.equal(b.from, live[i]); });
});

test('losing the ball halfway through a move eases out of it', () => {
  for (const [input, kind] of [[{ x: 1 }, 3], [{ x: -1 }, 2], [{ z: 1 }, 0]]) {
    let b, p, g, t;
    play(0, 0, [[0.5, { x: 1 }], [0.25, { ...input, trick: true }]], (...a) => { [b, p, , t, g] = a; });
    assert.equal(p.state, 'trick'); assert.equal(p.kind, kind);
    g.ball.holder = g.players[5];
    let was = null;
    for (let i = 0; i < 30; i++) {
      const now = Object.keys(b.b).filter((k) => k !== 'hair').map((k) => [k, b.b[k].quaternion.clone()]);
      if (was) for (const [j, [k, q]] of now.entries()) { const a = 2 * Math.acos(Math.min(1, Math.abs(q.dot(was[j][1])))); assert.ok(a < 0.6, `kind ${kind} ${k} ${a}`); }
      was = now; if ((p.t += DT) > 0.5) p.state = 'run'; b.update(p, g, DT, t += DT, 1);
    }
  }
});

test('moves change hands for real, and the player keeps dribbling with the new one', () => {
  for (const [input, kind] of [[{ x: 1 }, 3], [{ x: -1 }, 2], [{ z: 1 }, 0]]) {
    const hands = [];
    play(0, 0, [[0.5, { x: 1 }], [0.6, { ...input, trick: true }], [0.5, input]], (b, p, ball) => {
      if (p.state === 'trick') assert.equal(p.kind, kind);
      hands.push(b.hand);
      if (hands.length > 80) { const near = (k) => b.b[k].getWorldPosition(new THREE.Vector3()).setY(0).distanceTo(ball.clone().setY(0)); assert.ok(near('lWr') < near('rWr')); }
    });
    assert.equal(hands[0], 0); assert.equal(hands.at(-1), 1, `kind ${kind}`);
  }
});

test('standing still sizes up the defender with real moves, and moving off ends it', () => {
  for (const who of everyone) {
    const sides = new Set(); let sized = 0, after = null;
    play(who.crew, who.slot, [[7, {}], [0.6, { x: 1 }]], (b, p, ball, t) => { if (b.sizing) { sized++; sides.add(b.hand); } if (t > 7.4) after = b.sizing; });
    assert.ok(sized > 300 && sides.size === 2, `${who.name} ${sized} ${[...sides]}`); assert.equal(after, false);
  }
});

test('shoulders follow the arms through whole games without flipping over', () => {
  const far = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b))));
  for (const seed of [1, 4]) {
    const g = createGame(CREWS[seed], CREWS[(seed + 1) % CREWS.length], [], seed), team = g.players.map((p) => bones(p.def)), was = {};
    for (let i = 0; i < 90 / DT; i++) {
      step(g, []); g.events.length = 0;
      g.players.forEach((p, j) => {
        team[j].update(p, g, DT, i * DT, 1);
        for (const k of ['l', 'r']) {
          const arm = team[j].b[k + 'Sh'].quaternion, top = team[j].b[k + 'Sd']; top.updateMatrix(); const last = was[j + k];
          if (last && far(arm, last.arm) < 0.35) assert.ok(far(top.quaternion, last.top) < 1.05, `${p.def.name} ${k} turned ${far(top.quaternion, last.top).toFixed(2)} (${p.state}, seed ${seed})`);
          was[j + k] = { arm: arm.clone(), top: top.quaternion.clone() };
        }
      });
    }
  }
  const b = bones(CREWS[0].players[0]); b.b.lSh.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2); b.b.lSd.updateMatrix();
  const half = far(b.b.lSd.quaternion, new THREE.Quaternion()); assert.ok(Math.abs(half - Math.PI / 4) < 0.05, `an arm straight out turns it half as far, not ${half.toFixed(3)}`);
});

// How far the lowest heel or toe is from the floor, measured on the finished rig in world space.
const SOLES = [new THREE.Vector3(), new THREE.Vector3()];
function clearance(b) {
  b.root.updateMatrixWorld(true); let low = Infinity;
  for (const n of ['lAn', 'rAn']) { SOLES[0].set(0, -0.09, 0.24); SOLES[1].set(0, -0.09, -0.12); for (const v of SOLES) low = Math.min(low, v.applyMatrix4(b.b[n].matrixWorld).y); }
  return low;
}

test('shoes stand on the floor: never in it on the move, and never hovering at a standstill', () => {
  for (const { crew, slot, name } of everyone) {
    let deep = 0, high = 0;
    const end = play(crew, slot, [[2, {}], [2, { x: 1, turbo: true }], [0.8, { x: -1 }], [2.5, {}]], (b, p, _, t) => { if (p.y > 0) return; const c = clearance(b); deep = Math.min(deep, c); if (t > 1 && t < 2 || t > 6.8) high = Math.max(high, c); });
    assert.ok(end > 7); assert.ok(deep > -0.02, `${name} sinks ${(-100 * deep).toFixed(1)} cm`); assert.ok(high < 0.05, `${name} hovers ${(100 * high).toFixed(1)} cm`);
  }
});

test('a landing puts the shoes down at once, and a replay cut forgets where they were', () => {
  const g = createGame(CREWS[0], CREWS[1], [], 3), p = g.players[0]; g.phase = 'play';
  const b = bones(p.def), pose = (y, n) => { for (let i = 0; i < n; i++) { p.y = p.py = y; b.update(p, g, DT, 0, 1); } };
  Object.assign(p, { vx: 0, vz: 0 }); pose(0, 60); pose(0.6, 40); pose(0, 14);
  assert.ok(Math.abs(clearance(b)) < 0.04, `${(100 * clearance(b)).toFixed(1)} cm`);
  const cut = (sunk) => { b.sunk = sunk; b.rimW = 1; let seen; const real = b.update; b.update = () => { seen = b.sunk ?? b.rimW; }; Stage.prototype.animate.call({ ballers: [b], time: 0 }, { players: [p] }, 0, true); b.update = real; return seen; };
  assert.equal(cut(0.3), undefined);
});
