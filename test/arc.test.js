import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { hoopX, DT } from '../src/sim.js';

const THREE_URL = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: THREE_URL, format: 'module', shortCircuit: true } : next(name, ctx)) });
const THREE = await import('three');
const { ArcGlow, GLOW } = await import('../src/arc.js');
const { Stage } = await import('../src/stage.js');

const setup = () => {
  const s = Object.create(Stage.prototype), arc = new ArcGlow(new THREE.Group());
  Object.assign(s, { arc, hype: 0, netKick() {}, spectacle: { clear() {} } });
  const g = { crews: [{ main: '#ff0000' }, { main: '#0000ff' }] };
  return { s, arc, make: (team, pts) => { s.onEvent({ type: 'swish', p: { team }, pts }, g); arc.update(DT); } };
};

test('only a make from beyond the arc lights it', () => {
  const { arc, make } = setup();
  make(0, 1); assert.ok(!arc.mesh.visible);
  make(0, 2); assert.ok(arc.mesh.visible);
});

test('the arc that lights is the one shot at, in the shooters\' colour', () => {
  for (const team of [0, 1]) {
    const { arc, make } = setup(); make(team, 2); arc.mesh.updateMatrixWorld();
    assert.equal(arc.mesh.position.x, hoopX(team));
    const top = new THREE.Vector3(1, 0, 0).applyMatrix4(arc.mesh.matrixWorld); assert.ok(Math.abs(top.x) < Math.abs(hoopX(team)), 'it bulges toward half court');
    assert.equal(arc.mat.uniforms.colour.value.getHexString(), team ? '0000ff' : 'ff0000');
  }
});

test('it fades out by itself, holds while the game is paused, and a cut wipes it', () => {
  const { s, arc, make } = setup(); make(0, 2);
  const at = arc.age; arc.update(0); assert.equal(arc.age, at);
  let last = 1; for (let t = 0; t < GLOW; t += DT) { arc.update(DT); assert.ok(arc.mat.uniforms.power.value <= last); last = arc.mat.uniforms.power.value; }
  arc.update(DT); assert.ok(!arc.mesh.visible); assert.ok(last < 0.01);
  make(1, 2); s.cut(); assert.ok(!arc.mesh.visible);
});
