// Soft dark patches where shoes and the ball meet the ground, so nobody looks like they're floating. The sun's shadow says
// where a player is; these say how close each foot is to the floor. One instanced draw for the whole court.
import * as THREE from 'three';

const SOLE = 0.1, MAX = 24;      // the ankle bone's height above the floor in a flat shoe, for a player at scale 1
const fade = (h, reach) => { const t = Math.max(0, 1 - Math.max(0, h) / reach); return t * t; };

export class Contacts {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);      // faces up only, so the mirror below never sees it
    this.dark = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('dark', this.dark);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute float dark; varying float vD; varying vec2 vP; void main(){ vD = dark; vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float vD; varying vec2 vP; void main(){ float k = max(0., 1. - dot(vP, vP)); gl_FragColor = vec4(.02, .012, .05, vD * k * k * (3. - 2. * k)); }',
    }), MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.count = 0;
    scene.add(this.mesh);
  }

  // A patch at x, z, turned so its long side runs along (dx, dz).
  put(x, z, dx, dz, wide, long, dark) {
    const n = this.mesh.count; if (dark < 0.02 || n >= MAX) return;
    const m = this.mesh.instanceMatrix.array, o = n * 16, l = Math.hypot(dx, dz) || 1, ux = l > 1e-6 ? dx / l : 0, uz = l > 1e-6 ? dz / l : 1;
    m[o] = uz * wide; m[o + 1] = 0; m[o + 2] = -ux * wide; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = ux * long; m[o + 9] = 0; m[o + 10] = uz * long; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = 0.024; m[o + 14] = z; m[o + 15] = 1;
    this.dark.array[n] = dark; this.mesh.count = n + 1;
  }

  update(ballers, ball) {
    this.mesh.count = 0;
    for (const b of ballers) {
      if (!b || !b.root.visible) continue;
      const s = b.root.scale.y, l = b.b.lAn.matrixWorld.elements, r = b.b.rAn.matrixWorld.elements, h = b.b.body.matrixWorld.elements;
      const low = Math.min(l[13], r[13]) - SOLE * s, span = Math.hypot(l[12] - r[12], l[14] - r[14]);
      // A broad, faint patch under the whole player, stretched between the feet.
      this.put((l[12] + r[12] + h[12]) / 3, (l[14] + r[14] + h[14]) / 3, l[12] - r[12], l[14] - r[14], 0.75 * s, 0.8 * s + span * 1.1, 0.42 * fade(low, 1.5));
      for (let i = 0; i < 2; i++) { const e = i ? r : l, y = Math.max(0, e[13] - SOLE * s), k = 1 + y * 1.2; this.put(e[12] + e[8] / s * 0.05, e[14] + e[10] / s * 0.05, e[8], e[10], 0.25 * s * k, 0.48 * s * k, 0.85 * fade(y, 0.5)); }
    }
    if (ball?.visible) { const p = ball.position, y = Math.max(0, p.y - 0.17), k = 0.3 + y * 0.16; this.put(p.x, p.z, 0, 1, k, k, 0.7 * fade(y, 2.2)); }
    this.mesh.instanceMatrix.needsUpdate = this.dark.needsUpdate = true;
  }
}
