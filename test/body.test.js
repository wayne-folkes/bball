import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { CREWS } from '../src/teams.js';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
// Canvases that take any drawing call and keep nothing: these tests are about shapes and memory.
const paint = () => new Proxy({}, { get: (o, k) => o[k] ?? (k === 'measureText' ? () => ({ width: 10 }) : k.startsWith?.('create') ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: paint }) };
const { makeParts, keepParts, builtParts, BONES } = await import('../src/body.js');
const { canvasTex } = await import('../src/toon.js');
const { sharpness } = await import('../src/stage.js');
const everyone = CREWS.flatMap((c) => c.players.map((d) => ({ c, d })));

// Vertices of one material group, as { x, y, z }.
const verts = ({ g }, mat) => {
  const { start, count } = g.groups.find((q) => q.materialIndex === mat), p = g.attributes.position;
  return [...new Set(g.index.array.subarray(start, start + count))].map((i) => ({ i, x: p.getX(i), y: p.getY(i), z: p.getZ(i) }));
};
const wide = (l) => Math.max(...l.map((v) => v.x)) - Math.min(...l.map((v) => v.x));

test('every player is a sound mesh', () => {
  for (const { c, d } of everyone) {
    const { g } = makeParts(d, c), a = g.attributes;
    for (const k of ['position', 'normal', 'skinWeight']) assert.ok(a[k].array.every(Number.isFinite), `${d.name} ${k}`);
    assert.ok(a.skinIndex.array.every((b) => b < BONES.length), d.name);
    for (let i = 0; i < a.position.count; i++) { const w = a.skinWeight.getX(i); assert.ok(w > -1e-6 && w < 1 + 1e-6 && Math.abs(w + a.skinWeight.getY(i) - 1) < 1e-5, `${d.name} weight ${w}`); }
  }
});

test('heads suit their bodies', () => {
  for (const { c, d } of everyone) {
    const q = makeParts(d, c), head = wide(verts(q, 2)), chest = wide(verts(q, 1).filter((v) => v.y > 1.45 && v.y < 1.6));
    assert.ok(head / chest > 0.34 && head / chest < 0.56, `${d.name}: head is ${(head / chest).toFixed(2)} of the shoulders`);
  }
});

test('a closed collar covers the base of the neck', () => {
  for (const { c, d } of everyone.filter(({ d }) => d.fit.top !== 'tank' || d.wear.under)) {
    const q = makeParts(d, c), surf = q.g.attributes.surf, torso = BONES.indexOf('torso'), si = q.g.attributes.skinIndex;
    const front = (l) => l.filter((v) => Math.abs(v.x) < 1e-4 && v.z > 0.02 && v.y > 1.64 && v.y < 1.69 && si.getX(v.i) === torso).sort((a, b) => b.y - a.y);
    const cloth = front(verts(q, 1)), neck = front(verts(q, 0)).filter((v) => surf.getX(v.i) === 1 && v.y < cloth[0].y);
    assert.ok(cloth.length > 1 && neck.length, d.name);
    for (const v of neck) { const i = Math.max(1, cloth.findIndex((k) => k.y <= v.y)), [a, b] = [cloth[i - 1], cloth[i]], z = a.z + (b.z - a.z) * (a.y - v.y) / (a.y - b.y || 1); assert.ok(v.z < z, `${d.name}: neck ${v.z.toFixed(3)} through collar ${z.toFixed(3)} at ${v.y.toFixed(3)}`); }
  }
});

test('players who leave the screen leave memory', () => {
  everyone.forEach(({ c, d }) => makeParts(d, c)); assert.equal(builtParts().length, everyone.length);
  const gone = makeParts(everyone[14].d, everyone[14].c).moods.cool.image; assert.ok(gone.width);
  keepParts(new Set(CREWS[0].players.map((d) => d.name)));
  assert.deepEqual(builtParts().sort(), CREWS[0].players.map((d) => d.name).sort()); assert.equal(gone.width, 0);
  const old = makeParts(CREWS[0].players[0], CREWS[0]); keepParts(new Map(CREWS[0].players.map((d, i) => [d.name, i ? CREWS[0].name : CREWS[3].name])));
  assert.notEqual(makeParts(CREWS[0].players[0], CREWS[3]), old, 'a player who changes crews gets a new jersey');
  const own = makeParts(CREWS[1].players[0], CREWS[1], ['cool'], true); assert.equal(builtParts().length, 3); assert.ok(own.g);
});

test('a canvas is emptied once its picture is uploaded, unless it is kept', () => {
  const t = canvasTex(64, 32, () => {}), k = canvasTex(64, 32, () => {}, { keep: true });
  t.onUpdate(); assert.equal(t.image.width, 0); assert.equal(t.onUpdate, null); assert.ok(!k.onUpdate); assert.equal(k.image.width, 64);
});

test('big windows are drawn at a pixel count the graphics card can keep up with', () => {
  for (const [w, h] of [[2560, 1440], [3008, 1692], [3840, 2160]]) { const r = sharpness(w, h, 2); assert.ok(w * h * r * r < 3.7e6, `${w}x${h}`); }
  assert.equal(sharpness(1280, 720, 2), 1.75); assert.equal(sharpness(1440, 820, 1), 1); assert.equal(sharpness(1440, 820, 2, 0.1), 0.6);
});

test('postgame portraits keep every upper-body outline and raised hand inside the picture', async () => {
  const { Baller } = await import('../src/players.js');
  const { victoryCamera } = await import('../src/recap.js');
  const { Vector3 } = await import('three');
  const v = new Vector3();
  for (const { d, c } of everyone) {
    const b = new Baller(d, c, ['cool'], true);
    const cam = victoryCamera(b);
    cam.updateMatrixWorld();
    for (const mesh of b.root.children.filter((obj) => obj.isSkinnedMesh)) {
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        if (v.y < b.root.scale.y) continue;
        v.project(cam);
        if (!(Math.abs(v.x) < 0.97 && v.y < 0.97 && v.y > -1 && Math.abs(v.z) < 1))
          assert.fail(`${d.name} clipped at ${v.toArray()}`);
      }
    }
    b.dispose(); b.free();
  }
});
