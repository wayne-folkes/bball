import test from 'node:test';
import assert from 'node:assert/strict';
import { CREWS } from '../src/teams.js';
import { registerHooks } from 'node:module';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
globalThis.requestAnimationFrame = (f) => setTimeout(f);
const { Stage, breathe } = await import('../src/stage.js');
const { Kit, lam } = await import('../src/kit.js');
const { COURTS } = await import('../src/courts.js');

// The court queue on its own: empty courts, and a stage that only records what it is told to show.
function setup() {
  const built = [], freed = [];
  COURTS.forEach((c, i) => {
    c.build = function* () {
      built.push(i);
      const kit = new Kit(i);
      yield kit;
      kit.box(1, 1, 1, lam('#ffffff'), 0, 0, 0).geometry.addEventListener('dispose', () => freed.push(i));
      return { kit };
    };
  });
  const s = Object.create(Stage.prototype);
  Object.assign(s, { courtIndex: 0, court: {}, ready: () => breathe(), swap(i, c) { this.courtIndex = i; this.court = c; } });
  return { s, built, freed };
}

test('the first court listed for each crew is its own, because that is where City tour goes', () => {
  assert.deepEqual(CREWS.map((_, home) => COURTS.find((c) => c.home === home).id), ['bridge', 'piers', 'roof', 'west4', 'pool', 'deck', 'liberty', 'garden', 'stadium']);
  assert.equal(new Set(COURTS.map((c) => c.id)).size, COURTS.length);
});

test('picking courts quickly builds only the last one', async () => {
  const { s, built } = setup();
  s.queueCourt(1); s.queueCourt(2); await s.queueCourt(3);
  assert.deepEqual(built, [3]); assert.equal(s.courtIndex, 3);
});

test('a court overtaken while it was being readied is freed, and the last pick wins', async () => {
  const { s, built, freed } = setup();
  let ready = 0; s.ready = async () => { if (!ready++) s.queueCourt(4); };
  await s.queueCourt(2);
  assert.deepEqual(built, [2, 4]); assert.deepEqual(freed, [2]); assert.equal(s.courtIndex, 4);
});

test('starting a match takes the court already being readied rather than building it twice', async () => {
  const { s, built, freed } = setup();
  let go; s.ready = () => new Promise((r) => { go = r; });
  const done = s.queueCourt(5);
  while (!go) await breathe();
  s.setCourt(5); go(); await done;
  assert.deepEqual(built, [5]); assert.deepEqual(freed, []); assert.equal(s.courtIndex, 5);
});

test('going back to the court on screen drops the other one', async () => {
  const { s, freed } = setup();
  s.ready = async () => { s.queueCourt(0); };
  await s.queueCourt(1);
  assert.equal(s.courtIndex, 0); assert.deepEqual(freed, [1]);
});

test('losing the graphics card before a game is set up does not stop the game from starting', () => {
  const { s } = setup(); s.court = null; s.lamps = [];
  assert.doesNotThrow(() => s.setLamps(true));
});

function partial() {
  const { s } = setup(), events = [];
  COURTS[1].build = function* () {
    const kit = new Kit(42);
    yield kit;
    const mat = lam('#ffffff'), map = mat.map = { image: { width: 64 }, dispose() { this.image.width = 0; events.push('texture'); } };
    const box = kit.box(1, 1, 1, mat, kit.rand(), 0, 0);
    for (const o of [mat, box.geometry]) o.addEventListener('dispose', () => events.push(o.type));
    events.push('paint');
    yield map;
    events.push('finish');
    kit.lamp(kit.rand(), 1, 2, '#ffffff');
    return { kit };
  };
  s.renderer = { initTexture() { events.push('upload'); } };
  const done = s.queueCourt(1);
  return { s, events, done };
}

test('starting mid-paint drains the same build synchronously', async () => {
  const { s, events, done } = partial();
  await breathe();
  const kit = s.next.kit;
  s.setCourt(1);
  assert.equal(s.court.kit, kit);
  assert.equal(kit.lamps.length, 1);
  await done;
  assert.deepEqual(events, ['paint', 'finish']);
});

test('a new pick frees a partial court before it uploads or builds more', async () => {
  const { s, events, done } = partial();
  await breathe();
  const map = s.next.kit.group.children[0].material.map;
  s.queueCourt(2); await done;
  assert.equal(map.image.width, 0);
  assert.deepEqual(events, ['paint', 'BoxGeometry', 'texture']);
  assert.equal(s.spent.length, 1, 'its shaders are kept a moment, in case the next court shares them');
  assert.equal(s.courtIndex, 2);
});

test('context loss drops the partial build and preserves the requested court for restore', async () => {
  const { s, events, done } = partial();
  await breathe();
  const sprite = { material: { map: { dispose() {} } } };
  Object.assign(s, { court: null, spectacle: {}, ballers: [], scene: { traverse() {} }, ball: sprite, halo: sprite, backdrop: sprite,
    post: { lose() {} }, mirror: { lose() {} }, sun: { shadow: { dispose() {} } } });
  s.lose(); await done;
  assert.equal(s.next, null); assert.equal(s.wanted, 1);
  assert.deepEqual(events, ['paint', 'BoxGeometry', 'texture', 'MeshLambertMaterial']);
});

test('sliced and immediate builds keep the same seeded positions and lamps', async () => {
  const { s, done } = partial();
  await done;
  const sliced = s.court.kit;
  s.setCourt(0); s.setCourt(1);
  assert.deepEqual(s.court.kit.group.children[0].position, sliced.group.children[0].position);
  assert.deepEqual(s.court.kit.lamps, sliced.lamps);
  assert.equal(s.court.kit.rand(), sliced.rand());
});

test('a court that fails to build is cleared away, so the next match can still start', async () => {
  const { s, freed } = setup(), good = COURTS[1].build; let broken = true;
  COURTS[1].build = function* () { const steps = good(); yield steps.next().value; const c = steps.next().value; if (broken) throw new Error('paint'); return c; };
  await assert.rejects(s.queueCourt(1), /paint/);
  assert.equal(s.next, null); assert.equal(s.wanted, null); assert.equal(s.courtIndex, 0); assert.deepEqual(freed, [1]);
  assert.throws(() => s.setCourt(1), /paint/); assert.equal(s.courtIndex, 0); assert.deepEqual(freed, [1, 1]);
  broken = false; s.setCourt(1);
  assert.equal(s.courtIndex, 1); assert.ok(s.court.kit);
});
