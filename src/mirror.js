// Wet ground: renders the scene from below the floor and lets floor materials sample it.
import * as THREE from 'three';
import { packed } from './post.js';

export const reflection = { tMirror: { value: null }, mirrorMat: { value: new THREE.Matrix4() } };

// Make a ground material reflective. gloss: overall sheen, puddle: extra shine in patches, rough: blur.
export function wet(mat, { gloss = 0.3, puddle = 0.5, rough = 1 }) {
  mat.userData.keep = true;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, reflection, { wetness: { value: new THREE.Vector3(gloss, puddle, rough) } });
    s.vertexShader = 'uniform mat4 mirrorMat; varying vec4 vMir; varying vec3 vWp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vMir = mirrorMat * vec4(vWp, 1.);');
    s.fragmentShader = `uniform sampler2D tMirror; uniform vec3 wetness; varying vec4 vMir; varying vec3 vWp;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      ` + s.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 mu = vMir.xy / vMir.w;
      float pud = smoothstep(.52, .66, n2(vWp.xz * .34) * .65 + n2(vWp.xz * 1.1) * .35), rgh = wetness.z * mix(1., .16, pud);
      mu += (vec2(n2(vWp.xz * 9.), n2(vWp.zx * 9. + 7.)) - .5) * .012 * rgh;
      vec3 ref = vec3(0.); float wsum = 0., jit = h2(gl_FragCoord.xy) - .5;
      for (int i = -4; i < 5; i++) { float k = (float(i) + jit) / 4., w = 1. - abs(k) * .8; ref += min(texture2D(tMirror, mu + vec2(k * .002, k * .036) * rgh).rgb, vec3(5.)) * w; wsum += w; }
      ref /= wsum;
      float graze = pow(1. - clamp(normalize(cameraPosition - vWp).y, 0., 1.), 2.5);
      float mixIn = clamp(mix(wetness.x, wetness.y, pud) * (.25 + graze), 0., .9);
      outgoingLight = outgoingLight * (1. - mixIn * .55) + ref * mixIn;
      #include <opaque_fragment>`);
  };
  return mat;
}

const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
export class Mirror {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.PerspectiveCamera(); this.look = new THREE.Vector3();
    this.target = new THREE.WebGLRenderTarget(4, 4, packed(renderer));
    reflection.tMirror.value = this.target.texture;
  }
  lose() { this.target.dispose(); }
  size(w, h) { this.target.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); }

  render(scene, camera, look, hide) {
    const c = this.cam;
    c.position.copy(camera.position); c.position.y *= -1;
    c.up.set(0, 1, 0); c.lookAt(this.look.set(look.x, -look.y, look.z));
    c.far = camera.far; c.near = camera.near; c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix);
    reflection.mirrorMat.value.copy(bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Tilt the near plane onto the floor so nothing underneath it leaks in.
    const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0).applyMatrix4(c.matrixWorldInverse), n = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), m = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(n.x) + m[8]) / m[0], (Math.sign(n.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
    n.multiplyScalar(2 / n.dot(q)); m[2] = n.x; m[6] = n.y; m[10] = n.z + 1 - 0.003; m[14] = n.w;
    for (const o of hide) o.visible = false;
    this.r.setRenderTarget(this.target); this.r.render(scene, c);
    for (const o of hide) o.visible = true;
  }
}
