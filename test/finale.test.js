import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createGame, step, TARGET, DT } from '../src/sim.js';
import { CREWS } from '../src/teams.js';
import { FINALES, THAW, forTheWin, hitTimes } from '../src/finale.js';
import { Recorder, standIn, describe, plan } from '../src/replay.js';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const THREE = await import('three');
const { Spectacle } = await import('../src/spectacle.js');
const { Baller } = await import('../src/players.js');

const attempt = (score, ball) => { const g = createGame(CREWS[0], CREWS[1], [], 1), p = g.players[0]; g.phase = 'play'; g.score = score; Object.assign(g.ball, { mode: 'shot', shooter: p, pts: 1, partyShot: false }, ball?.(p)); return forTheWin(g, TARGET) === p; };

test('only a shot that would end the game by going in gets a contrail', () => {
  assert.ok(attempt([20, 15])); assert.ok(attempt([19, 19], () => ({ pts: 2 }))); assert.ok(attempt([24, 23 + 0]), 'win by two in overtime');
  assert.ok(!attempt([19, 15]), 'one short'); assert.ok(!attempt([20, 20]), 'has to win by two');
  assert.ok(attempt([20, 20], () => ({ partyShot: true })), 'a Block Party shot adds one and takes one'); assert.ok(attempt([19, 0], () => ({ partyShot: true })), 'and there may be none to take');
  assert.ok(attempt([20, 15], (p) => { p.state = 'dunk'; return { mode: 'held', holder: p, shooter: null }; }), 'dunks count');
  assert.ok(attempt([20, 15], (p) => { p.state = 'dunk'; return { mode: 'lob', target: p, shooter: null }; }), 'and so does the lob on its way to one');
  assert.ok(!attempt([20, 15], (p) => ({ mode: 'held', holder: p, shooter: null })), 'just holding the ball does not');
  assert.ok(!attempt([20, 15], () => ({ mode: 'pass' })));
});

test('every loser is reached, and lightning never strikes more than three times in a second', () => {
  for (const kind of FINALES) for (const far of [[1, 5, 9], [20, 2, 24], [0, 0, 0]]) {
    const t = hitTimes(kind, far); assert.equal(t.length, 3); assert.ok(t.every((x) => x > 0.2 && x <= 1.25), `${kind} ${t}`);
  }
  const t = hitTimes('lightning', [9, 1, 5]); assert.deepEqual([t[1] < t[2], t[2] < t[0]], [true, true], 'nearest first');
  const all = [0, ...t].sort((a, b) => a - b); assert.ok(all[3] - all[0] > 1);
});

// A whole computer-against-computer game, and two seconds after it.
const games = FINALES.map((finale, i) => {
  const g = createGame(CREWS[i], CREWS[(i + 1) % CREWS.length], [], i + 3), rec = new Recorder(); g.finale = finale;
  let key = -1, s, e;
  while (g.phase !== 'over' && g.time < 900) { step(g); const evs = g.events.splice(0); rec.push(g, evs); const x = evs.find((v) => v.type === 'score'); if (x && g.phase === 'over') { e = x; s = describe(g, x, rec); key = rec.n - 1; } }
  const score = [...g.score], struck = [];
  for (let n = 0; n < 2.1 / DT; n++) { step(g); const evs = g.events.splice(0); struck.push(...evs.filter((v) => v.type === 'struck')); rec.push(g, evs); }
  return { g, rec, key, s, e, score, struck, finale };
});

test('the finale takes out the losers, leaves the winners and the score alone, and lasts', () => {
  for (const { g, score, struck, finale } of games) {
    assert.deepEqual(g.score, score); assert.equal(struck.length, 3);
    for (const p of g.players) if (p.team === g.winner) assert.equal(p.hit, 0); else { assert.ok(p.hit > 0.8); assert.equal(p.state, finale === 'freeze' ? 'run' : 'down'); }
  }
});

test('the replay holds the finale too', () => {
  for (const { g, rec, key, s, e } of games) {
    const pl = plan(rec, key, e.p.id, s.oop ? 'oop' : s.dunk ? 'dunk' : 'shot', 1.9), v = standIn(g); assert.ok(pl);
    assert.ok((pl.end - key) * DT > 1.8); assert.equal(v.finale, g.finale);
    rec.fill(v, key - 5); assert.ok(v.players.every((p) => p.hit === 0));
    rec.fill(v, pl.end); assert.equal(v.phase, 'over'); assert.equal(v.players.filter((p) => p.hit > 0).length, 3);
    let struck = 0; for (let i = key; i <= pl.end; i++) struck += rec.events(i).filter((x) => x.type === 'struck').length; assert.equal(struck, 3);
  }
});

test('every finale draws from the tape and leaves nothing behind', () => {
  for (const { g, rec, key, e } of games) {
    const lampLog = [], stage = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), ball: new THREE.Object3D(), parts: [], shake: 0, game: g, post: { mood: (...m) => { stage.tint = m; }, wet: (w) => { stage.wet = w; stage.soaked ||= w > 0; } }, lamps: Array.from({ length: 6 }, () => new THREE.PointLight()), setLamps: () => lampLog.push(1),
      puff: (x, y, z, n, o) => { assert.ok([x, y, z].every(Number.isFinite) && n > 0); stage.parts.push(o); },
      ballers: g.players.map((p) => { const b = Object.create(Baller.prototype); b.rig(p.def); b.root.scale.setScalar(1.1); b.parts = { mats: [0, 1, 2].map(() => new THREE.MeshToonMaterial()) }; return b; }) };
    stage.camera.position.set(0, 5, 16);
    const show = new Spectacle(stage), v = standIn(g); v.forWin = e.p.id; let trail = 0;
    for (let i = key - 90; i < rec.n; i++) { rec.fill(v, i); stage.ball.position.set(v.ball.x, v.ball.y, v.ball.z); show.update(v, DT); if (i < key) trail = Math.max(trail, show.path.length); }
    assert.ok(trail > 5, 'the ball left a trail'); assert.ok((g.finale === 'splash' ? show.water.on && show.water.flood.visible : stage.parts.length > 50) && stage.tint[0] < 1 && show.dyed.size === 9);
    stage.parts.push({ fx: false }); show.clear();
    assert.equal(stage.parts.length, 1, 'only its own sparks go'); assert.deepEqual(stage.tint, [1, 1, 1]); assert.ok(stage.wet < 0, 'the lens is dry'); assert.equal(!!stage.soaked, g.finale === 'splash'); assert.ok(!show.water.on); assert.equal(lampLog.length, 1);
    assert.ok(stage.ballers.every((b) => b.parts.mats.every((m) => m.color.getHex() === 0xffffff && m.emissive.getHex() === 0)));
    assert.ok(show.group.children.every((m) => !m.visible));
  }
});

test('the ice holds for a couple of seconds, then every block shatters and its player gets their colour back', () => {
  const { g } = games.find((x) => x.finale === 'freeze'), broke = [], losers = g.players.filter((p) => p.team !== g.winner);
  const stage = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), ball: new THREE.Object3D(), parts: [], shake: 0, game: g, post: { mood() {}, wet() {} }, lamps: Array.from({ length: 6 }, () => new THREE.PointLight()), setLamps() {}, puff() {},
    ballers: g.players.map((p) => { const b = Object.create(Baller.prototype); b.rig(p.def); b.parts = { mats: [new THREE.MeshToonMaterial()] }; return b; }) }, show = new Spectacle(stage), at = new THREE.Matrix4();
  show.sound = (what) => broke.push([what, losers.filter((p) => p.hit >= THAW).length]);
  for (const p of g.players) p.hit = 0; for (const p of losers) p.hitAt = 0.3 + losers.indexOf(p) * 0.3; g.phaseT = 0;
  for (let i = 0; i < 4 / DT; i++) {
    step(g); g.events.length = 0; show.update(g, DT);
    losers.forEach((p, j) => assert.equal(show.ice[j].visible, p.hit > 0 && p.hit < THAW)); assert.equal(show.chunks.visible, losers.some((p) => p.hit > THAW));
  }
  assert.deepEqual(broke, [['shatter', 1], ['shatter', 2], ['shatter', 3]], 'one at a time, once each');
  for (let n = 0; n < show.chunks.count; n++) { show.chunks.getMatrixAt(n, at); assert.ok(at.elements.every(Number.isFinite)); assert.ok(at.elements[13] >= 0 && at.elements[13] < 0.2, 'every piece ends up on the floor'); }
  for (const p of losers) assert.equal(stage.ballers[p.id].parts.mats[0].color.getHex(), 0xffffff);
  show.clear(); assert.ok(show.group.children.every((m) => !m.visible));
});

test('nobody is still frozen on the end screen', async () => {
  const { Stage } = await import('../src/stage.js'), g = createGame(CREWS[0], CREWS[1], [], 2); g.finale = 'freeze'; g.phase = 'over'; g.winner = 0; g.mvp = 1;
  const s = Object.create(Stage.prototype); Object.assign(s, { ballers: [], ball: new THREE.Object3D(), setLamps() {}, spectacle: { clear() {} }, arc: { clear() {} } });
  for (const p of g.players) if (p.team === 1) p.hit = 2;
  s.podium(g); assert.ok(g.players.every((p) => p.hit === 0 && p.state === 'run'));
});
