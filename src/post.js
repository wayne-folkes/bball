// Screen pass: ink outlines on everything, wide bloom on the lights, then a per-court colour grade.
import * as THREE from 'three';

const vertexShader = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: 'varying vec2 v;' + fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
const LEVELS = 5;
// Packed colour with no alpha: half the memory of plain half floats, which counts when every pixel is held four times over.
// A graphics card that can't draw to it gets plain half floats.
export const packed = (r) => ({ type: THREE.HalfFloatType, ...(r.extensions.has('EXT_color_buffer_float') ? { format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : {}) });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.bloomCut = 1.05;
    const colour = packed(renderer);
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...colour, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.mips = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, { ...colour, depthBuffer: false }));
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
    // Shrink through a chain of ever smaller images, then add them back up: a soft glow with a long tail.
    const u = () => ({ t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } });
    this.down = pass(`uniform sampler2D t; uniform vec2 d; uniform float cut; void main(){
      vec3 c = texture2D(t, v).rgb * .5; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., i == 0 || i == 2 ? -1. : 1.); c += texture2D(t, v + d * o).rgb * .125; }
      float l = max(c.r, max(c.g, c.b)); if (cut > 0.) c = min(c, vec3(8.)) * smoothstep(cut, cut + .9, l); gl_FragColor = vec4(c, 1.); }`, u());
    this.up = pass(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * .25;
      c += (texture2D(t, v + vec2(d.x, 0.)).rgb + texture2D(t, v - vec2(d.x, 0.)).rgb + texture2D(t, v + vec2(0., d.y)).rgb + texture2D(t, v - vec2(0., d.y)).rgb) * .125;
      c += (texture2D(t, v + d).rgb + texture2D(t, v - d).rgb + texture2D(t, v + vec2(d.x, -d.y)).rgb + texture2D(t, v + vec2(-d.x, d.y)).rgb) * .0625; gl_FragColor = vec4(c * .82, 1.); }`, u(), { blending: THREE.AdditiveBlending, transparent: true });
    this.mix = pass(`uniform sampler2D t, z, glow; uniform vec2 px; uniform float near, far, sat, bloom, vig, film, seed; uniform vec3 shadow, light, mood;
      float depth(vec2 p){ float d = texture2D(z, p).x; return near * far / (far - d * (far - near)); }
      void main(){
        vec3 c = texture2D(t, v).rgb;
        c *= mix(mood, vec3(1.), smoothstep(.95, 2.2, max(c.r, max(c.g, c.b))));      // a finale tints the court, never its own lights
        float m = depth(v), l = depth(v - vec2(px.x, 0.)), r = depth(v + vec2(px.x, 0.)), u = depth(v + vec2(0., px.y)), b = depth(v - vec2(0., px.y));
        float e = (abs(l + r - 2. * m) + abs(u + b - 2. * m)) / m;         // second difference, so sloping floors stay clean
        float line = smoothstep(.018, .05, e) * mix(.9, 0., smoothstep(12., 110., m));
        c = mix(c, c * .06, line);
        c += texture2D(glow, v).rgb * bloom;
        c = mix(c, .72 + .28 * (1. - exp(-(c - .72) / .28)), step(.72, c));   // soft shoulder instead of clipping
        float y = dot(c, vec3(.3, .59, .11));
        c = max(mix(vec3(y), c, sat), 0.) * mix(shadow, light, smoothstep(0., .6, y));
        if (film > 0.) {         // replays: a little drained and warm, with grain, like a broadcast tape
          float g = dot(c, vec3(.3, .59, .11));
          c = mix(c, (mix(vec3(g), c, .7) - .5) * 1.12 + .5, film) * mix(vec3(1.), vec3(1.07, 1., .88), film);
          c += (fract(sin(dot(floor(v / px * .5) + seed, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .05 * film;
        }
        vec2 q = v - .5; c *= 1. - dot(q, q) * (vig + film * 1.1);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`, { t: { value: null }, z: { value: null }, glow: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.3 }, far: { value: 500 }, sat: { value: 1.1 }, bloom: { value: 0.2 }, vig: { value: 0.7 }, film: { value: 0 }, seed: { value: 0 }, mood: { value: new THREE.Vector3(1, 1, 1) }, shadow: { value: new THREE.Color() }, light: { value: new THREE.Color() } });
  }

  // Frees what sits on the graphics card. All of it is made again the next time it is drawn.
  lose() { for (const x of [this.main, ...this.mips, this.down, this.up, this.mix, this.quad.geometry]) x.dispose(); }

  size(w, h) {
    this.main.setSize(w, h);
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    this.mix.uniforms.px.value.set(1.15 / w, 1.15 / h).multiplyScalar(Math.max(1, h / 900));
  }

  grade({ sat = 1.12, shadow = [1, 1, 1], light = [1, 1, 1], bloom = 0.22, bloomCut = 1.05, vig = 0.7 } = {}) {
    this.bloomCut = bloomCut;
    const u = this.mix.uniforms; u.sat.value = sat; u.bloom.value = bloom; u.vig.value = vig; u.shadow.value.setRGB(...shadow); u.light.value.setRGB(...light);
  }

  mood(r, g, b) { this.mix.uniforms.mood.value.set(r, g, b); }
  film(k, t) { const u = this.mix.uniforms; u.film.value = k < 0.01 ? 0 : k; u.seed.value = Math.floor(t * 24) % 97 * 7.3; }

  draw(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }

  render(scene, camera) {
    const auto = this.r.autoClear; this.r.setRenderTarget(this.main); this.r.render(scene, camera);
    const d = this.down.uniforms, u = this.up.uniforms;
    this.mips.forEach((m, i) => { const s = i ? this.mips[i - 1] : this.main; d.t.value = s.texture; d.d.value.set(1 / s.width, 1 / s.height); d.cut.value = i ? 0 : this.bloomCut; this.draw(this.down, m); });
    this.r.autoClear = false;
    for (let i = LEVELS - 1; i > 0; i--) { const s = this.mips[i]; u.t.value = s.texture; u.d.value.set(1 / s.width, 1 / s.height); this.draw(this.up, this.mips[i - 1]); }
    this.r.autoClear = auto;
    const m = this.mix.uniforms; m.t.value = this.main.texture; m.z.value = this.main.depthTexture; m.glow.value = this.mips[0].texture; m.near.value = camera.near; m.far.value = camera.far;
    this.draw(this.mix, null);
  }
}
