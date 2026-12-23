// Water for the splash finale. Thousands of droplets are thrown in strands and drawn as soft blobs into a picture of how much water is in
// front of each pixel. post.js then treats that picture as one liquid surface: it bends what is behind it, mirrors what is around it and
// glints, so strands join, stretch and break up the way water does. Every droplet's place comes straight from the clock, so a replay matches.
import * as THREE from 'three';
import { HL, HW } from './sim.js';
import { LENS } from './finale.js';
import { reflection } from './mirror.js';

const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
// [who throws it, strands, droplets in each]. 0 is the hoop, 1 to 3 the losers, 4 whatever is headed for the camera, 5 the edge of the flood.
const THROWS = [[0, 130, 34], [1, 22, 22], [2, 22, 22], [3, 22, 22], [4, 46, 34], [5, 150, 12]];
export const REACH = 11, SPREAD = 1.5;      // the flood: how far it runs from the hoop in metres, and how fast it gets there

export class Water {
  constructor(group) {
    this.on = false; this.scene = new THREE.Scene();
    const g = new THREE.InstancedBufferGeometry(), own = [], strand = [], who = []; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    let id = 1; for (const [from, strands, n] of THROWS) for (let i = 0; i < strands; i++, id++) for (let j = 0; j < n; j++) { const q = id * 57 + j * 5; own.push(hash(q), hash(q + 1), hash(q + 2), hash(q + 3)); strand.push(hash(id + 0.1), hash(id + 0.3), hash(id + 0.5), hash(id + 0.7)); who.push(from, j / (n - 1)); }
    g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own), 4)); g.setAttribute('strand', new THREE.InstancedBufferAttribute(new Float32Array(strand), 4)); g.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(who), 2)); g.instanceCount = who.length / 2;
    this.drops = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { from: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, eye: { value: new THREE.Vector3() }, right: { value: new THREE.Vector3() }, over: { value: new THREE.Vector3() }, z: { value: null }, res: { value: new THREE.Vector2(1, 1) }, near: { value: 0.3 }, far: { value: 500 } },
      vertexShader: `attribute vec4 own, strand; attribute vec2 who; uniform vec4 from[4]; uniform vec3 eye, right, over; varying vec2 c; varying float deep, thick, mist;
        const float G = 9.8;
        void main(){
          int k = int(who.x + .5); float s = who.y, u = from[0].w, age, size, a = strand.y * 6.28318; vec3 o = from[0].xyz, V, j = own.xyz - .5; mist = 0.;
          if (k == 0) {          // out of the hoop: a tall core and a wide skirt, hard at first and then dying down
            float late = strand.x * strand.x * 1.15, wide = strand.z * strand.z, push = mix(1., .5, late); a += (s - .5) * (strand.w - .5) * 1.1 + j.x * .2;
            V = (vec3(cos(a), 0., sin(a)) * mix(.35, 3.9, wide) + vec3(0., mix(9.4, 4.4, strand.z), 0.)) * push * mix(.5, 1., s) + j * .7; age = u - late - (1. - s) * .1; o += vec3(cos(a), 0., sin(a)) * .16; size = mix(.21, .055, smoothstep(.05, .95, age));
          } else if (k < 4) {          // up off somebody it has just hit
            o = from[k].xyz + vec3(0., .5, 0.) + j * .4; V = vec3(cos(a), 0., sin(a)) * mix(.8, 4.2, strand.z) * mix(.45, 1., s) + vec3(0., mix(5.2, 1.6, strand.z) * mix(.5, 1., s), 0.) + j * .8; age = from[k].w - strand.x * .22 - (1. - s) * .05; size = mix(.1, .035, smoothstep(0., .6, age)); if (from[k].w <= 0.) age = -1.;
          } else if (k == 4) {          // straight at the camera
            float start = strand.x * .12, T = ${LENS.toFixed(2)} + strand.w * .08 - start; vec3 to = eye + right * (strand.y - .5) * 3.4 + over * (strand.z - .5) * 2.; V = (to - o) / T + vec3(0., G * T * .5, 0.); V *= 1. + (s - .75) * .2; V += j * vec3(1.5, 1.5, .6); age = u - start; size = mix(.15, .06, own.w) * (.6 + .8 * strand.w); if (age > T * 1.15) age = -1.;
          } else {          // kicked up along the front of the flood
            float r = .5 + ${(REACH - 1).toFixed(1)} * sqrt(strand.x), born = -log(1. - r / ${REACH.toFixed(1)}) / ${SPREAD.toFixed(1)}, fade = exp(-born * .9); a += (s - .5) * .35; vec3 d = vec3(cos(a), 0., sin(a)); o = vec3(o.x, .05, o.z) + d * (r + j.x * .3); V = d * (.6 + 2.2 * own.x) * fade + vec3(0., (.5 + 2.9 * own.y * strand.w) * fade, 0.) + j * .5; age = u - born; size = .06 * (.5 + own.w) * (.4 + .6 * fade); if (abs(o.x) > ${(HL + 1).toFixed(1)} || abs(o.z) > ${(HW + 1).toFixed(1)}) age = -1.;
          }
          size *= .35 + 1.1 * own.w * own.w + .3 * strand.w; thick = 1.;
          float land = (V.y + sqrt(max(0., V.y * V.y + 2. * G * (o.y - .04)))) / G; vec3 p, v;
          if (age < land || k == 4) { p = o + V * age - vec3(0., G * .5 * age * age, 0.); v = V - vec3(0., G * age, 0.); }
          else {          // it hits the floor and jumps once more, in smaller bits
            float t = age - land; vec3 W = vec3(V.x * .3, .5 + 2.1 * own.x * own.y, V.z * .3) + j * vec3(1.6, 0., 1.6); p = o + vec3(V.x, 0., V.z) * land; p.y = .04; p += W * t - vec3(0., G * .5 * t * t, 0.); v = W - vec3(0., G * t, 0.); size *= .5; if (p.y < .02) age = -1.;
          }
          if (k != 4) p += sin(vec3(own.y, own.z, own.x) * 40. + age * 5.) * .05 * min(age, 1.);
          if (own.z > .9) { size *= k == 4 ? 2.4 : 5.; mist = k == 4 ? .02 : .022 * smoothstep(.15, .6, age) * (1. - smoothstep(.6, 1.7, age)); thick = 0.; }          // one in ten is a puff of fine spray
          vec4 m = viewMatrix * vec4(p, 1.); vec2 d = (viewMatrix * vec4(v, 0.)).xy; float fast = length(d); d = fast > .01 ? d / fast : vec2(1., 0.);
          c = position.xy; deep = -m.z; float near_ = smoothstep(.5, 1.8, deep); thick *= near_; mist *= near_;
          m.xy += (d * c.x * (1. + min(1.8, fast * .11)) + vec2(-d.y, d.x) * c.y) * size; gl_Position = age > 0. && u > 0. ? projectionMatrix * m : vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: `varying vec2 c; varying float deep, thick, mist; uniform sampler2D z; uniform vec2 res; uniform float near, far;
        void main(){ float r = 1. - dot(c, c); if (r <= 0.) discard; float d = texture2D(z, gl_FragCoord.xy / res).x; d = near * far / (far - d * (far - near)); if (deep > d + .05) discard; gl_FragColor = vec4(r * r * thick, r * r * mist, 0., 0.); }`,
    });
    const m = new THREE.Mesh(g, this.drops); m.frustumCulled = false; this.scene.add(m);

    // What runs across the floor: clear, so mostly what it mirrors, with ripples going through it and froth along its front.
    this.flood = new THREE.Mesh(new THREE.PlaneGeometry(30, 18).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { ...reflection, hoop: { value: new THREE.Vector2() }, t: { value: 0 } },
      vertexShader: 'uniform mat4 mirrorMat; varying vec3 w; varying vec4 q; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; q = mirrorMat * p; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform sampler2D tMirror; uniform vec2 hoop; uniform float t; varying vec3 w; varying vec4 q;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1.)), f.x), f.y); }
        float edge(vec2 p){ float d = distance(p, hoop); vec2 a = (p - hoop) / max(d, .01); return ${REACH.toFixed(1)} * (1. - exp(-t * ${SPREAD.toFixed(1)})) * (.8 + .26 * n(a * 2.6 + 4.) + .1 * n(p * 1.3)) - d; }
        float wave(vec2 p){
          float d = distance(p, hoop), e = edge(p), live = exp(-t * .55), x = .035 * live * sin(d * 5.5 - t * 15. + 2. * n(p * .8)) * smoothstep(0., 2., d) + .13 * exp(-e * e * 5.) * exp(-t * .8);
          return x + (.05 * n(p * 2.2 + vec2(t * .9, -t * .5)) + .026 * n(p * 5.3 - vec2(t * 1.3, t * .8)) + .012 * n(p * 11. + t * 1.7)) * (.35 + live);
        }
        void main(){
          vec2 p = w.xz; float e = edge(p), rim = smoothstep(0., 1., min(${(HL + 0.9).toFixed(1)} - abs(p.x), ${(HW + 0.9).toFixed(1)} - abs(p.y))), k = smoothstep(0., .1, e) * rim; if (k <= 0.) discard;
          float a = wave(p); vec3 N = normalize(vec3(a - wave(p + vec2(.03, 0.)), .03, a - wave(p + vec2(0., .03)))), E = normalize(cameraPosition - w);
          float fres = .03 + .97 * pow(clamp(1. - dot(N, E), 0., 1.), 4.); vec2 m = q.xy / q.w + N.xz * vec2(.16, .3);
          vec3 see = min(texture2D(tMirror, clamp(m, .002, .998)).rgb, vec3(4.)); vec3 H = normalize(E + normalize(vec3(-.35, .8, -.5))); float glint = pow(max(0., dot(N, H)), 220.) * 1.6;
          float thin = n(p * 6. + t * vec2(.6, .4)) * .55 + n(p * 15. - t * .8) * .45, froth = smoothstep(.36, .75, thin + .5 * exp(-e * 2.4) - .28) * exp(-e * .75) * exp(-t * .35) + smoothstep(.62, .8, thin) * .5 * exp(-distance(p, hoop) * .5) * (1. - smoothstep(1., 3., t));
          vec3 c = see * min(1., fres * 1.5 + .12) + glint; float cover = min(1., fres + .26);          // it darkens the floor a little, as wet ground does
          c = mix(c, vec3(.78, .84, .88), min(.85, froth)); cover = mix(cover, 1., min(.85, froth)); gl_FragColor = vec4(c * k, cover * k);
        }` }));
    this.flood.position.y = 0.036; this.flood.renderOrder = 1; this.flood.visible = false; group.add(this.flood);
  }

  // u: seconds since the bucket. losers: where each one was hit, and how long ago.
  update(u, hx, rim, losers, camera) {
    const v = this.drops.uniforms; this.on = u < 3.2; this.flood.visible = true; this.flood.material.uniforms.hoop.value.set(hx, 0); this.flood.material.uniforms.t.value = u;
    v.from.value[0].set(hx, rim, 0, u); losers.forEach((l, i) => v.from.value[i + 1].set(l.x, 0, l.z, l.age));
    v.eye.value.copy(camera.position); v.right.value.setFromMatrixColumn(camera.matrixWorld, 0); v.over.value.setFromMatrixColumn(camera.matrixWorld, 1);
  }
  off() { this.on = this.flood.visible = false; }
}
