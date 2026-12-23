// The game-winning shot, drawn: a contrail behind the ball, then a volcano, a lightning storm, a deep freeze, fireworks or a soaking when it drops.
// Everything is worked out from the game state (g.finale, g.phaseT and each loser's p.hit), so a replay shows the same thing as the live game.
import * as THREE from 'three';
import { HL, HW, RIM_Y, TARGET, clamp, hoopX } from './sim.js';
import { forTheWin, LENS, THAW } from './finale.js';
import { Water } from './water.js';

const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const LAVA = ['#fff3a0', '#ffb52e', '#ff5a1f', '#ff3310'], ICE = ['#ffffff', '#d9f6ff', '#8fdcff'], VOLT = ['#ffffff', '#bfe4ff', '#6fb6ff'], GOLD = ['#fff3c4', '#ffd23d', '#ffa51f'];
// Every rocket in the show: when it goes up, how long it flies, and where it bursts (x is from the middle of the picture). The first
// few leave through the rim, the rest go up behind the crowd's side of the court. A fixed list, so a replay fires the same ones.
const ROCKETS = Array.from({ length: 17 }, (_, i) => ({ at: i < 3 ? i * 0.07 : 0.12 + i * 0.19, fly: 0.42 + hash(i + 9) * 0.16, x: i < 3 ? (i - 1) * 4.6 : ((i * 0.382 + 0.1) % 1 - 0.5) * 17, y: 5 + hash(i + 40) * 2.6, z: i < 3 ? -1 : -3 - hash(i + 70) * 3.5, hoop: i < 3, shape: i % 3 }));
const SHELLS = ['#ffd23d', '#ff4fa0', '#4fd8ff', '#7dff6a', '#c58bff', '#ff6a3d'];
const TRAIL = 1.5;      // seconds the contrail hangs in the air
const LOOK = { volcano: [0.62, 0.44, 0.42], lightning: [0.26, 0.31, 0.46], freeze: [0.7, 0.86, 1.04], fireworks: [0.27, 0.27, 0.4], splash: [0.8, 0.86, 0.92] };      // what the rest of the picture is tinted while it plays
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), O = new THREE.Object3D();

// A strip that always turns its face to the camera: a hot core with a coloured edge. Colours over 1 glow.
class Ribbon {
  constructor(scene, max) {
    const g = new THREE.BufferGeometry(), index = [];
    this.pos = new Float32Array(max * 6); this.a = new Float32Array(max * 4); this.max = max;
    for (let i = 0; i + 1 < max; i++) { const o = i * 2; index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.a, 2)); g.setIndex(index);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { hot: { value: new THREE.Color() }, edge: { value: new THREE.Color() } },
      vertexShader: 'attribute vec2 a; varying vec2 v; void main(){ v = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 hot, edge; varying vec2 v; void main(){ float k = 1. - abs(v.x); gl_FragColor = vec4(mix(edge, hot, smoothstep(.35, .8, k)), v.y * smoothstep(0., .55, k)); }' });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 4; scene.add(this.mesh);
  }
  hide() { this.mesh.visible = false; }
  // pts: points in order. wide(i) and alpha(i): half the width in metres, and how solid it is there.
  draw(pts, wide, alpha, eye) {
    const n = Math.min(pts.length, this.max); this.mesh.visible = n > 1; if (n < 2) return;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[Math.min(n - 1, i + 1)], r = pts[Math.max(0, i - 1)], w = wide(i), k = alpha(i), o = i * 6, u = i * 4;
      A.set(q.x - r.x, q.y - r.y, q.z - r.z); B.set(eye.x - p.x, eye.y - p.y, eye.z - p.z); C.crossVectors(A, B).normalize().multiplyScalar(w);
      this.pos[o] = p.x + C.x; this.pos[o + 1] = p.y + C.y; this.pos[o + 2] = p.z + C.z; this.pos[o + 3] = p.x - C.x; this.pos[o + 4] = p.y - C.y; this.pos[o + 5] = p.z - C.z;
      this.a[u] = 1; this.a[u + 2] = -1; this.a[u + 1] = this.a[u + 3] = k;
    }
    const g = this.mesh.geometry; g.setDrawRange(0, (n - 1) * 6); g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true;
  }
}

// The floor round the hoop: molten rock or frost creeping out from under it, and the ring of the blast running ahead.
const floorMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { hoop: { value: new THREE.Vector2() }, pool: { value: 0 }, ring: { value: 0 }, wave: { value: new THREE.Color() }, lava: { value: 0 }, t: { value: 0 } },
  vertexShader: 'varying vec2 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }',
  defines: { HALF_L: (HL + 0.9).toFixed(1), HALF_W: (HW + 0.9).toFixed(1) },
  fragmentShader: `varying vec2 w; uniform vec2 hoop; uniform float pool, ring, lava, t; uniform vec3 wave;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1.)), f.x), f.y); }
    void main(){
      if (abs(w.x) > HALF_L || abs(w.y) > HALF_W) discard;
      float rim = smoothstep(0., 1.6, min(HALF_L - abs(w.x), HALF_W - abs(w.y)));      // dies away at the edge of the court
      float d = distance(w, hoop), rough = n(w * 1.4) * .7 + n(w * 4.) * .3, edge = pool * (.7 + .5 * rough), k = smoothstep(edge, edge - .3, d) * step(.05, pool);
      // Lava: dark plates drifting on something much brighter. Frost: pale, with feathery veins.
      float plate = smoothstep(.42, .6, n(w * 1.7 + vec2(t * .25, -t * .18)) * .65 + n(w * 4.5 - t * .2) * .35) * smoothstep(-.1, .5, edge - d);
      float vein = 1. - smoothstep(0., .09, abs(n(w * 2.6 + n(w * 6.)) - .5));
      vec3 c = mix(vec3(.62, .84, .98) + vein * .5, mix(vec3(3.2, .42, .03), vec3(.14, .035, .03), plate), lava);
      float a = k * mix(.42 + .4 * vein, .96, lava), r = (d - ring) / (.25 + ring * .05), q = exp(-r * r) * max(0., 1. - ring / 17.) * step(.01, ring);
      gl_FragColor = vec4(mix(c, wave, q / max(.001, max(a, q))), max(a, q) * rim);
    }`,
});

// A block of ice with somebody in it. It writes depth, so the ink pass draws its outline like everything else.
function iceBlock() {
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 3, 2).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = Math.round(x * 4) * 7 + Math.round(y * 6) * 31 + Math.round(z * 4) * 101, k = 1 - Math.max(0, y) * 0.22;
    p.setXYZ(i, x * k + (hash(s) - 0.5) * 0.13, y + 0.5 + (y > -0.49 ? (hash(s + 1) - 0.5) * 0.09 : 0), z * k + (hash(s + 2) - 0.5) * 0.13);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, iceMat());
  m.visible = false; m.renderOrder = 3; return m;
}
// crack: how far the white lines have run through it, 0 to 1. solid: how much less see-through it is.
function iceMat(solid = 0) {
  return new THREE.ShaderMaterial({ transparent: true, uniforms: { crack: { value: 0 }, solid: { value: solid } },
    vertexShader: `varying vec3 n, e, l; void main(){
      vec4 q = vec4(position, 1.); vec3 m = normal;
      #ifdef USE_INSTANCING
        q = instanceMatrix * q; m = mat3(instanceMatrix) * m;
      #endif
      vec4 p = modelViewMatrix * q; n = normalize(normalMatrix * m); e = normalize(-p.xyz); l = position; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float crack, solid; varying vec3 n, e, l;
    float line(vec3 d, float at){ float w = dot(l, d) + .05 * sin(dot(l, d.zxy) * 23. + at * 40.) + .03 * sin(dot(l, d.yzx) * 51.) - at; return smoothstep(.016, .005, abs(w)); }
    void main(){
      float f = pow(1. - abs(dot(normalize(n), normalize(e))), 1.6), up = normalize(n).y, s = l.x * .7 + l.y * 1.1 + l.z * .4, glint = smoothstep(.04, .02, abs(fract(s * 1.3) - .5)) + .6 * smoothstep(.015, .005, abs(fract(s * 1.3) - .58));
      gl_FragColor = vec4(mix(vec3(.32, .68, .92), vec3(.88, .98, 1.08), clamp(f + max(0., up) * .6, 0., 1.)) + glint * .3, .2 + .45 * f + .3 * max(0., up) + glint * .22 + solid);
      if (crack > 0.) { float k = max(max(line(vec3(.8, .6, .2), .3), line(vec3(-.7, .7, .3), .42)), max(line(vec3(.3, .4, -.9), .16), line(vec3(.2, .95, .5), .74))) * smoothstep(0., .25, crack * 1.25 - distance(l, vec3(.1, .55, .3))); gl_FragColor = mix(gl_FragColor, vec4(1.25, 1.35, 1.45, .95), k); } }` });
}
// What is left of the blocks: CHUNKS pieces for each of the three, all drawn at once.
const CHUNKS = 46;
function iceChunks() {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const s = Math.round(p.getX(i) * 9) * 7 + Math.round(p.getY(i) * 9) * 31 + Math.round(p.getZ(i) * 9) * 101, k = 0.6 + hash(s) * 0.75; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k * 0.62); }
  g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, iceMat(0.3), CHUNKS * 3); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; return m;
}

export class Spectacle {
  constructor(stage) {
    this.s = stage; const scene = this.group = new THREE.Group(); stage.scene.add(scene);
    this.vapor = new Ribbon(scene, 140); this.core = new Ribbon(scene, 140); this.path = [];
    this.bolts = Array.from({ length: 12 }, () => { const r = new Ribbon(scene, 16); r.mat.uniforms.hot.value.setRGB(7, 8, 11); r.mat.uniforms.edge.value.setRGB(0.7, 1.6, 6); return r; });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 18).rotateX(-Math.PI / 2), floorMat()); this.floor.position.y = 0.036; this.floor.renderOrder = 1; this.floor.visible = false; scene.add(this.floor);
    this.ice = Array.from({ length: 3 }, () => { const m = iceBlock(); scene.add(m); return m; }); this.chunks = iceChunks(); scene.add(this.chunks);
    this.water = new Water(scene); stage.post.water = this.water;
    this.bombs = []; this.seen = new Set(); this.broke = new Set(); this.dyed = new Set(); this.live = false;
  }

  // Get the shaders ready during the tip, or the first winning shot would stutter while they compile.
  warm() {
    if (this.warmed) return; this.warmed = true;
    const { renderer: r, post, camera, scene } = this.s; r.setRenderTarget(post.main); r.compile(this.group, camera, scene); r.setRenderTarget(post.wash); r.compile(this.water.scene, camera); r.setRenderTarget(null);
  }

  // Jumping to another moment, or another game: wipe everything it has touched.
  clear() {
    this.path.length = this.bombs.length = 0; this.vapor.hide(); this.core.hide(); this.off();
    this.s.parts = this.s.parts.filter((p) => !p.fx);
  }
  off() {
    if (!this.live) return;
    this.live = false; this.seen.clear(); this.broke.clear(); this.chunks.visible = false; this.floor.visible = false;
    for (const o of [...this.bolts.map((b) => b.mesh), ...this.ice]) o.visible = false; this.water.off();
    for (const m of this.dyed) { m.color.set('#ffffff'); m.emissive.set('#000000'); } this.dyed.clear();
    this.s.post.mood(1, 1, 1); this.s.post.wet(-1); this.s.setLamps(this.s.game?.lineup || this.s.game?.podium);
  }

  // rate: how many a second, whatever the frame rate.
  spray(rate, dt, x, y, z, o) { const n = Math.floor(rate * dt + Math.random()); if (n > 0) this.s.puff(x, y, z, n, { ...o, fx: true }); }
  dye(p, [r, g, b], glow) { for (const m of this.s.ballers[p.id].parts.mats) { m.color.setRGB(r, g, b); m.emissive.setRGB(...glow); this.dyed.add(m); } }
  lamp(x, y, z, colour, power, reach = 24) { const l = this.s.lamps[5]; l.position.set(x, y, z); l.color.set(colour); l.intensity = Math.max(0, power); l.distance = reach; }

  update(g, dt) {
    this.still = !dt; this.contrail(g, dt);
    if (g.phase !== 'over') return this.off();
    const u = g.phaseT;
    if (!this.live) {      // coming back from the replay it is well under way, so nothing goes off a second time
      this.live = true; this.fresh = u < 0.25; this.was = this.fresh ? -1 : u;
      for (const p of g.players) { if (p.hit > 0.25) this.seen.add(p.id); if (p.hit > THAW + 0.25) this.broke.add(p.id); }
      if (g.finale === 'freeze') g.players.filter((p) => p.team !== g.winner).forEach((p, i) => { if (p.hit >= THAW) this.encase(p, this.ice[i]); });      // the pieces need to know where the block stood
    }
    const hx = hoopX(g.winner), losers = g.players.filter((p) => p.team !== g.winner), ease = Math.min(1, u / 0.35), look = LOOK[g.finale], deep = g.replay ? 0.5 : 1;      // a replay is graded darker already
    const f = this.floor.material.uniforms; this.floor.visible = true; f.hoop.value.set(hx, 0); f.t.value = u; f.lava.value = +(g.finale === 'volcano'); f.pool.value = 0; f.ring.value = u * 15;
    this.boost = 0;
    this[g.finale](g, u, dt, hx, losers, f);
    this.s.post.mood(...look.map((v) => 1 + (v - 1) * ease * deep + this.boost));
    this.fresh = false; this.was = u;
  }

  // Who the ball is flying for, if this is the one that could win it.
  hero(g) {
    if (!g.replay) return forTheWin(g, TARGET);
    const b = g.ball, p = g.players[g.forWin]; if (!p || g.phase !== 'play') return null;
    return b.mode === 'shot' ? (b.shooter === p ? p : null) : p.state === 'dunk' && (b.holder === p || b.mode === 'lob') ? p : null;
  }

  contrail(g, dt) {
    const s = this.s, at = s.ball.position, p = this.hero(g), path = this.path;
    for (const q of path) q.age += dt;
    while (path.length && path[path.length - 1].age > TRAIL) path.pop();
    if (p && dt > 0) {
      const c = g.crews[p.team].main; this.vapor.mat.uniforms.edge.value.set(c).multiplyScalar(1.3); this.vapor.mat.uniforms.hot.value.setRGB(1.1, 1.08, 1.05); this.core.mat.uniforms.edge.value.set(c).multiplyScalar(2.2); this.core.mat.uniforms.hot.value.setRGB(3.4, 3.2, 2.8);
      if (!path.length || at.distanceToSquared(path[0]) > 0.004) path.unshift({ x: at.x, y: at.y, z: at.z, age: 0 });
      if (path.length > 138) path.pop();
      this.spray(110, dt, at.x, at.y, at.z, { colors: [c, '#ffffff', '#ffffff'], speed: 0.5, up: 0.3, size: 0.13, life: 0.7, grav: 1.6, glow: 1.8, spread: 0.2 });
    }
    // The line starts at the ball while it flies, and is left hanging once it's gone.
    const pts = p ? [at, ...path] : path, age = (i) => (pts[i].age ?? 0) / TRAIL, eye = s.camera.position;
    this.vapor.draw(pts, (i) => 0.24 + age(i) * 0.42, (i) => 0.8 * (1 - age(i)) ** 1.2, eye);
    this.core.draw(pts, (i) => 0.19 * Math.max(0, 1 - age(i) * 1.7), (i) => Math.max(0, 1 - age(i) * 1.7), eye);
  }

  // The rim blows its top: a fountain of lava, smoke, burning rocks that arc out over the court, and a molten pool below.
  volcano(g, u, dt, hx, losers, f) {
    const s = this.s, power = u < 1.3 ? 1 : Math.max(0.3, 1 - (u - 1.3) * 0.7);
    f.pool.value = 3.4 * (1 - Math.exp(-u * 1.1)); f.wave.value.setRGB(3.2, 1.1, 0.25);
    if (this.fresh) {
      this.jolt(0.95);
      for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + Math.random() * 0.4, v = 2.5 + Math.random() * 4.5; this.bombs.push({ x: hx, y: RIM_Y, z: 0, vx: Math.cos(a) * v - Math.sign(hx) * 2, vy: 6.5 + Math.random() * 4.5, vz: Math.sin(a) * v * 0.8, wait: Math.random() * 0.6 }); }
      s.puff(hx, RIM_Y, 0, 90, { colors: LAVA, speed: 8, up: 5, size: 0.34, life: 1, grav: 9, glow: 3, fx: true });
    } else if (u < 1.3) this.jolt(0.3);
    this.spray(230 * power, dt, hx, RIM_Y + 0.1, 0, { colors: LAVA, speed: 1.9, up: 7 * (0.6 + power * 0.4), size: 0.3, life: 1.7, grav: 9.8, glow: 3, spread: 0.3 });
    this.spray(34 * power, dt, hx, RIM_Y + 1.6, 0, { colors: ['#2c2427', '#463a3c', '#5f4a45'], speed: 0.9, up: 3.4, size: 0.6, life: 2.2, grav: -0.6, grow: 0.8, alpha: 0.38, spread: 1.4 });
    this.spray(50, dt, hx - Math.sign(hx) * 3, 0.4, 0, { colors: LAVA, speed: 0.4, up: 1.5, size: 0.09, life: 2, grav: -0.8, glow: 3, spread: 9 });
    this.bombs = this.bombs.filter((b) => {
      if ((b.wait -= dt) > 0) return true;
      b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      this.spray(70, dt, b.x, b.y, b.z, { colors: LAVA, speed: 0.3, up: 0.2, size: 0.34, life: 0.5, grav: -0.5, glow: 3, spread: 0.12 }); this.spray(22, dt, b.x, b.y, b.z, { colors: ['#3a3033', '#5a4a48'], speed: 0.2, up: 0.5, size: 0.3, life: 1.1, grav: -0.5, grow: 0.5, alpha: 0.5 });
      if (b.y > 0.1) return true;
      this.jolt(0.32); s.puff(b.x, 0.1, b.z, 16, { colors: LAVA, speed: 3.2, up: 3, size: 0.2, life: 0.7, grav: 9, glow: 3, fx: true }); return false;
    });
    for (const p of losers) if (p.hit > 0) { if (this.first(p)) s.puff(p.x, 0.8, p.z, 18, { colors: ['#e9dfcf', '#8a7a70', '#ffb52e'], speed: 3, up: 1.5, size: 0.24, life: 0.6, grav: 2, fx: true }); this.dye(p, [0.62, 0.52, 0.5], [0.05, 0.015, 0]); }
    this.lamp(hx - Math.sign(hx) * 2.6, 4, 2.6, '#ff6a1c', (150 + (calm?.matches ? 0 : Math.sin(u * 31) * 12 + Math.sin(u * 47) * 10)) * power);
  }

  // The sky goes dark. One bolt hits the rim, then one finds each loser and leaves them smoking.
  lightning(g, u, dt, hx, losers, f) {
    const s = this.s, glow = (h) => (h <= 0 ? 0 : h < 0.12 ? 1 : Math.max(0, 1 - (h - 0.12) / 0.32));
    f.wave.value.setRGB(0.8, 1.7, 4); f.ring.value = u * 11;
    if (this.fresh) { this.jolt(0.55); s.puff(hx, RIM_Y, 0, 60, { colors: VOLT, speed: 7, up: 3, size: 0.18, life: 0.6, grav: 8, glow: 4, fx: true }); }
    let bright = 0, at = null;
    this.strike(0, hx, RIM_Y, 0, u, glow(u), 5);
    losers.forEach((p, i) => {
      const k = glow(p.hit); this.strike(i + 1, p.x, 0.05, p.z, p.hit, k, p.id * 13);
      if (k > bright) { bright = k; at = p; }
      if (p.hit <= 0) return;
      if (this.first(p)) { this.jolt(0.62); s.puff(p.x, 0.7, p.z, 46, { colors: VOLT, speed: 6, up: 4.5, size: 0.17, life: 0.7, grav: 9, glow: 4, fx: true }); }
      const soot = 1 - 0.9 * Math.min(1, p.hit / 0.3); this.dye(p, [soot, soot, soot * 1.02], [k * 0.8, k * 1.2, k * 2.2]);
      if (p.hit > 0.3) this.spray(9, dt, p.x, 0.5, p.z, { colors: ['#4a4650', '#6a6570', '#2e2b33'], speed: 0.25, up: 1.1, size: 0.3, life: 1.5, grav: -0.5, grow: 0.5, alpha: 0.6, spread: 0.7 });
    });
    this.boost = calm?.matches ? 0 : bright * 0.3;
    if (calm?.matches) this.lamp(hx, 5, 3, '#9fd0ff', 40);
    else if (at) this.lamp(at.x, 2.6, at.z + 0.8, '#9fd0ff', bright * 170); else this.lamp(hx, 4, 1, '#9fd0ff', glow(u) * 120);
  }
  // Bolt number i: down to x, y, z, h seconds in, k bright. It jumps to a new path every few frames, with two forks off it.
  strike(i, x, y, z, h, k, seed) {
    const [main, ...forks] = this.bolts.slice(i * 3, i * 3 + 3), eye = this.s.camera.position; if (k <= 0) { main.hide(); forks.forEach((r) => r.hide()); return; }
    const n = 14, top = 15, j = seed + (calm?.matches ? 0 : Math.floor(h / 0.055) * 37), sx = (hash(seed) - 0.5) * 6, pts = [];
    for (let m = 0; m < n; m++) { const v = m / (n - 1), w = Math.sin(v * Math.PI) * 1.1; pts.push({ x: x + sx * (1 - v) + (hash(j + m * 3) - 0.5) * w * 1.6, y: top + (y - top) * v, z: z - 2 * (1 - v) + (hash(j + m * 3 + 1) - 0.5) * w }); }
    main.draw(pts, () => 0.2, () => k, eye);
    forks.forEach((r, q) => { const from = 4 + q * 4, a = pts[from], way = hash(j + q * 9) < 0.5 ? -1 : 1, arm = Array.from({ length: 6 }, (_, m) => ({ x: a.x + way * m * 0.42 + (hash(j + q * 50 + m) - 0.5) * 0.5 * Math.min(1, m), y: a.y - m * 0.5, z: a.z + (hash(j + q * 70 + m) - 0.5) * 0.4 * Math.min(1, m) })); r.draw(arm, (m) => 0.11 * (1 - m / 6), () => k, eye); });
  }

  // Cold pours out of the hoop, frost runs across the floor, and the losers are caught in blocks of ice, which crack and then shatter.
  freeze(g, u, dt, hx, losers, f) {
    const s = this.s; f.pool.value = Math.min(15, u * 14); f.wave.value.setRGB(1.5, 2, 2.4);
    if (this.fresh) { this.jolt(0.6); s.puff(hx, RIM_Y, 0, 130, { colors: ICE, speed: 8, up: 4, size: 0.24, life: 1.1, grav: 6, glow: 1.6, fx: true }); }
    this.spray(u < 1 ? 60 : 16, dt, hx, RIM_Y, 0, { colors: ['#e8f8ff', '#c4ebff'], speed: 1.6, up: 0.4, size: 0.5, life: 1.3, grav: 3.2, grow: 0.8, alpha: 0.32, spread: 0.3 });
    this.spray(120, dt, hx - Math.sign(hx) * 5, 5.5, 1, { colors: ['#ffffff', '#e4f7ff'], speed: 0.6, up: 0, size: 0.09, life: 3, grav: 0.7, spread: 13, flat: true });
    this.chunks.visible = false;
    losers.forEach((p, i) => {
      const m = this.ice[i]; m.visible = p.hit > 0 && p.hit < THAW; if (p.hit >= THAW) return this.shatter(p, i, m); this.scatter(i, 0, m); if (!m.visible) return;
      const k = clamp(p.hit / 0.16, 0, 1); this.encase(p, m); m.scale.multiplyScalar(k < 1 ? k * (2.4 - 1.4 * k) : 1);
      const give = clamp((p.hit - THAW + 0.55) / 0.5, 0, 1); m.material.uniforms.crack.value = give; if (give) { m.position.x += Math.sin(p.hit * 71) * 0.022 * give; m.rotateZ(Math.sin(p.hit * 57) * 0.014 * give); }      // it creaks first
      if (this.first(p)) { this.jolt(0.35); s.puff(p.x, 1, p.z, 34, { colors: ICE, speed: 4, up: 3, size: 0.18, life: 0.7, grav: 8, glow: 1.6, fx: true }); }
      this.dye(p, [0.42, 0.68, 0.95], [0, 0.02, 0.06]);
    });
    this.lamp(hx - Math.sign(hx) * 3, 4, 3, '#a8e4ff', 60 * Math.min(1, u * 4));
  }

  // Cut the block to fit whatever shape they were caught in, flat on their back included.
  encase(p, m) {
    const b = this.s.ballers[p.id], r = b.root; A.set(-0.3, 0.6, -0.3); B.set(0.3, 0.6, 0.3); r.updateMatrixWorld(true);
    for (const n of ['head', 'body', 'lAn', 'rAn', 'lWr', 'rWr']) { r.worldToLocal(b.b[n].getWorldPosition(C)); A.min(C); B.max(C); }
    const z = r.scale.y; C.addVectors(A, B).multiplyScalar(z / 2).setY(0).applyQuaternion(r.quaternion).add(r.position); m.position.copy(C); m.quaternion.copy(r.quaternion);
    m.scale.set((B.x - A.x) * z + 0.42, B.y * z + 0.42, (B.z - A.z) * z + 0.42);
  }
  // The block goes to pieces and they get their colour back.
  shatter(p, i, m) {
    const s = this.s, t = p.hit - THAW, k = Math.min(1, t / 0.5); this.scatter(i, t, m); this.dye(p, [0.42 + 0.58 * k, 0.68 + 0.32 * k, 0.95 + 0.05 * k], [0, 0.02 * (1 - k), 0.06 * (1 - k)]);
    if (this.broke.has(p.id)) return; this.broke.add(p.id); this.jolt(0.5); this.sound?.('shatter');
    s.puff(p.x, 1.1, p.z, 60, { colors: ICE, speed: 5.5, up: 3.5, size: 0.13, life: 0.8, grav: 9, glow: 1.6, fx: true }); s.puff(p.x, 0.9, p.z, 14, { colors: ['#e8f8ff', '#c4ebff'], speed: 1.8, up: 0.6, size: 0.6, life: 0.9, grav: 0.6, grow: 1, alpha: 0.35, fx: true });
  }
  // Where block i's pieces are t seconds after it broke: thrown out from where they were in it, then one small bounce and still.
  scatter(i, t, m) {
    const mesh = this.chunks, G = 13; if (t > 0) mesh.visible = true;
    for (let j = 0; j < CHUNKS; j++) {
      const n = i * CHUNKS + j, h = (q) => hash(n * 3.7 + q * 19.1 + 1), size = t > 0 ? 0.07 + h(0) ** 2 * 0.21 : 0, floor = size * 0.42;
      C.set(h(1) - 0.5, h(2) * 0.96 + 0.02, h(3) - 0.5).multiply(m.scale); A.copy(C).setY(0).multiplyScalar(2.6).applyQuaternion(m.quaternion); C.applyQuaternion(m.quaternion).add(m.position); C.y = Math.max(floor, C.y);
      const vx = A.x + (h(4) - 0.5) * 2.4, vz = A.z + (h(5) - 0.5) * 2.4, vy = 0.6 + h(6) * 3.4, land = (vy + Math.sqrt(vy * vy + 2 * G * (C.y - floor))) / G, hop = 0.9 + h(7) * 0.9, rest = land + 2 * hop / G, u = Math.max(0, t - land);
      const go = Math.min(t, land) + Math.min(u, rest - land) * 0.45, y = t < land ? C.y + vy * t - G / 2 * t * t : floor + Math.max(0, hop * u - G / 2 * u * u), spin = Math.min(t, rest);
      O.position.set(C.x + vx * go, y, C.z + vz * go); O.rotation.set(h(8) * 6 + spin * (h(9) - 0.5) * 16, h(10) * 6 + spin * 3, h(11) * 6 + spin * (h(12) - 0.5) * 16); O.scale.setScalar(size); O.updateMatrix(); mesh.setMatrixAt(n, O.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // Rockets out of the hoop and up behind the court, bursting in the winners' colour and a few others, while firecrackers go off under the losers.
  fireworks(g, u, dt, hx, losers, f) {
    const s = this.s, crew = g.crews[g.winner].main, mid = hx * 0.72, now = (t) => this.was < t && u >= t;
    f.wave.value.setRGB(2.6, 1.9, 0.6);
    if (this.fresh) { this.jolt(0.55); s.puff(hx, RIM_Y, 0, 80, { colors: GOLD, speed: 6, up: 5, size: 0.17, life: 1, grav: 8, glow: 3, fx: true }); }
    this.spray(u < 1.6 ? 130 : 50, dt, hx, RIM_Y + 0.1, 0, { colors: GOLD, speed: 1.2, up: 5.5, size: 0.11, life: 1.1, grav: 8, glow: 3, spread: 0.25 });      // the rim fizzes like a roman candle
    ROCKETS.forEach((r, i) => {
      const bang = r.at + r.fly, x = mid + r.x, k = (u - r.at) / r.fly;
      if (now(r.at)) this.sound?.('rocket');
      if (k > 0 && k < 1) {
        const e = 1 - (1 - k) ** 2, x0 = r.hoop ? hx : x + (hash(i) - 0.5) * 2, y0 = r.hoop ? RIM_Y : 1.5, z0 = r.hoop ? 0 : r.z;
        this.spray(120, dt, x0 + (x - x0) * e, y0 + (r.y - y0) * e, z0 + (r.z - z0) * e, { colors: GOLD, speed: 0.3, up: -0.6, size: 0.15, life: 0.4, grav: 2, glow: 3 });
      }
      if (now(bang)) {
        this.sound?.('burst');
        const colour = i % 3 ? SHELLS[(i * 5) % SHELLS.length] : crew, o = { round: true, fx: true, glow: 2.8, drag: 2.2 };
        s.puff(x, r.y, r.z, 46, { ...o, colors: [colour], speed: 8.2, size: 0.22, life: 1.35, grav: 1.6, tail: 4 });
        if (r.shape === 0) s.puff(x, r.y, r.z, 20, { ...o, colors: ['#ffffff', '#fff3c4'], speed: 4, size: 0.17, life: 1, grav: 1.6, tail: 2 });      // a bright heart
        if (r.shape === 1) s.puff(x, r.y, r.z, 24, { ...o, colors: GOLD, speed: 5.4, size: 0.15, life: 1.8, grav: 2.6, drag: 1.6, tail: 3 });      // a gold willow, hanging and falling
      }
      if (r.shape === 2 && now(bang + 0.55)) s.puff(x, r.y - 0.5, r.z, 46, { colors: ['#ffffff'], round: true, fx: true, glow: 3, speed: 1.2, size: 0.1, life: 0.35, grav: 1, spread: 4.6 });      // crackles as it goes out
    });
    for (const p of losers) {
      if (p.hit <= 0) continue;
      if (this.first(p)) { this.jolt(0.35); s.puff(p.x, 0.2, p.z, 40, { colors: [...GOLD, '#ff5a1f'], speed: 5, up: 4, size: 0.16, life: 0.6, grav: 9, glow: 3, fx: true }); }
      if (p.hit < 0.9) this.spray(150, dt, p.x, 0.15, p.z, { colors: [...GOLD, '#ffffff'], speed: 3, up: 2.6, size: 0.11, life: 0.35, grav: 9, glow: 3, spread: 1.4 });
      this.spray(8, dt, p.x, 0.4, p.z, { colors: ['#6a6570', '#8a8590'], speed: 0.25, up: 1, size: 0.3, life: 1.3, grav: -0.4, grow: 0.5, alpha: 0.4, spread: 0.9 });
      this.dye(p, [0.62, 0.58, 0.55], [0.03, 0.02, 0]);
    }
    this.lamp(hx - Math.sign(hx) * 3, 5, 2.5, '#ffd08a', 70 * Math.min(1, u * 4));      // steady: the sky does the flashing, a small patch at a time
  }

  // The hoop goes off like a burst main: a flood takes the losers' legs away, and the camera cops a faceful. water.js draws it.
  splash(g, u, dt, hx, losers) {
    this.floor.visible = false; this.s.camera.updateMatrixWorld();
    this.spot ??= []; losers.forEach((p, i) => { const q = this.spot[i] ??= { x: 0, z: 0, age: 0 }; if (p.hit <= 0.05) { q.x = p.x; q.z = p.z; } q.age = p.hit; });
    this.water.update(u, hx, RIM_Y, this.spot, this.s.camera);
    if (this.fresh) this.jolt(0.8);
    const wet = u - LENS; this.s.post.wet(wet > 0 && wet < 3 ? wet : -1, calm?.matches ? 0 : 1); if (this.was < LENS && u >= LENS) { this.jolt(0.45); this.sound?.('lens'); }
    for (const p of losers) if (p.hit > 0) { if (this.first(p)) this.jolt(0.35); const k = Math.min(1, p.hit / 0.2); this.dye(p, [1 - 0.32 * k, 1 - 0.28 * k, 1 - 0.22 * k], [0, 0, 0]); }      // soaked cloth goes darker
    this.lamp(hx - Math.sign(hx) * 3, 5, 3, '#eef5ff', 45 * Math.min(1, u * 4));
  }

  first(p) { return !this.seen.has(p.id) && !!this.seen.add(p.id); }
  jolt(k) { if (!calm?.matches && !this.still) this.s.shake = Math.max(this.s.shake, k); }
}
