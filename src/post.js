// Screen pass: ink outlines on everything, bloom on the lights, then a per-court colour grade.
import * as THREE from 'three';

const vertexShader = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: 'varying vec2 v;' + fragmentShader, uniforms, depthTest: false, depthWrite: false });

export class Post {
  constructor(renderer) {
    this.r = renderer;
    const half = { type: THREE.HalfFloatType };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.a = new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false }); this.b = this.a.clone();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
    this.bright = pass('uniform sampler2D t; void main(){ vec3 c = texture2D(t, v).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c, vec3(6.)) * smoothstep(1.25, 2.1, l), 1.); }', { t: { value: null } });
    this.blur = pass(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * .2;
      for (int i = 1; i < 5; i++) { float w = .2 - float(i) * .035; c += (texture2D(t, v + d * float(i) * 1.6).rgb + texture2D(t, v - d * float(i) * 1.6).rgb) * w; } gl_FragColor = vec4(c / 1.1, 1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.mix = pass(`uniform sampler2D t, z, glow; uniform vec2 px; uniform float near, far, sat; uniform vec3 shadow, light;
      float depth(vec2 p){ float d = texture2D(z, p).x; return near * far / (far - d * (far - near)); }
      void main(){
        vec3 c = texture2D(t, v).rgb;
        float m = depth(v), l = depth(v - vec2(px.x, 0.)), r = depth(v + vec2(px.x, 0.)), u = depth(v + vec2(0., px.y)), b = depth(v - vec2(0., px.y));
        float e = (abs(l + r - 2. * m) + abs(u + b - 2. * m)) / m;         // second difference, so sloping floors stay clean
        float line = m > far * .5 ? 0. : smoothstep(.018, .05, e) * mix(.85, .16, smoothstep(14., 85., m));
        c = mix(c, vec3(.012, .008, .02), line);
        c += texture2D(glow, v).rgb * .85;
        c = mix(c, .72 + .28 * (1. - exp(-(c - .72) / .28)), step(.72, c));   // soft shoulder instead of clipping
        float y = dot(c, vec3(.3, .59, .11));
        c = mix(vec3(y), c, sat) * mix(shadow, light, smoothstep(0., .75, y));
        vec2 q = v - .5; c *= 1. - dot(q, q) * .5;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`, { t: { value: null }, z: { value: null }, glow: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.3 }, far: { value: 500 }, sat: { value: 1.1 }, shadow: { value: new THREE.Color(1, 1, 1) }, light: { value: new THREE.Color(1, 1, 1) } });
  }

  size(w, h) {
    this.main.setSize(w, h); const s = [Math.ceil(w / 4), Math.ceil(h / 4)]; this.a.setSize(...s); this.b.setSize(...s);
    this.mix.uniforms.px.value.set(1.15 / w, 1.15 / h).multiplyScalar(Math.max(1, h / 900));
  }

  grade({ sat = 1.1, shadow = [1, 1, 1], light = [1, 1, 1] } = {}) { const u = this.mix.uniforms; u.sat.value = sat; u.shadow.value.setRGB(...shadow); u.light.value.setRGB(...light); }

  draw(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }

  render(scene, camera) {
    this.r.setRenderTarget(this.main); this.r.render(scene, camera);
    this.bright.uniforms.t.value = this.main.texture; this.draw(this.bright, this.a);
    const u = this.blur.uniforms;
    for (const k of [1, 2.2]) {
      u.t.value = this.a.texture; u.d.value.set(k / this.a.width, 0); this.draw(this.blur, this.b);
      u.t.value = this.b.texture; u.d.value.set(0, k / this.a.height); this.draw(this.blur, this.a);
    }
    const m = this.mix.uniforms; m.t.value = this.main.texture; m.z.value = this.main.depthTexture; m.glow.value = this.a.texture; m.near.value = camera.near; m.far.value = camera.far;
    this.draw(this.mix, null);
  }
}
