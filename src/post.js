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
    this.wash = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });      // water in the air, from water.js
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
    this.mix = pass(`uniform sampler2D t, z, glow, wash; uniform vec2 px; uniform float near, far, sat, bloom, vig, film, seed, wet, sheet, soak; uniform vec3 shadow, light, mood;
      float depth(vec2 p){ float d = texture2D(z, p).x; return near * far / (far - d * (far - near)); }
      float rnd(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1., 0.)), f.x), mix(rnd(i + vec2(0., 1.)), rnd(i + vec2(1.)), f.x), f.y); }
      float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 3.7) * .28 + noise(p * 4.3 + 9.1) * .17; }
      // Water on the lens, wet seconds after it hit. sheen: the sheet that comes with the wave, streaming down and thinning until it breaks.
      float sheen(vec2 p){ vec2 q = p * vec2(3.4, 1.25) + vec2(0., wet * 1.5); q += vec2(fbm(q * 1.4 + 5.), fbm(q * 1.4 + 11.)) * .9; float th = -.35 + wet * .95 + p.y * .22; return smoothstep(th, th + .5, fbm(q)) * (1. - smoothstep(.85, 1.35, wet)) * sheet; }
      // Beads left behind. Each is a small round lens, a bit out of true. xy: which way it bends, z: how much of a bead is here.
      vec3 bead(vec2 d, float r){ float q = dot(d, d) / (r * r); return q > 1. ? vec3(0.) : vec3(d / r * (.35 + .65 * q), (1. - smoothstep(.72, 1., q))); }
      vec3 still(vec2 p, float n, float many, float last, float s){
        vec2 g = p * n, i = floor(g), f = fract(g) - .5; float a = rnd(i + s), b = rnd(i + s + 3.3), k = rnd(i + s + 7.9), r = (.1 + .26 * k * k) * step(rnd(i + s + 5.1), many) * smoothstep(0., .1, wet - .12 - .35 * a) * (1. - smoothstep(last * (.45 + .4 * b), last, wet)); if (r < .01) return vec3(0.);
        vec2 d = f - (vec2(a, b) - .5) * .5; d += (vec2(noise(g * 2.6 + s), noise(g * 2.6 + s + 20.)) - .5) * .2; return bead(d, r);
      }
      // The heavy ones. They stick, let go, slip, and leave a clean track with a few crumbs in it.
      vec3 slip(vec2 p, float n, float s){
        float i = floor(p.x * n), a = rnd(vec2(i, s)), b = rnd(vec2(i, s + 4.)), m = max(0., wet - .25 - a * .7), fall = m * (.12 + .2 * b) + .045 * (m * 5. - sin(m * 5. + a * 6.) + sin(a * 6.)) * (.3 + b); if (a > .72) return vec3(0.);
        float y = 1.05 - b * .75 - fall, x = (i + .3 + .4 * rnd(vec2(i, s + 9.))) / n + .012 * sin(p.y * 17. + a * 9.) + .006 * sin(p.y * 41. + b * 9.), r = (.011 + .011 * b) * (1. - smoothstep(2.2, 3., wet)) * smoothstep(0., .1, m); vec2 d = p - vec2(x, y); d.y *= d.y > 0. ? .6 : .95;
        vec3 o = bead(d, max(r, 1e-4)); if (o.z > 0.) return o;
        float up = p.y - y, long_ = min(fall + .03, .5); if (up > 0. && up < long_) { float w = r * .5 * (1. - up / long_); vec2 g = vec2(p.x - x, (fract(p.y * 46.) - .5) / 46.); o = bead(g, max(1e-4, w * (.35 + .75 * rnd(vec2(floor(p.y * 46.), i))))); }
        return o;
      }
      void main(){
        vec2 w = v, as = vec2(px.y / px.x, 1.); float glint = 0., blur = 0., froth = 0., shade = 1.;
        if (wet >= 0.) {
          vec2 p = v * as, e = vec2(.004, 0.); vec3 b = still(p, 7., .3, 3., 0.); if (b.z <= 0.) b = still(p + .31, 15., .34, 2.4, 20.); if (b.z <= 0.) b = still(p + .73, 34., .36, 1.8, 40.); vec3 s = slip(p, 7., 60.); if (s.z > 0.) b = s;
          float f = 0.; if (wet < 1.35 && sheet > 0.) { f = sheen(p); vec2 g = vec2(sheen(p + e.xy) - f, sheen(p + e.yx) - f) / e.x; w += g * .012 * min(1., 7. / max(1., length(g))) / as; glint += smoothstep(3.5, 9., dot(g, vec2(-.45, .9))) * .3; froth = smoothstep(.45, .8, fbm(p * vec2(11., 7.) + vec2(0., wet * 5.)) + .25 * f) * exp(-wet * 7.) * f * .5; }
          blur = max(f * .011, .0035 * sheet * (1. - smoothstep(.3, 1.7, wet)));
          if (b.z > 0.) { float k = b.z * (1. - f * .7); w = mix(w, v - b.xy * .075 / as, k); blur *= 1. - k; float q = length(b.xy); shade = 1. - .38 * smoothstep(.55, 1., q) * k * smoothstep(-.6, .7, b.y / max(q, .01)); vec2 l = b.xy - vec2(-.34, .42); glint += k * (1. - smoothstep(.008, .035, dot(l, l))) * .9 + k * smoothstep(.6, .95, q) * (1. - smoothstep(-1., .3, b.y / max(q, .01))) * .1; }
          w = clamp(w, .002, .998);
        }
        // The droplets in the air, taken together as one surface.
        float pool = 0., mist = 0., thick = 0.; vec3 N = vec3(0., 0., 1.);
        if (soak > 0.) {
          vec2 d = px * 1.7; vec4 a0 = texture2D(wash, w); thick = 1. - exp(-a0.r * .9); mist = a0.g;
          vec2 g = log((1. + 1.6 * vec2(texture2D(wash, w + vec2(d.x, 0.)).r, texture2D(wash, w + vec2(0., d.y)).r)) / (1. + 1.6 * vec2(texture2D(wash, w - vec2(d.x, 0.)).r, texture2D(wash, w - vec2(0., d.y)).r)));          // logs, so deep water still shows its ropes and ridges
          pool = smoothstep(.1, .3, thick); N = normalize(vec3(-g * 2.4, 1.)); w = clamp(w + N.xy * .045 * pool / as, .002, .998);
        }
        vec3 c = texture2D(t, w).rgb;
        if (blur > .0004) { for (float i = 1.; i < 13.; i++) c += texture2D(t, clamp(w + vec2(cos(i * 2.4), sin(i * 2.4)) * sqrt(i / 12.) * blur / as, .002, .998)).rgb; c /= 13.; }
        if (pool > 0.) {
          vec3 round_ = min(texture2D(t, clamp(w + vec2(N.x * .3, .12 + N.y * .34) / as, .002, .998)).rgb, vec3(2.)); float fres = .04 + .96 * pow(max(0., 1. - N.z), 2.2), sun = pow(max(0., dot(N, normalize(vec3(-.42, .62, .66)))), 48.), sky = smoothstep(.15, .85, N.y);
          vec3 q = c * exp(-thick * vec3(.42, .2, .14)); q = mix(q, round_ * .8 + vec3(.2, .24, .28) + sky * vec3(.26, .3, .34), min(.85, fres * 1.25)); c = mix(c, q + sun * 1.5, pool);
          c = mix(c, vec3(.8, .87, .92), pool * smoothstep(.8, 1., thick) * (.1 + .22 * noise(w * as * 60. + wet * 9.)));          // full of air where it is thickest
        }
        c = mix(c, vec3(.76, .82, .88), (1. - exp(-mist * 1.6)) * .55); c = mix(c * shade, vec3(.86, .91, .95), froth * .8);
        c *= mix(mood, vec3(1.), smoothstep(.95, 2.2, max(c.r, max(c.g, c.b))));      // a finale tints the court, never its own lights
        float m = depth(w), l = depth(w - vec2(px.x, 0.)), r = depth(w + vec2(px.x, 0.)), u = depth(w + vec2(0., px.y)), b = depth(w - vec2(0., px.y));
        float e = (abs(l + r - 2. * m) + abs(u + b - 2. * m)) / m;         // second difference, so sloping floors stay clean
        float line = (1. - pool * .85) * (1. - smoothstep(.0005, .004, blur)) * smoothstep(.018, .05, e) * mix(.9, 0., smoothstep(12., 110., m));
        c = mix(c, c * .06, line);
        c += texture2D(glow, w).rgb * bloom;
        c = mix(c, .72 + .28 * (1. - exp(-(c - .72) / .28)), step(.72, c));   // soft shoulder instead of clipping
        float y = dot(c, vec3(.3, .59, .11));
        c = max(mix(vec3(y), c, sat), 0.) * mix(shadow, light, smoothstep(0., .6, y));
        if (film > 0.) {         // replays: a little drained and warm, with grain, like a broadcast tape
          float g = dot(c, vec3(.3, .59, .11));
          c = mix(c, (mix(vec3(g), c, .7) - .5) * 1.12 + .5, film) * mix(vec3(1.), vec3(1.07, 1., .88), film);
          c += (fract(sin(dot(floor(v / px * .5) + seed, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .05 * film;
        }
        c += glint * vec3(.95, .98, 1.);
        vec2 q = v - .5; c *= 1. - dot(q, q) * (vig + film * 1.1);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`, { t: { value: null }, z: { value: null }, glow: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.3 }, far: { value: 500 }, sat: { value: 1.1 }, bloom: { value: 0.2 }, vig: { value: 0.7 }, film: { value: 0 }, seed: { value: 0 }, wet: { value: -1 }, sheet: { value: 1 }, soak: { value: 0 }, wash: { value: null }, mood: { value: new THREE.Vector3(1, 1, 1) }, shadow: { value: new THREE.Color() }, light: { value: new THREE.Color() } });
  }

  // Frees what sits on the graphics card. All of it is made again the next time it is drawn.
  lose() { for (const x of [this.main, this.wash, ...this.mips, this.down, this.up, this.mix, this.quad.geometry]) x.dispose(); }

  size(w, h) {
    this.main.setSize(w, h); this.wash.setSize(4, 4);
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    this.mix.uniforms.px.value.set(1.15 / w, 1.15 / h).multiplyScalar(Math.max(1, h / 900));
  }

  grade({ sat = 1.12, shadow = [1, 1, 1], light = [1, 1, 1], bloom = 0.22, bloomCut = 1.05, vig = 0.7 } = {}) {
    this.bloomCut = bloomCut;
    const u = this.mix.uniforms; u.sat.value = sat; u.bloom.value = bloom; u.vig.value = vig; u.shadow.value.setRGB(...shadow); u.light.value.setRGB(...light);
  }

  mood(r, g, b) { this.mix.uniforms.mood.value.set(r, g, b); }
  // age: seconds since water hit the lens, or below 0 for dry. sheet: 0 leaves out the first rush of water, which bends the whole picture.
  wet(age, sheet = 1) { const u = this.mix.uniforms; u.wet.value = age; u.sheet.value = sheet; }
  film(k, t) { const u = this.mix.uniforms; u.film.value = k < 0.01 ? 0 : k; u.seed.value = Math.floor(t * 24) % 97 * 7.3; }

  draw(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }

  // Half size is plenty for something this soft. Its picture only takes up room while there is water to draw.
  pour(camera) {
    const { width: w, height: h } = this.main, a = this.wash, u = this.water.drops.uniforms; a.setSize(w >> 1, h >> 1); u.res.value.set(a.width, a.height); u.z.value = this.main.depthTexture; u.near.value = camera.near; u.far.value = camera.far;
    this.r.getClearColor(this.was ??= new THREE.Color()); const alpha = this.r.getClearAlpha(); this.r.setClearColor(0, 0); this.r.setRenderTarget(a); this.r.clear(); this.r.render(this.water.scene, camera); this.r.setClearColor(this.was, alpha);
  }

  render(scene, camera) {
    const auto = this.r.autoClear; this.r.setRenderTarget(this.main); this.r.render(scene, camera);
    const d = this.down.uniforms, u = this.up.uniforms, wash = this.water?.on; if (wash) this.pour(camera);
    this.mips.forEach((m, i) => { const s = i ? this.mips[i - 1] : this.main; d.t.value = s.texture; d.d.value.set(1 / s.width, 1 / s.height); d.cut.value = i ? 0 : this.bloomCut; this.draw(this.down, m); });
    this.r.autoClear = false;
    for (let i = LEVELS - 1; i > 0; i--) { const s = this.mips[i]; u.t.value = s.texture; u.d.value.set(1 / s.width, 1 / s.height); this.draw(this.up, this.mips[i - 1]); }
    this.r.autoClear = auto;
    const m = this.mix.uniforms; m.t.value = this.main.texture; m.z.value = this.main.depthTexture; m.glow.value = this.mips[0].texture; m.soak.value = wash ? 1 : 0; m.wash.value = this.wash.texture; m.near.value = camera.near; m.far.value = camera.far;
    this.draw(this.mix, null);
  }
}
