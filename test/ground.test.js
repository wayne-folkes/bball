import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const THREE = await import('three');
const { Contacts } = await import('../src/ground.js');

const at = (x, y, z, turn = 0) => ({ matrixWorld: new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z) });
const player = (y) => ({ root: { visible: true, scale: { y: 1 } }, b: { lAn: at(0.2, y, 0, Math.PI / 2), rAn: at(-0.2, y, 0), body: at(0, y + 0.9, 0) } });
const foot = (c, i) => { const m = new THREE.Matrix4(); c.mesh.getMatrixAt(i, m); return m; };

test('each planted foot gets its own patch, turned with the shoe', () => {
  const c = new Contacts(new THREE.Scene()); c.update([player(0.115)], null);
  assert.equal(c.mesh.count, 3);
  const long = new THREE.Vector3().setFromMatrixColumn(foot(c, 1), 2);
  assert.ok(Math.abs(long.x) > 0.4 && Math.abs(long.z) < 1e-6);
  assert.ok(new THREE.Vector3(0, 0, 0).applyMatrix4(foot(c, 2)).x < 0);
  assert.ok(foot(c, 1).determinant() > 0, 'faces up');
});

test('patches fade as a player leaves the ground and vanish up high', () => {
  const c = new Contacts(new THREE.Scene()); c.update([player(0.115)], null); const down = c.dark.array[1];
  c.update([player(0.35)], null); assert.ok(c.dark.array[1] < down * 0.6);
  c.update([player(2)], null); assert.equal(c.mesh.count, 0);
});

test('a full court fits, and missing or hidden players are skipped', () => {
  const c = new Contacts(new THREE.Scene()), ball = { visible: true, position: new THREE.Vector3(0, 0.17, 0) };
  c.update([...Array.from({ length: 6 }, () => player(0.115)), null, { ...player(0.115), root: { visible: false, scale: { y: 1 } } }], ball);
  assert.equal(c.mesh.count, 19);
});
