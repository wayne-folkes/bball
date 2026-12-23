import test from 'node:test';
import assert from 'node:assert/strict';
import { CREWS } from '../src/teams.js';
import { registerHooks } from 'node:module';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
globalThis.requestAnimationFrame = (f) => setTimeout(f);
const { Stage, breathe } = await import('../src/stage.js');
const { COURTS } = await import('../src/courts.js');

// The court queue on its own: empty courts, and a stage that only records what it is told to show.
function setup() {
  const built = [], freed = [];
  COURTS.forEach((c, i) => { c.build = () => { built.push(i); return { kit: { finish() {}, group: { traverse: (f) => f({ geometry: { dispose: () => freed.push(i) } }) } } }; }; });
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
