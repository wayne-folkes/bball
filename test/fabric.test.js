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

// Sprint off the mark, stop dead at 1.2 s, then jump. Calls each(t) after every frame.
const drill = (b, each) => {
  run(b, 1);
  for (let i = 0; i < 168; i++) {
    const t = i / 60;
    if (t < 1.2) b.root.position.z += Math.min(6, t * 12) / 60;
    const u = t - 2, leg = t < 1.2 ? Math.sin(t * 14) : 0;
    b.root.position.y = u > 0 && u < 0.64 ? 9 * u - 14 * u * u : 0;
    b.b.lHip.rotation.x = leg * 0.8; b.b.rHip.rotation.x = -leg * 0.8; b.b.lKn.rotation.x = 0.6 + 0.6 * leg; b.b.rKn.rotation.x = 0.6 - 0.6 * leg;
    b.cloth.step(1 / 60); each(t);
  }
};

test('long trousers swing on the move and settle, and the hem stays round the ankle', () => {
  for (const w of everyone) {
    if (w.d.fit.short >= 0.3) continue;
    const b = make(w), size = b.root.scale.y, P = leg(b);
    assert.ok(P, `${w.d.name} has no trouser panel`);
    let swing = 0, hem = 0, slide = 0;
    drill(b, () => {
      const [, knee, ankle] = P.caps, u = [0, 1, 2].map((k) => knee[k] - ankle[k]), len = Math.hypot(...u) || 1;
      for (let i = COLS; i < P.n; i++) {
        const d = [0, 1, 2].map((k) => P.x[i * 3 + k] - P.to[i * 3 + k]), far = Math.hypot(...d) / size;
        if (i < HEM) swing = Math.max(swing, far);
        else { hem = Math.max(hem, far); slide = Math.max(slide, Math.abs(d.reduce((s, v, k) => s + v * u[k], 0)) / len / size); }
      }
    });
    assert.ok(swing > 0.02 && swing < 0.06, `${w.d.name}'s trousers moved ${(100 * swing).toFixed(1)} cm`);
    assert.ok(hem < 0.032, `${w.d.name}'s hem strayed ${(100 * hem).toFixed(1)} cm`);
    assert.ok(slide < 0.018, `${w.d.name}'s hem slid ${(100 * slide).toFixed(1)} cm along the shin`);
    b.b.lKn.rotation.x = b.b.rKn.rotation.x = 0; run(b, 2); assert.ok(stray(b) < 0.045, `${w.d.name} settles: ${stray(b)}`);
  }
});

test('with the feet together, neither leg of a garment passes through the other', () => {
  for (const w of everyone) for (const close of [0, 0.06, 0.12]) {
    if (w.d.fit.short < 0.3 && close > 0.06) continue;      // trousers only give a little: they can't leave the leg
    const b = make(w); b.b.lHip.rotation.z = -close; b.b.rHip.rotation.z = close; run(b, 2);
    const inv = b.b.body.matrixWorld.clone().invert().elements;
    for (const p of b.cloth.panels.filter((q) => q.leg)) {
      const side = p.name[0] === 'l' ? 1 : -1;
      for (let i = COLS; i < p.n; i++) {
        const a = i * 3, across = -side * (inv[0] * p.x[a] + inv[4] * p.x[a + 1] + inv[8] * p.x[a + 2] + inv[12]);
        assert.ok(across < (w.d.fit.short < 0.3 ? 0.016 : 0.004), `${w.d.name}'s ${p.name} reaches ${(100 * across).toFixed(1)} cm into the other leg at ${close}`);
      }
    }
  }
});

test('a shirt never falls in far enough to show the stomach, even upside down', () => {
  for (const w of everyone) {
    const b = make(w), p = b.cloth.panels.find((q) => q.shirt); if (!p) continue;
    let worst = 0; run(b, 2, 60, (t) => {
      if (!t) return;      // nothing has hung yet
      for (let i = COLS, r = COLS; i < COLS * 2; i++) {      // the row by the ribs, where cloth and stomach lie closest
        const mid = [0, 1, 2].map((k) => { let s = 0; for (let j = r; j < r + COLS; j++) s += p.to[j * 3 + k] / COLS; return s; }), o = mid.map((m, k) => p.to[i * 3 + k] - m), l = Math.hypot(...o);
        worst = Math.max(worst, -o.reduce((s, v, k) => s + v / l * (p.x[i * 3 + k] - p.to[i * 3 + k]), 0) / b.root.scale.y);
      }
      b.root.rotation.x = t * 7; b.b.torso.rotation.x = -0.5 * Math.sin(t * 5);
    });
    assert.ok(worst < 0.02, `${w.d.name}'s shirt falls ${(worst * 100).toFixed(1)} cm in`);
  }
});
