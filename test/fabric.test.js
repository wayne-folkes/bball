import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { CREWS } from '../src/teams.js';

const url = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => name === 'three' ? { url, format: 'module', shortCircuit: true } : next(name, ctx) });
const { Baller } = await import('../src/players.js');
const { shortDrop } = await import('../src/body.js');
const { fabric } = await import('../src/fabric.js');
const { Vector3 } = await import('three');

test('raised thighs tilt the shorts toward gravity without displacing the opening', () => {
  for (const def of CREWS.flatMap((c) => c.players)) {
    if (def.fit.short < 0.3) continue;
    const rig = Object.create(Baller.prototype);
    rig.rig(def);
    const b = rig.b, drape = fabric(b, def);
    const center = new Vector3(0, -shortDrop(def), 0);
    b.lHip.rotation.x = -1.1;
    drape(0.5);
    b.lShort.updateMatrix();
    assert.ok(center.clone().applyMatrix4(b.lShort.matrix).distanceTo(center) < 1e-6, def.name);
    const front = center.clone().add(new Vector3(0, 0, 0.1)).applyMatrix4(b.lShort.matrix);
    assert.ok(front.y < center.y, def.name);
    if (def.fit.short >= 0.65) assert.ok(front.y < center.y - 0.035, def.name);
  }
});
