import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createGame, step, signature, NO_INPUT, DT, SIZE, HOOP_X, SIGNATURE } from '../src/sim.js';
import { CREWS } from '../src/teams.js';
import { SLAMS, slamPose } from '../src/dunks.js';
import { SORES, TRIPS, FALLS } from '../src/poses.js';
import { Recorder, standIn } from '../src/replay.js';
import { guide } from '../src/guide.js';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const THREE = await import('three');
const { Baller, apart } = await import('../src/players.js');
const { Stage } = await import('../src/stage.js');
const everyone = CREWS.flatMap((c) => c.players);

// Player 2 of the first crew with the ball, on the way to an empty rim.
function drive(out = 3.4) {
  const g = createGame(CREWS[0], CREWS[1], [0], 5), p = g.players[2];
  g.phase = 'play'; g.offense = 0; g.humans[0].pid = p.id; g.rand = () => 0.9;
  g.players.forEach((q, i) => Object.assign(q, { x: -10, z: i - 2.5 }));
  Object.assign(p, { x: HOOP_X - out, z: 0.6, vx: 6, turbo: 1 }); Object.assign(g.ball, { mode: 'held', holder: p });
  return { g, p };
}
const press = (on) => [{ ...NO_INPUT, x: 1, turbo: true, shoot: on }];
function fly(g, p, held, each = () => {}) {
  const events = [];
  for (let i = 0; i < 120; i++) { step(g, press(i * DT < held)); events.push(...g.events.splice(0)); each(i); if (p.slammed || (i > 3 && p.state !== 'dunk')) break; }
  return events;
}

test('holding Shoot through the take-off makes it a signature, and a tap or a short hold stays a plain dunk', () => {
  for (const [held, big] of [[0.02, false], [SIGNATURE.hold - 0.05, false], [1, true]]) {
    const { g, p } = drive(), ev = fly(g, p, held);
    assert.ok(p.slammed, `held for ${held}`); assert.equal(signature(p), big, `held for ${held}`);
    assert.equal(ev.some((e) => e.type === 'signature'), big); assert.equal(!!ev.find((e) => e.type === 'dunk').big, big);
    assert.equal(g.style[0], big ? SIGNATURE.style : 11);
  }
});

test('a signature hangs longer and higher, without a jolt when it starts', () => {
  const runs = [0.02, 1].map((held) => { const { g, p } = drive(), y = []; fly(g, p, held, () => y.push([p.x, p.y])); return y; });
  assert.ok(runs[1].length > runs[0].length * 1.1, 'longer'); assert.ok(Math.max(...runs[1].map((a) => a[1])) > Math.max(...runs[0].map((a) => a[1])) + 0.1, 'higher');
  const jolt = (y) => Math.max(...y.slice(2, -1).map((a, i) => Math.hypot(a[0] - 2 * y[i + 1][0] + y[i][0], a[1] - 2 * y[i + 1][1] + y[i][1]))) / DT;
  assert.ok(jolt(runs[1]) < 1.1, `${jolt(runs[1]).toFixed(2)} m/s in one step`);
});

test('a defender at the top of their jump stops a signature that one on the way down does not', () => {
  // The roll sits between the two chances for this pair, so only the timing decides.
  const go = (vy, held) => {
    const { g, p } = drive(), q = g.players[5]; g.rand = () => 0.2; let hit = false;
    const base = 0.15 + (q.def.def - p.def.dnk) * 0.025; assert.ok(base < 0.2 && base * SIGNATURE.timed > 0.2);
    for (let i = 0; i < 120 && !p.slammed && !hit; i++) { Object.assign(q, { x: p.x + 0.4, z: p.z + 0.4, y: 0.9, vy, state: 'jump', t: 0 }); step(g, press(i * DT < held)); hit = g.events.splice(0).some((e) => e.type === 'block'); }
    return hit;
  };
  assert.equal(go(0, 1), true, 'timed'); assert.equal(go(-5, 1), false, 'late'); assert.equal(go(0, 0.02), false, 'a plain dunk is not that easy to read');
});

test('on a lob, pressing Shoot in the air calls for the signature, and doing nothing never does', () => {
  for (const ask of [false, true]) for (const roll of [0.01, 0.9]) {
    const g = createGame(CREWS[0], CREWS[1], [0], 5), p = g.players[0], q = g.players[2]; g.phase = 'play'; g.offense = 0; g.humans[0].pid = 0; g.rand = () => roll;
    g.players.forEach((o, i) => Object.assign(o, { x: -10, z: i - 2.5 })); Object.assign(p, { x: HOOP_X - 7, z: 0 }); Object.assign(q, { x: HOOP_X - 2.4, z: 1 }); Object.assign(g.ball, { mode: 'held', holder: p });
    let done = null;
    for (let i = 0; i < 120 && !done; i++) { step(g, [{ ...NO_INPUT, pass: i === 0, turbo: i === 0, shoot: ask && i >= 12 && i < 15 }]); done = g.events.splice(0).find((e) => e.type === 'oop'); }
    assert.ok(done, 'the lob was finished'); assert.equal(!!done.big, ask); assert.equal(g.style[0], ask ? SIGNATURE.oopStyle : 20);
  }
});

test('computer crews use them now and then, and pay for it in misses', () => {
  let big = 0, bigIn = 0, plain = 0, plainIn = 0, games = 0;
  for (let seed = 0; seed < 45; seed++, games++) {
    const g = createGame(CREWS[seed % 5], CREWS[(seed + 1 + seed % 4) % 5], [], seed * 3 + 1), was = g.players.map(() => null);
    for (let i = 0; i < 60 * 900 && g.phase !== 'over'; i++) {
      step(g); g.events.length = 0;
      g.players.forEach((p, k) => {
        const up = p.state === 'dunk' && !p.slammed && !p.oop ? (signature(p) ? 'big' : 'plain') : null;
        if (was[k] && !up) { const hit = p.state === 'dunk'; if (was[k] === 'big') { big++; bigIn += hit; } else { plain++; plainIn += hit; } }
        was[k] = up;
      });
    }
  }
  assert.ok(big / games > 1.5 && big / games < 7, `${(big / games).toFixed(1)} a game`);
  assert.ok(bigIn / big > 0.62 && bigIn / big < plainIn / plain, `${(100 * bigIn / big).toFixed(0)}% against ${(100 * plainIn / plain).toFixed(0)}%`);
});

test('nobody shares a dunk or a sulk, and every move they name exists', () => {
  for (const [key, table] of [['slam', SLAMS], ['sore', SORES]]) assert.equal(new Set(everyone.map((d) => { assert.ok(table[d.swag[key]], `${d.name} ${key}`); return d.swag[key]; })).size, everyone.length, key);
  for (const d of everyone) assert.ok(TRIPS[d.swag.trip] && FALLS[d.swag.fall], d.name);
  assert.equal(new Set(Object.values(SLAMS).map((s) => s.name)).size, everyone.length);
  // Halfway through, no two of them look alike: somewhere a joint is well over 20 degrees apart.
  const mid = everyone.map((d) => slamPose(d, 0.5));
  for (let i = 0; i < everyone.length; i++) for (let j = i + 1; j < everyone.length; j++) assert.ok(Math.max(...Object.keys({ ...mid[i], ...mid[j] }).map((k) => Math.abs((mid[i][k] ?? 0) - (mid[j][k] ?? 0)))) > 0.45, `${everyone[i].name} and ${everyone[j].name}`);
  for (const d of everyone) for (let m = 0; m <= 1; m += 0.05) assert.ok(Object.values(slamPose(d, m)).every(Number.isFinite), d.name);
  assert.match(guide(false), /signature dunk/);
});

test('a replay shows the same signature at the same moment', () => {
  const { g, p } = drive(), tape = new Recorder(), v = standIn(g); let seen = 0;
  fly(g, p, 1, () => { tape.push(g); if (tape.n > 2 && signature(p)) { tape.fill(v, tape.n - 1); seen++; const w = v.players[2]; assert.ok(signature(w)); assert.equal(w.sigK, p.sigK); assert.ok(Math.abs(w.T - p.T) < 1e-9); } });
  assert.ok(seen > 10);
});

function bones(def) {
  const b = Object.create(Baller.prototype); Object.assign(b, { def, phase: def.num, pose: new Proxy({}, { get: (o, k) => o[k] ?? 0 }), setMood() {} });
  b.rig(def); b.root.scale.setScalar(def.h / 1.98 * SIZE); return b;
}
test('two players nose to nose keep their heads apart, and the one with the ball does not flinch', () => {
  const g = createGame(CREWS[0], CREWS[1], [], 1), list = g.players.map((p) => bones(p.def)), a = new THREE.Vector3(), b = new THREE.Vector3();
  g.phase = 'play'; g.players.forEach((q, i) => Object.assign(q, { x: i * 5 - 12, z: 0, px: i * 5 - 12, pz: 0 }));
  const [p, q] = [g.players[0], g.players[3]]; Object.assign(p, { x: 0, px: 0, z: 0, face: 0 }); Object.assign(q, { x: 0, px: 0, z: 0.72, pz: 0.72, face: Math.PI }); Object.assign(g.ball, { mode: 'held', holder: p });
  const gap = () => { const [A, B] = [list[0], list[3]]; A.root.updateMatrixWorld(true); B.root.updateMatrixWorld(true); return A.b.head.localToWorld(a.set(0, 0.17, 0)).distanceTo(B.b.head.localToWorld(b.set(0, 0.17, 0))); };
  const run = (on) => { for (let i = 0; i < 90; i++) { list.forEach((o, k) => o.update(g.players[k], g, DT, i * DT, 1)); if (on) apart(list, g, DT); } return gap(); };
  const need = 0.15 * (list[0].root.scale.y + list[3].root.scale.y);
  const before = run(false); assert.ok(before < need, `they start out inside each other: ${before.toFixed(2)} of ${need.toFixed(2)}`); assert.ok(run(true) > need, `${gap().toFixed(2)} m`); assert.ok(!list[0].shy && list[3].shy);
});

test('whoever got beaten shows it, but never with the ball or on the run', () => {
  const b = bones(CREWS[0].players[0]), g = createGame(CREWS[0], CREWS[1], [], 1), p = g.players[0]; g.phase = 'play'; p.state = 'run';
  assert.equal(b.gesture(p, g, 0, false), null); b.feel('proud'); assert.equal(b.gesture(p, g, 0, false), 'proud');
  assert.equal(b.gesture(p, g, 5, false), null); assert.equal(b.gesture(p, g, 0, true), null); b.act = null;
  Object.assign(g, { phase: 'scored', phaseT: 0.5, scorer: g.players[3], inbounder: g.players[1] }); assert.equal(b.gesture(p, g, 0, false), 'sore'); assert.equal(b.gesture(g.players[1], g, 0, false), null);
  Object.assign(g, { phase: 'over', winner: 1 }); assert.equal(b.gesture(p, g, 0, false), 'sore'); g.winner = 0; assert.equal(b.gesture(p, g, 0, false), null);
});

test('a dunk that was stopped leaves nothing behind for the next shot', () => {
  const def = everyone.find((d) => SLAMS[d.swag.slam].left), crew = CREWS.find((c) => c.players.includes(def)), g = createGame(crew, CREWS.find((c) => c !== crew), [], 1), p = g.players[crew.players.indexOf(def)], b = bones(def);
  g.phase = 'play'; Object.assign(g.ball, { mode: 'held', holder: p });
  Object.assign(p, { state: 'dunk', kind: SIGNATURE.kind, sigK: 0.2, T: 0.8, wait: 0, t: 0.2, slammed: false }); b.update(p, g, DT, 1, 1); assert.equal(b.hand, 1, 'the dunk itself starts in the left hand');
  Object.assign(p, { state: 'shoot', t: 0.1 }); b.update(p, g, DT, 1, 1); assert.equal(b.hand, 0);
});

test('gestures and leans do not carry over a replay cut or into the end screen', () => {
  const g = createGame(CREWS[0], CREWS[1], [], 1), dirty = () => g.players.map(() => ({ act: { way: 'sore', t: 0.5 }, shy: { x: 0.4, z: 0 }, update() {} }));
  const cut = { ballers: dirty(), time: 0 }; Stage.prototype.animate.call(cut, g, DT); assert.ok(cut.ballers.every((b) => b.act && b.shy), 'ordinary frames keep them');
  Stage.prototype.animate.call(cut, g, DT, true); assert.ok(cut.ballers.every((b) => !b.act && !b.shy));
  const end = { ballers: dirty(), ball: {}, setLamps() {}, cut() {} }; g.winner = 0; g.mvp = 0; Stage.prototype.podium.call(end, g); assert.ok(end.ballers.every((b) => !b.act && !b.shy));
});

test('a replay knows who is inbounding, so they do not sulk in it when they did not live', () => {
  const g = createGame(CREWS[0], CREWS[1], [], 1), tape = new Recorder(), v = standIn(g); g.inbounder = g.players[4]; tape.push(g); tape.push(g); tape.fill(v, 1);
  assert.equal(v.inbounder, v.players[4]); g.inbounder = null; tape.push(g); tape.push(g); tape.fill(v, 3); assert.equal(v.inbounder, null);
});

test('no ball on the way, no signature: a lob that was picked off just ends', () => {
  const g = createGame(CREWS[0], CREWS[1], [0], 5), p = g.players[0], q = g.players[2]; g.phase = 'play'; g.offense = 0; g.humans[0].pid = 0; g.rand = () => 0.9;
  g.players.forEach((o, i) => Object.assign(o, { x: -10, z: i - 2.5 })); Object.assign(p, { x: HOOP_X - 7, z: 0 }); Object.assign(q, { x: HOOP_X - 2.4, z: 1 }); Object.assign(g.ball, { mode: 'held', holder: p });
  const seen = [];
  for (let i = 0; i < 60; i++) { step(g, [{ ...NO_INPUT, pass: i === 0, turbo: i === 0, shoot: i >= 14 }]); if (i === 5) { assert.equal(q.state, 'dunk'); Object.assign(g.ball, { mode: 'held', holder: g.players[4] }); } seen.push(...g.events.splice(0).map((e) => e.type)); }
  assert.ok(!seen.includes('signature'));
});

test('a defender going up early has a fair go at a lob signature', () => {
  for (const [vy, want] of [[4, 1], [0, 1], [-5, 0]]) {
    const g = createGame(CREWS[0], CREWS[1], [], 1), p = g.players[2], q = g.players[5]; g.phase = 'play'; g.offense = 0; Object.assign(g.ball, { mode: 'held', holder: p });
    g.players.forEach((o, i) => Object.assign(o, { x: -10, z: i - 2.5 })); Object.assign(p, { state: 'dunk', oop: true, kind: SIGNATURE.kind, sigK: 0.2, sigT: 1, plainT: 0.6, plainLift: 0.8, lift: 1, T: 0.6, wait: 0.2, t: 0.2 + 0.6 * 0.76, slammed: false, partyShot: false, tried: new Set(), from: { x: HOOP_X - 2, z: 0 }, to: { x: HOOP_X - 0.5, z: 0 } });
    const chance = 0.15 + (q.def.def - p.def.dnk) * 0.025; g.rand = () => chance * 0.75; Object.assign(p, { x: HOOP_X - 0.9, z: 0 }); Object.assign(q, { x: HOOP_X - 0.6, z: 0.5, y: 1, vy, state: 'jump', t: 0 }); step(g);
    assert.equal(+g.events.some((e) => e.type === 'block'), want, `moving at ${vy}`);
  }
});

test('a flip or spin already under way eases into the signature instead of snapping back', () => {
  for (const kind of [3, 4]) for (const out of [1.6, 3.4]) {
    const { g, p } = drive(out), b = bones(p.def); let last = null, worst = 0, swapped = false;
    fly(g, p, 1, (i) => { if (p.state === 'dunk' && !signature(p)) p.kind = kind; b.update(p, g, DT, i * DT, 1); if (signature(p)) swapped = true; const r = b.b.body.quaternion.clone(); if (last && p.state === 'dunk') worst = Math.max(worst, last.angleTo(r)); last = r; });
    assert.ok(swapped); assert.ok(worst < 0.26, `kind ${kind} from ${out} m: ${(worst * 57.3).toFixed(0)} degrees in a frame`);
  }
});
