// The arc lights up when a shot from beyond it drops: a flash that runs round the painted line from the top, in the shooters' colour, then dies away.
import * as THREE from 'three';
import { ARC, HL, HOOP_X, hoopX } from './sim.js';

export const GLOW = 1.7;      // seconds from the ball dropping to the line going dark
const REACH = 0.75, ENDS = Math.acos((HOOP_X - HL) / ARC) + 0.1;      // how far the light spills either side of the line, and the angle where it meets the baseline

export class ArcGlow {
  constructor(parent) {
    // Faces up only, so the mirror below never sees it. Its middle points along +x, and it is turned round for the hoop on the right.
    const g = new THREE.RingGeometry(ARC - REACH, ARC + REACH, 96, 1, -ENDS, ENDS * 2).rotateX(-Math.PI / 2);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { colour: { value: new THREE.Color() }, power: { value: 0 }, run: { value: 0 } },
      vertexShader: 'varying vec2 w; void main(){ w = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      defines: { ARC: ARC.toFixed(2), BACK: (HL - HOOP_X).toFixed(2), REACH: REACH.toFixed(2) },
      fragmentShader: `varying vec2 w; uniform vec3 colour; uniform float power, run;
        void main(){
          float d = abs(length(w) - ARC), core = 1. - smoothstep(.05, .1, d), spill = pow(max(0., 1. - d / REACH), 2.5);
          float lit = smoothstep(run, run - .35, abs(atan(w.y, w.x))) * smoothstep(-BACK - .1, -BACK, w.x);      // as far round as the light has got, and no further than the baseline
          gl_FragColor = vec4(mix(colour * 1.6, colour * 1.4 + 1.3, core), max(core, spill * .6) * lit * power);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.position.y = 0.02; this.mesh.renderOrder = 1; this.mesh.visible = false; parent.add(this.mesh);
    this.age = GLOW;
  }

  light(team, colour) {
    const x = hoopX(team); this.mesh.position.x = x; this.mesh.rotation.y = x > 0 ? Math.PI : 0;
    this.mat.uniforms.colour.value.set(colour); this.age = 0;
  }
  clear() { this.age = GLOW; this.mesh.visible = false; }

  update(dt) {
    if (!(this.mesh.visible = this.age < GLOW)) return;
    const u = this.mat.uniforms, k = this.age / GLOW;
    u.run.value = 0.5 + this.age * 11; u.power.value = 1 - k * k * (3 - 2 * k);
    this.age += dt;
  }
}
