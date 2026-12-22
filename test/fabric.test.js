import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { CREWS } from '../src/teams.js';

const url = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => name === 'three' ? { url, format: 'module', shortCircuit: true } : next(name, ctx) });
const ctx = new Proxy({}, { get: (t, k) => t[k] ?? (k === 'measureText' ? () => ({ width: 10 }) : String(k).startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const { Baller } = await import('../src/players.js');
const { COLS, ROWS, PANELS, SPARE } = await import('../src/fabric.js');
const { BONES } = await import('../src/body.js');
const everyone = CREWS.flatMap((c) => c.players.map((d) => ({ c, d })));
const HEM = COLS * (ROWS - 1), make = ({ c, d }) => new Baller(d, c, ['cool'], true);
const run = (b, secs, hz = 60, each = () => {}) => { for (let i = 0; i < secs * hz; i++) { each(i / hz); b.cloth.step(1 / hz); } };
const leg = (b) => b.cloth.panels.find((p) => p.name === 'lLeg');
const stray = (b) => Math.max(...b.cloth.panels.flatMap((p) => Array.from({ length: p.n }, (_, i) => Math.hypot(...[0, 1, 2].map((k) => p.x[i * 3 + k] - p.to[i * 3 + k])))));

test('cloth hangs in its cut shape on someone standing still', () => {
  for (const w of everyone) { const b = make(w); run(b, 2); assert.ok(stray(b) < 0.045, `${w.d.name} ${stray(b)}`); }
});

test('shorts on a raised thigh hang down behind it instead of standing off like a bell', () => {
  for (const w of everyone) {
    if (w.d.fit.short < 0.3 || w.d.fit.short > 0.62) continue;
    const b = make(w); b.b.lHip.rotation.x = -1.2; b.b.lKn.rotation.x = 1.2; run(b, 2);
    const p = leg(b); let drop = 0, wide = [1e9, -1e9], was = [1e9, -1e9];
    for (let j = 0; j < COLS; j++) { const a = (HEM + j) * 3; drop = Math.max(drop, p.to[a + 1] - p.x[a + 1]); for (const [v, r] of [[p.x[a], wide], [p.to[a], was]]) { r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); } }
    assert.ok(drop > (w.d.wear?.bprint === 'denim' ? 0.015 : 0.035), `${w.d.name} hem only fell ${drop.toFixed(3)}`);
    assert.ok(wide[1] - wide[0] < was[1] - was[0], `${w.d.name}'s leg opening should flatten as it hangs`);
  }
});

test('cloth trails a sprint, settles, and never tears or blows up', () => {
  for (const w of everyone) for (const hz of [24, 60, 144]) {
    const b = make(w); run(b, 0.5, hz);
    let most = 0, pinned = 0, all = 0;
    run(b, 2, hz, (t) => { b.root.position.z = Math.sin(t * 5) * 1.6; b.root.rotation.y = t * 6; b.b.lHip.rotation.x = Math.sin(t * 14); b.b.rHip.rotation.x = -Math.sin(t * 14); b.b.lSh.rotation.x = -Math.sin(t * 14); most = Math.max(most, stray(b)); for (const p of b.cloth.panels) for (let i = 0; i < p.n; i++) { all++; pinned += Math.hypot(...[0, 1, 2].map((k) => p.x[i * 3 + k] - p.to[i * 3 + k])) > 0.25 * b.root.scale.y; } });
    assert.ok(most > 0.02 && most < 0.34, `${w.d.name} at ${hz}: ${most}`);
    assert.ok(pinned / all < 0.02, `${w.d.name} at ${hz}: ${(100 * pinned / all).toFixed(1)}% of the cloth is held only by its safety limit`);
    for (const m of b.cloth.out) for (const v of m.matrixWorld.elements) assert.ok(Number.isFinite(v));
    for (const n of ['lHip', 'rHip', 'lSh']) b.b[n].rotation.x = 0;
    run(b, 2.5, hz); assert.ok(stray(b) < 0.045, `${w.d.name} at ${hz} settles: ${stray(b)} in ${b.cloth.panels.map((p) => p.name + Math.max(...Array.from({ length: p.n }, (_, i) => Math.hypot(...[0, 1, 2].map((k) => p.x[i * 3 + k] - p.to[i * 3 + k])))).toFixed(2))}`);
  }
});

test('a cut to another spot drops the cloth in place instead of dragging it across the court', () => {
  const b = make(everyone[0]); run(b, 1); b.root.position.x = 9; b.cloth.step(1 / 60); assert.ok(stray(b) < 0.06, String(stray(b)));
});

test('a dropped frame and a replay cut both start the cloth afresh, and an empty frame leaves it alone', () => {
  const b = make(everyone[0]); run(b, 1); b.root.rotation.y = 2.4; b.root.position.x += 0.6; b.cloth.step(0.2); assert.ok(stray(b) < 0.06, `after a long frame ${stray(b)}`);
  run(b, 1); b.root.rotation.y = -0.4; b.root.position.x -= 0.6; b.cloth.reset(); b.cloth.step(1 / 60); assert.ok(stray(b) < 0.06, `after a cut ${stray(b)}`);
  const was = [...leg(b).x]; b.cloth.step(0); assert.deepEqual([...leg(b).x], was);
});

test('every point of cloth has its own place in the bone texture', () => {
  assert.ok(SPARE * 4 >= PANELS.length * COLS * ROWS);
  assert.equal(make(everyone[0]).skeleton.bones.length, BONES.length + SPARE);
});

test('a big jump floats the shorts without sliding them up the leg', () => {
  for (const w of everyone) {
    if (w.d.fit.short < 0.3) continue;
    const b = make(w); run(b, 1); let most = 0, size = b.root.scale.y; const P = leg(b);
    run(b, 0.8, 60, (t) => {
      b.root.position.y = 9 * t - 14 * t * t;
      const [hip, knee] = P.caps, u = [0, 1, 2].map((k) => hip[k] - knee[k]), len = Math.hypot(...u) || 1;
      for (let i = HEM; i < P.n; i++) most = Math.max(most, u.reduce((s, v, k) => s + v * (P.x[i * 3 + k] - P.to[i * 3 + k]), 0) / len / size);
    });
    assert.ok(most > 0.005 && most < 0.09, `${w.d.name}'s hem rode up ${(100 * most).toFixed(1)} cm`);
  }
});
