import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const { unpack } = await import('../src/courts/liberty.js');

test('the statue unpacks whole: feet on the ground, torch in the air, copper first and then the flame', () => {
  const b = readFileSync(new URL('../assets/liberty.bin', import.meta.url)), g = unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); g.computeBoundingBox();
  assert.ok(Math.abs(g.boundingBox.min.y) < 0.2 && g.boundingBox.max.y > 44 && g.boundingBox.max.y < 49);
  const [copper, flame] = g.groups, p = g.attributes.position; assert.equal(copper.start, 0); assert.equal(copper.count, flame.start); assert.equal(flame.start + flame.count, g.index.count); assert.ok(flame.count > 0);
  for (let i = 0; i < g.index.count; i++) { const v = g.index.array[i]; assert.ok(v < p.count); if (i >= flame.start) assert.ok(p.getY(v) > 40, 'only the flame is gilded'); }
});
