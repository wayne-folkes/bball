// Everything Three.js: renderer, camera, court swapping, players, ball and particles.
import { Contacts } from './ground.js';
import * as THREE from 'three';
import { COURTS } from './courts.js';
import { Baller, apart } from './players.js';
import { rimLight, keepParts, makeParts } from './body.js';
import { MOODS } from './face.js';
import { SLAMS } from './dunks.js';
import { Post } from './post.js';
import { Mirror } from './mirror.js';
import { toon, inked, canvasTex } from './toon.js';
import { cheer } from './crowd.js';
import { Spectacle } from './spectacle.js';
import { ArcGlow } from './arc.js';
import { drawnAt } from './between.js';
import { HOOP_X, hoopX, INTRO, TIP_TIME, RIM_Y, SIZE, clamp } from './sim.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3();
const MARK = ['#ffe23d', '#3df0ff'];
const MAX_P = 2200;
// Where the camera sits during play: metres up and back from the middle of the floor, and how much of the ball's run up and
// down the court it follows. High and far enough to keep all six players in the picture most of the time.
const VIEW = { up: 8.6, back: 17, follow: 0.57 };
const MAX_PIXELS = 3.6e6;       // about a full laptop screen. A 5K or 6K window would otherwise draw four times that, four samples each

// Drawn pixels per screen pixel for a window this size. quality is what tune() has had to give up, 1 for nothing.
export const sharpness = (w, h, dpr, quality = 1) => Math.max(0.6, Math.min(dpr, 1.75, Math.sqrt(MAX_PIXELS / (w * h))) * quality);

// Let a frame go by. rAF stalls in a background tab, so a timer backs it up.
export const breathe = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 80); });

// The first yield hands ownership to the queue. Later yields are checkpoints or pictures ready to upload.
function* buildCourt(job) {
  const steps = COURTS[job.i].build();
  job.kit = steps.next().value;
  job.c = yield* steps;
  yield* job.kit.merge();
}

function startCourt(i) {
  const job = { i };
  job.steps = buildCourt(job);
  return job;
}

// Free a build nobody wants. Gives back its materials, so the caller can hold on to shaders the next court may share.
function discard(job) {
  job.steps.return();
  if (!job.kit) return [];
  for (const o of job.kit.pending) { o.map?.dispose(); o.emissiveMap?.dispose(); o.dispose(); }
  return dispose(job.kit.group);
}

// The stage's own pictures, painted again if the graphics card ever loses them. First, the scrim behind the selected player:
// translucent, so the venue stays visible without darkening the player, ball or foreground floor.
const scrimPicture = () => canvasTex(2048, 512, (c) => {
  c.fillStyle = 'rgba(6,7,18,.96)'; c.fillRect(0, 0, 2048, 512);
  c.translate(1024, 429);
  for (let x = -192; x <= 192; x += 6) for (let y = -192; y <= 192; y += 6) {
    const r = 1 - Math.hypot(x, y) / 192;
    if (r <= 0) continue;
    c.fillStyle = x < 0 ? '#884837' : '#234863';
    c.beginPath(); c.arc(x, y, 1.95 * r, 0, Math.PI * 2); c.fill();
  }
  const glow = c.createLinearGradient(-92, 0, 92, 0);
  glow.addColorStop(0, '#ffac52'); glow.addColorStop(1, '#77dfff');
  c.strokeStyle = glow; c.shadowBlur = 14; c.shadowColor = '#ffe595'; c.lineWidth = 2;
  c.beginPath(); c.arc(0, 0, 83, 0, Math.PI * 2); c.stroke();
});
const ballPicture = () => canvasTex(256, 128, (c) => {
  c.fillStyle = '#e8742a'; c.fillRect(0, 0, 256, 128);
  c.strokeStyle = '#3a1a0c'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(0, 64); c.lineTo(256, 64); c.stroke();
  for (const x of [0, 128, 256]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 128); c.stroke(); }
  for (const x of [64, 192]) { c.beginPath(); c.ellipse(x, 64, 34, 58, 0, 0, 7); c.stroke(); }
});
const glowPicture = () => canvasTex(128, 128, (c) => {
  const light = c.createRadialGradient(64, 64, 12, 64, 64, 64);
  light.addColorStop(0, '#fffdd9'); light.addColorStop(0.22, '#ffbc36aa');
  light.addColorStop(1, '#ff810000'); c.fillStyle = light; c.fillRect(0, 0, 128, 128);
});

const CREW = 3, calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', depth: false });      // the scene is drawn into post's own buffers
    this.quality = 1;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.autoUpdate = false;
    this.post = new Post(this.renderer); this.mirror = new Mirror(this.renderer);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.3, 500);
    this.camPos = new THREE.Vector3(0, 9, 22); this.camLook = new THREE.Vector3(0, 2, 0);
    this.sun = new THREE.DirectionalLight('#fff', 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -19, right: 19, top: 13, bottom: -13, near: 1, far: 60 });
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1.5);
    this.lamps = Array.from({ length: 6 }, () => new THREE.PointLight('#fff', 0));       // fixed count, so courts share shaders
    this.scene.add(this.sun, this.sun.target, this.hemi, ...this.lamps);
    this.hype = 0; this.shake = 0; this.time = 0;
    this.ballers = [];
    this.makeBackdrop();
    this.makeBall(); this.makeMarkers(); this.makeParticles(); this.contacts = new Contacts(this.scene); this.spectacle = new Spectacle(this);
    this.arc = new ArcGlow(this.spectacle.group);      // in there, its shader is warmed up with the rest
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  // If this machine can't hold about 45 frames a second, trade resolution for speed, one notch at a time.
  tune(dt) {
    if (dt <= 0 || dt > 0.25) return;                       // a tab waking up or a court loading isn't a slow machine
    this.pace = (this.pace ?? 0.016) * 0.98 + dt * 0.02; this.wait = (this.wait ?? 3) - dt;
    if (this.wait > 0 || this.pace < 0.0225) return;
    if (this.renderer.getPixelRatio() <= 0.6) return;
    this.quality *= 0.8; this.resize(); this.pace = 0.016; this.wait = 2.5;
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(sharpness(w, h, devicePixelRatio, this.quality)); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = clamp(38 * Math.sqrt(1.78 / Math.max(w / h, 0.6)), 34, 58) * (this.zoom ?? 1);   // widen on narrow windows
    this.camera.updateProjectionMatrix();
    const { width, height } = this.renderer.domElement; this.post.size(width, height); this.mirror.size(width, height); this.odd = false; rimLight.rimPx.value = Math.max(0.8, height / 900);
  }

  // Put a court up right now: boot, the start of a match and the tools.
  setCourt(i) {
    this.wanted = null;
    const next = this.next;
    this.next = null;
    if (next && next.i !== i) this.drop(next);
    if (this.courtIndex === i && this.court) return;
    const job = next?.i === i ? next : startCourt(i);
    try { while (!job.steps.next().done) {} } catch (e) { this.drop(job); throw e; }       // finish the very same build, even halfway through a picture
    this.swap(i, job.c);
  }

  drop(job) { this.spent = [...(this.spent || []), ...discard(job)]; }

  // Browsing courts: the old one stays on screen while the next is built and readied. The last pick wins, and there is
  // never more than one spare court in memory.
  queueCourt(i) {
    this.wanted = i;
    return this.loading ??= this.loadCourts().finally(() => { this.loading = null; });
  }

  async loadCourts() {
    while (this.wanted != null && this.wanted !== this.courtIndex && !this.lost) {
      const i = this.wanted;
      await breathe();                        // the menu shows the pick before the work starts
      if (this.wanted !== i || this.lost) continue;
      const next = this.next = startCourt(i);
      let since = performance.now();
      try {
        while (this.next === next && this.wanted === i) {
          const { done, value } = next.steps.next();
          if (done) { await this.ready(next); break; }
          if (!value && performance.now() - since < 2) continue;
          await breathe();
          if (value && this.next === next && this.wanted === i) {
            this.renderer.initTexture(value);
            await breathe();
          }
          since = performance.now();
        }
      } catch (e) {                           // keep the court on screen, and leave nothing half built for the next pick to trip over
        if (this.next === next) { this.next = null; this.drop(next); }
        if (this.wanted === i) this.wanted = null;
        throw e;
      }
      if (this.next !== next) continue;       // setCourt took it, or the graphics card went away
      this.next = null;
      if (this.wanted === i) this.swap(i, next.c);
      else this.drop(next);
    }
  }

  // Send a court's pictures and shaders to the card a few at a time, so no one frame has to carry them all.
  async ready(next) {
    const stale = () => this.next !== next || this.wanted !== next.i, r = this.renderer, pictures = new Set();
    next.c.kit.group.traverse((o) => { for (const m of [o.material].flat()) for (const t of [m?.map, m?.emissiveMap]) if (t?.image.width) pictures.add(t); });
    let sent = Infinity, since = 0;           // so the building gets a frame to itself first
    for (const t of pictures) {
      if (sent > 3e6 || performance.now() - since > 6) { await breathe(); if (stale()) return; sent = 0; since = performance.now(); }
      sent += t.image.width * t.image.height; r.initTexture(t);
    }
    await breathe(); if (stale()) return;
    // Compiled as they will be drawn: into post's linear buffer, under this scene's lamps and fog.
    r.setRenderTarget(this.post.main); r.compile(next.c.kit.group, this.camera, this.scene); r.setRenderTarget(null);
    for (let n = 0; n < 90 && !r.info.programs.every((p) => p.isReady()); n++) { await breathe(); if (stale()) return; }
  }

  swap(i, c) {
    this.odd = false;        // a new floor needs its reflection straight away
    // Shaders go a frame later than the rest, so whatever comes next can take over the ones it shares instead of compiling them again.
    if (this.court) { this.scene.remove(this.court.kit.group); this.spent = [...(this.spent || []), ...dispose(this.court.kit.group)]; }
    this.courtIndex = i;
    this.court = c;
    this.scene.add(c.kit.group);
    this.sun.position.set(...c.sun).multiplyScalar(1.5);
    this.sun.color.set(c.sunColor); this.sun.intensity = c.sunPower;
    this.hemi.color.set(c.hemi[0]); this.hemi.groundColor.set(c.hemi[1]); this.hemi.intensity = c.hemi[2];
    this.scene.fog = new THREE.Fog(...c.fog); this.scene.background = new THREE.Color(c.kit.top);
    rimLight.bounceLight.value = c.bounceLight ?? 0;
    rimLight.rimL.value.set(c.rim[0]); rimLight.rimR.value.set(c.rim[1]); this.post.grade(c.grade);
    if (this.game) this.setLamps(this.game.lineup || this.game.podium);
  }

  // The browser took the graphics card away, and everything on it. Let go of it all now, while there is nothing to delete:
  // the pictures can't be sent again, their canvases were emptied, so restore() paints them afresh.
  lose() {
    this.lost = true; this.spectacle.warmed = false;
    if (this.next) { discard(this.next).forEach((m) => m.dispose()); this.next = null; }
    if (this.court) { this.scene.remove(this.court.kit.group); dispose(this.court.kit.group).forEach((m) => m.dispose()); this.court = null; }
    this.spent?.forEach((m) => m.dispose()); this.spent = null;
    for (const b of this.ballers) b?.skeleton.boneTexture?.dispose();
    this.scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose(); });
    for (const o of [this.ball, this.halo, this.backdrop]) o.material.map.dispose();
    keepParts(new Set()).forEach((m) => m.dispose());
    this.post.lose(); this.mirror.lose();
    this.sun.shadow.dispose(); this.sun.shadow.map = null;
  }

  // Build it all again. The game, the rigs and their poses never went anywhere.
  restore() {
    this.lost = false;
    const i = this.wanted ?? this.courtIndex;
    if (i != null) this.setCourt(i);
    this.ball.material.map = ballPicture(); this.halo.material.map = glowPicture(); this.backdrop.material.map = scrimPicture();
    for (const b of this.ballers) if (b) this.reskin(b);
    this.resize(); this.pace = 0.016; this.wait = 3; if (!this.game?.lineup) this.spectacle.warm();
  }

  reskin(b) {
    b.parts = makeParts(b.def, b.crew);
    const [body, shell] = b.root.children.filter((o) => o.isSkinnedMesh);
    body.geometry = b.parts.g; body.material = b.parts.mats; shell.geometry = b.parts.shell;
    if (!this.game.lineup) this.paintFaces(b);
    const mood = b.mood; b.mood = null; b.setMood(mood);
  }

  // The court's own lamps, plus a soft light from the camera side while the crews pose.
  setLamps(lineup) {
    if (!this.court) return;       // between losing the graphics card and getting it back. swap() sets them with the new court
    const list = [...this.court.kit.lamps]; if (lineup) list[5] = [-0.5, 2.9, 14, '#fff0e0', 34, 16];
    this.lamps.forEach((l, j) => { const [x, y, z, col, power, reach] = list[j] || [0, 0, 0, '#000', 0, 1]; l.position.set(x, y, z); l.color.set(col); l.intensity = power; l.distance = reach; });
  }

  makeBackdrop() {
    this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(32, 8),
      new THREE.MeshBasicMaterial({ map: scrimPicture(), transparent: true, depthWrite: false, fog: false }));
    this.backdrop.position.set(0, 4, 7.55);
    this.backdrop.visible = false;
    this.scene.add(this.backdrop);
  }

  setGame(g, lineup = false) {
    g.lineup = lineup; this.ball.visible = true; this.setLamps(lineup);
    this.backdrop.visible = lineup;
    if (lineup) {
      g.featured ??= 0;
      Object.assign(this, { turn: g.featured, turnV: 0, star: null, toss: null, lineT: g.crews[0] === this.shown ? 1 : 0, shown: g.crews[0] }); this.ring(g, 0);
    }
    for (const b of this.ballers) b?.dispose();
    this.spent = [...(this.spent || []), ...keepParts(new Map(g.players.map((p) => [p.def.name, g.crews[p.team].name])))];
    this.game = g; this.ballers = g.players.map(() => null);
    // The crew screen builds its star now and the other two a moment later, so flicking through the crews stays quick.
    g.players.forEach((_, i) => { if (!lineup || i === g.featured) this.baller(i); });
    if (!lineup) this.spectacle.warm();
  }

  // The crew screen's turntable: the pick stands at the front, and the other two wait in the dark behind either shoulder.
  ring(g, dt) {
    const v = this.portrait(g), deep = 1.3, back = v.far + deep * 1.5, wide = v.span * this.camera.aspect * v.lane / 2 * back / v.far;      // as wide as the gap between the panels
    const rx = clamp((wide - 0.2) / 0.866, 0.6, 1.6), way = ((g.featured - this.turn) % CREW + CREW * 1.5) % CREW - CREW / 2;      // the short way round
    if (calm?.matches) { this.turn += way; this.turnV = 0; } else { this.turnV += (way * 90 - 19 * this.turnV) * dt; this.turn += this.turnV * dt; }
    for (let i = 0; i < CREW; i++) {
      const p = g.players[i], a = (i - this.turn) * Math.PI * 2 / CREW, x = Math.sin(a) * rx, z = 8.7 - (1 - Math.cos(a)) * deep;
      Object.assign(p, { x, z, px: x, pz: z, face: -0.025 - Math.sin(a) * 0.45 }); this.ballers[i]?.shade(clamp((Math.cos(a) + 0.5) / 1.5, 0, 1) ** 1.5);
    }
  }

  // How the crew screen is framed: the height the camera sits at, how much it sees at the star, how far off it is, and the share of the width that is clear.
  portrait(g) {
    const tall = innerWidth <= 640 && innerHeight > 520, top = tall ? 110 : 0, bottom = tall ? 250 : innerWidth <= 900 || innerHeight <= 640 ? 120 : 166;
    const height = Math.max(2.4, g.players[g.featured].def.h * SIZE + 0.32), lane = tall ? 0.92 : 0.36;
    const span = Math.max(height * innerHeight / Math.max(160, innerHeight - top - bottom), 1.76 / (lane * this.camera.aspect));
    return { span, lane, y: height / 2 - 0.14 + (top - bottom) * span / (2 * innerHeight), far: span / (2 * Math.tan(this.camera.fov * Math.PI / 360)) };
  }

  baller(i) {
    const g = this.game, p = g.players[i];
    if (!this.ballers[i]) { const b = this.ballers[i] = new Baller(p.def, g.crews[p.team]); if (!g.lineup) this.paintFaces(b); this.scene.add(b.root); }
    return this.ballers[i];
  }

  // End screen: winners up front with the best player in the middle, losers sulking behind.
  // Every face a player pulls in a game, painted up front so none is drawn mid-play.
  paintFaces(b) { MOODS.forEach((k) => b.parts.face(k)); const own = SLAMS[b.def.swag.slam].face; if (own) b.parts.face(own); }

  podium(g) {
    for (const b of this.ballers) if (b) b.shy = b.act = null;
    g.podium = true; this.ball.visible = false; this.setLamps(true);
    let mate = 0, rest = 0;
    for (const p of g.players) {
      const best = p.id === g.mvp, side = mate ? 1 : -1;
      const [x, z] = best ? [1.6, 5] : p.team === g.winner ? [1.6 + side * 1.3, 4.3] : [0.2 + rest++ * 2, 0.6];
      if (p.team === g.winner && !best) mate++;
      Object.assign(p, { x, z, y: 0, px: x, pz: z, py: 0, vx: 0, vy: 0, vz: 0, state: 'run', t: 0, hit: 0, hitAt: Infinity, face: (1.6 - x) * 0.1 });      // thawed out and back on their feet
    }
    this.cut();
  }

  makeBall() {
    this.ball = inked(new THREE.SphereGeometry(0.17, 20, 16), toon('#ffffff', { map: ballPicture() }), 0.014);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowPicture(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.halo.visible = false;
    this.ball.add(this.halo);
    this.scene.add(this.ball);
  }

  makeMarkers() {
    const flat = (r1, r2, color, op) => {
      const geo = new THREE.RingGeometry(r1, r2, 48, 1, Math.PI / 2, Math.PI * 2); geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.visible = false; m.renderOrder = 2; this.scene.add(m); return m;      // over the shadows at the feet
    };
    // Inner ring says who you are; the outer arc is your turbo.
    this.marks = MARK.map((c) => ({ ring: flat(0.46, 0.56, c, 0.95), back: flat(0.62, 0.72, '#000000', 0.35), arc: flat(0.62, 0.72, '#ffffff', 0.95) }));
  }

  makeParticles() {
    const g = new THREE.BufferGeometry();
    this.pPos = new Float32Array(MAX_P * 3); this.pCol = new Float32Array(MAX_P * 4); this.pSize = new Float32Array(MAX_P);
    g.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    g.setAttribute('tint', new THREE.BufferAttribute(this.pCol, 4));
    g.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { px: { value: 1 } },
      vertexShader: 'attribute vec4 tint; attribute float size; varying vec4 v; uniform float px; void main(){ v=tint; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=size*px/-p.z; }',
      fragmentShader: `varying vec4 v; void main(){
        if (length(gl_PointCoord - .5) > .5 || v.a <= 0.) discard;
        gl_FragColor = v;
        #include <colorspace_fragment>
      }`,
    });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 5;
    this.scene.add(this.points);
    this.parts = []; this.color = new THREE.Color();
  }

  // round: burst in every direction. drag: how fast it slows down. tail: smaller sparks strung out behind each one, which draw a streak. glow: over 1 it lights up. grow: metres wider each second. flat: spread sideways only. fx: part of a finale, wiped when the scene jumps.
  puff(x, y, z, n, { colors, speed = 2, up = 1, size = 0.18, life = 0.6, grav = 4, spread = 0.1, glow = 1, grow = 0, alpha = 1, flat = false, fx = false, round = false, drag = 0, tail = 0 }) {
    for (let i = 0; i < n && this.parts.length < MAX_P; i++) {
      const a = Math.random() * 6.28, h = round ? Math.random() * 2 - 1 : 0, out = round ? speed * (0.82 + Math.random() * 0.18) : speed * (0.3 + Math.random() * 0.7), v = out * Math.sqrt(1 - h * h);
      this.color.set(colors[Math.floor(Math.random() * colors.length)]);
      this.parts.push({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * (flat ? 1 : spread), z: z + (Math.random() - 0.5) * spread,
        vx: Math.cos(a) * v, vy: round ? h * out : up * (0.4 + Math.random()), vz: Math.sin(a) * v, r: this.color.r * glow, g: this.color.g * glow, b: this.color.b * glow, grow, alpha, fx, drag,
        size: size * (0.6 + Math.random() * 0.8), life, t: life * (0.6 + Math.random() * 0.4), grav });
      const lead = this.parts[this.parts.length - 1];
      for (let j = 1; j <= tail && this.parts.length < MAX_P; j++) { const q = 1 - j * 0.085; this.parts.push({ ...lead, vx: lead.vx * q, vy: lead.vy * q, vz: lead.vz * q, size: lead.size * (1 - j / (tail + 1.5)), alpha: alpha * (1 - j / (tail + 2)) }); }
    }
  }

  // React to things the sim says happened.
  onEvent(e, g) {
    const p = e.p, feel = (q, mood, t = 1.3, way = null) => { const b = this.ballers[q.id]; b.react(mood, t); if (way) b.feel(way); }, hot = ['#fff3a0', '#ffb52e', '#ff5a1f'];
    const dust = { colors: ['#e9dfcf', '#cfc3b0'], speed: 2.4, up: 0.6, size: 0.2, life: 0.45, grav: 1 };
    if (e.type === 'dunk' || e.type === 'oop') {
      feel(p, 'hype', 1.6); this.hype = 1; this.shake = 0.5; this.netKick(p.team);
      this.puff(Math.sign(p.x) * HOOP_X, RIM_Y, 0, 50, { colors: [g.crews[p.team].main, '#ffffff', '#ffe23d'], speed: 6, up: 3, size: 0.2, life: 0.8, grav: 9 });
    } else if (e.type === 'signature') { this.hype = Math.max(this.hype, 0.6); this.flash = Math.max(this.flash ?? 0, 0.8); this.puff(p.x, p.y + 0.3, p.z, 14, { colors: [g.crews[p.team].main, '#ffffff'], speed: 2.2, up: 0.4, size: 0.2, life: 0.4, grav: 0 }); }      // the crowd sees it coming
    else if (e.type === 'swish') { this.hype = Math.max(this.hype, e.pts === 2 ? 0.8 : 0.45); this.netKick(p.team); if (e.pts === 2) this.arc.light(p.team, g.crews[p.team].main); }
    else if (e.type === 'rim') { this.shake = 0.08; }
    else if (e.type === 'block') { feel(p, 'hype', 1.5, 'proud'); feel(e.victim, 'shock', 1.3, 'sore'); this.hype = Math.max(this.hype, 0.85); this.shake = 0.22; this.puff(g.ball.x, g.ball.y, g.ball.z, 24, { colors: ['#ffffff', '#ffe23d'], speed: 5, up: 1, size: 0.17, life: 0.35, grav: 2 }); }
    else if (e.type === 'ankles') { feel(p, 'cool'); feel(e.victim, 'shock'); this.hype = Math.max(this.hype, 0.7); this.puff(e.victim.x, 0.1, e.victim.z, 16, dust); }
    else if (e.type === 'shove') { this.shake = 0.15; this.puff(e.victim.x, 0.8, e.victim.z, 14, dust); }
    else if (e.type === 'steal') { feel(p, 'hype'); if (e.victim) feel(e.victim, 'shock', 1.3, 'sore'); }
    else if (e.type === 'score') {              // the stands belong to both crews: whoever scored, their half goes off
      if (e.swing) {
        this.shake = 0.55;
        this.puff(g.ball.x, RIM_Y, 0, 64, { colors: ['#ffe23d', '#fffce0', '#64ecff'], speed: 7, up: 2, size: 0.24, life: 0.6, grav: 8 });
      }
      const big = e.pts > 1 || e.swing || g.players.some((q) => q.state === 'dunk' && q.slammed);
      Object.assign(cheer, { at: this.time, team: e.team, big, x: Math.sign(g.ball.x) * HOOP_X });
      this.hype = Math.max(this.hype, big ? 1 : 0.8); this.flash = big ? 1.5 : 0.7;
      if (big) for (let i = 0; i < 90; i++) this.puff((Math.random() - 0.5) * 30, 3.4 + Math.random() * 2, -9.4 - Math.random() * 2, 1, { colors: [g.crews[e.team].main, g.crews[e.team].trim, '#ffffff'], speed: 1.8, up: 5, size: 0.24, life: 2.6, grav: 5 });
    }
    else if (e.type === 'land') this.puff(p.x, 0.05, p.z, 5, dust);
    else if (e.type === 'fire') { this.hype = 1; this.puff(p.x, 1, p.z, 60, { colors: hot, speed: 3, up: 4, size: 0.3, life: 0.8, grav: -2 }); }
    else if (e.type === 'party') { this.hype = 1; this.confetti(120, g.crews[e.team]); }
    else if (e.type === 'over') { this.hype = 1; this.confetti(140, g.crews[e.team]); }      // the finale has the floor
  }

  confetti(n, crew) {
    for (let i = 0; i < n; i++) this.puff((Math.random() - 0.5) * 24, 6 + Math.random() * 4, (Math.random() - 0.5) * 12, 1, { colors: [crew.main, crew.trim, '#ffffff', '#ffe23d'], speed: 1.4, up: 0.5, size: 0.2, life: 3.4, grav: 2 });
  }

  netKick(team) { for (const n of this.court.kit.nets) if (n.side === (team === 0 ? 1 : -1)) n.kick = 1; }

  // Replays arrive already blended; a live game is blended for the drawing alone.
  update(g, dt, alpha, mode, fx) {
    if (g.replay || g.lineup || g.podium) this.paint(g, dt, alpha, mode, fx); else drawnAt(g, alpha, () => this.paint(g, dt, alpha, mode, fx));
  }

  paint(g, dt, alpha, mode, fx) {
    this.time += dt;
    const t = this.time, k = this.court.kit, b = g.ball;
    this.hype = Math.max(g.phase === 'over' ? 0.75 : g.party[0] + g.party[1] > 0 ? 0.35 : 0, this.hype - dt * 0.5);
    if ((this.flash = Math.max(0, (this.flash ?? 0) - dt)) > 0 && Math.random() < dt * 34) this.puff((Math.random() - 0.5) * 32, 1.9 + Math.random() * 1.5, -9.2 - Math.random() * 2, 1, { colors: ['#ffffff'], speed: 0, up: 0, size: 0.32, life: 0.09, grav: 0 });      // phones out
    for (const f of k.ticks) f(t, dt, this.hype, fx);
    for (const n of k.nets) { n.kick = Math.max(0, n.kick - dt * 2.2); const s = Math.sin(n.kick * 14) * n.kick; n.mesh.scale.set(1 - s * 0.25, 1 + s * 0.55, 1 - s * 0.25); }

    let dribble = null, built = false;
    if (g.lineup) {
      const had = this.ballers[g.featured], star = this.baller(g.featured); this.lineT += dt; this.ring(g, dt);      // picked before their turn to be built: build them now
      if (this.star && star !== this.star) {       // the ball goes to the new pick while the table turns
        this.star.keepPose(); if (had) star.keepPose(); this.star.bow(); if (!calm?.matches) this.toss = { from: this.ball.position.clone(), t: 0 };
      }
    }
    g.players.forEach((p, i) => {
      if (g.lineup && !this.ballers[i] && i !== g.featured) { if (i >= CREW || built || this.lineT < 0.2) return; built = true; this.baller(i); this.ring(g, 0); }
      (g.lineup ? this.baller(i) : this.ballers[i]).update(p, g, dt, t, alpha);
      if (p.fire && Math.random() < dt * 40) this.puff(p.x, p.y + 0.4 + Math.random() * 1.2, p.z, 1, { colors: ['#fff3a0', '#ffb52e', '#ff5a1f'], speed: 0.6, up: 1.6, size: 0.3, life: 0.5, grav: -2, spread: 0.6 });
      else if (p.sprint && Math.random() < dt * 9) this.puff(p.x, 0.06, p.z, 1, { colors: ['#e9dfcf'], speed: 0.6, up: 0.4, size: 0.18, life: 0.35, grav: 0.5 });
    });

    if (!g.lineup && !g.podium) apart(this.ballers, g, dt);

    if (g.lineup) {
      const star = this.star = this.ballers[g.featured], T = this.toss;
      star.root.updateMatrixWorld(true); star.root.localToWorld(this.ball.position.copy(star.showBall));
      if (T) { const k = T.t = Math.min(1, T.t + dt / 0.45), e = k * k * (3 - 2 * k); this.ball.position.lerpVectors(T.from, V.copy(this.ball.position), e).y += Math.sin(Math.PI * k) * 0.45; if (k === 1) this.toss = null; }
      this.ball.rotation.x = t * 1.8;
    }
    this.halo.visible = !g.lineup && !g.podium && !!(b.mode === 'shot' || b.mode === 'lob' ? b.partyShot
      : b.mode === 'held' && b.holder?.partyShot && (b.holder.state === 'shoot' || b.holder.state === 'dunk'));
    if (g.lineup || g.podium) { this.marks.forEach((m) => { m.ring.visible = m.back.visible = m.arc.visible = false; }); this.updateParticles(dt); this.moveCamera(g, dt, mode); this.draw(); return; }

    // Ball: drawn in the hand while held, otherwise wherever physics put it.
    if (b.mode === 'held') {
      const p = b.holder;
      dribble = this.ballers[p.id].ballAt(p, dt, V);
      this.ball.position.lerp(V, this.snap ? 1 : 1 - Math.exp(-dt * 45));
      this.ball.position.y = V.y;
      if (p.state !== 'run' && p.state !== 'trick') dribble = null;
    } else {
      V.set(b.px + (b.x - b.px) * alpha, b.py + (b.y - b.py) * alpha, b.pz + (b.z - b.pz) * alpha);
      this.ball.position.copy(V);
    }
    this.ball.rotation.x += dt * 7; this.ball.rotation.z += dt * 3;
    const hot = (b.holder && b.holder.fire) || (b.mode === 'shot' && b.shooter.fire);
    if (this.halo.visible) {
      this.halo.scale.setScalar(1.12 + Math.sin(g.time * 24) * 0.12);
      if (dt > 0) this.puff(V.x, V.y, V.z, 3, { colors: ['#ffe23d', '#fffce0', '#64ecff'], speed: 0.55, up: 0.2, size: 0.21, life: 0.3, grav: 1 });
    } else if (hot) this.puff(V.x, V.y, V.z, 2, { colors: ['#fff3a0', '#ffb52e', '#ff5a1f'], speed: 0.5, up: 0.7, size: 0.28, life: 0.32, grav: -1 });
    else if (b.mode === 'shot' || b.mode === 'lob' || b.mode === 'pass') this.puff(V.x, V.y, V.z, 1, { colors: ['#ffffff'], speed: 0.05, up: 0, size: 0.17, life: 0.22, grav: 0 });
    if (dribble !== null && this.lastD > 0.15 && dribble <= 0.15 && fx) fx.dribble();
    this.lastD = dribble ?? 1;

    this.marks.forEach((m, i) => {
      const h = mode === 'play' && g.humans[i], p = h && g.players[h.pid];
      for (const o of [m.ring, m.back, m.arc]) o.visible = !!h;
      if (!p) return;
      const r = this.ballers[p.id].root.position;
      m.ring.position.set(r.x, 0.03, r.z); m.back.position.set(r.x, 0.028, r.z); m.arc.position.set(r.x, 0.032, r.z);
      m.arc.geometry.setDrawRange(0, Math.round(p.turbo * 48) * 6);
      m.arc.material.color.set(p.turbo < 0.25 ? '#ff4a3d' : '#ffffff');
    });

    this.spectacle.update(g, dt); this.arc.update(dt); this.updateParticles(dt);
    this.moveCamera(g, dt, mode);
    this.draw();
  }

  draw() {
    this.post.film(this.filmT = (this.filmT ?? 0) + ((this.cine ? 1 : 0) - (this.filmT ?? 0)) * 0.12, this.time);
    this.renderer.shadowMap.needsUpdate = true; this.contacts.update(this.ballers, this.ball);
    const { wets } = this.court.kit, { flood } = this.spectacle.water;
    // The crew screen's camera holds still, so its reflection can skip every other frame.
    if ((wets.length || flood.visible) && (!this.game?.lineup || (this.odd = !this.odd))) this.mirror.render(this.scene, this.camera, this.aim, flood.visible ? [...wets, flood] : wets);
    this.post.render(this.scene, this.camera);
    if (this.spent) { this.spent.forEach((m) => m.dispose()); this.spent = null; }
  }

  updateParticles(dt) {
    this.parts = this.parts.filter((p) => (p.t -= dt) > 0);
    this.pCol.fill(0);
    this.parts.forEach((p, i) => {
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.vy -= p.grav * dt; p.x += p.vx * dt; p.y = Math.max(0.04, p.y + p.vy * dt); p.z += p.vz * dt;
      this.pPos.set([p.x, p.y, p.z], i * 3); this.pCol.set([p.r, p.g, p.b, p.alpha * Math.min(1, p.t / p.life * 1.8)], i * 4); this.pSize[i] = p.size += p.grow * dt;
    });
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.tint.needsUpdate = a.size.needsUpdate = true;
    this.points.material.uniforms.px.value = this.renderer.domElement.height / (2 * Math.tan(this.camera.fov * Math.PI / 360));
  }

  // Whatever the camera would like to do, the ball and whoever has it, or is about to catch it, stay inside the picture, corners included: slide over
  // first, and pull back when that isn't enough. Your own player gets the same, as far as pulling back a little allows.
  keepIn(g, pos, look, dt) {
    const F = this.fit ??= { d: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(), mine: [new THREE.Vector3(), new THREE.Vector3()], left: 0, right: 0, low: 0 }, tv = Math.tan(this.camera.fov * Math.PI / 360), th = tv * this.camera.aspect;
    const b = this.ball.position, own = g.ball.holder ?? (g.ball.mode === 'pass' || g.ball.mode === 'lob' ? g.ball.target : null), from = pos.z;
    g.humans.forEach((h, i) => { const me = g.players[h.pid]; V2.set(me.x, 0, me.z); F.mine[i].lerp(V2, this.snap ? 1 : 1 - Math.exp(-dt * 1.2)); });      // slowly, or switching players would throw the camera
    const see = (x, y, z) => {
      const vx = x - pos.x, vy = y - pos.y, vz = z - pos.z, far = vx * F.d.x + vy * F.d.y + vz * F.d.z, side = vx * F.r.x + vy * F.r.y + vz * F.r.z, over = Math.abs(side) - far * th * 0.84;
      if (over > 0) { if (side < 0) F.left = Math.max(F.left, over); else F.right = Math.max(F.right, over); }
      F.low = Math.max(F.low, -(vx * F.u.x + vy * F.u.y + vz * F.u.z) - far * tv * 0.8);
    };
    for (let i = 0; i < 6; i++) {
      F.d.subVectors(look, pos).normalize(); F.r.set(-F.d.z, 0, F.d.x).normalize(); F.u.crossVectors(F.r, F.d); F.left = F.right = F.low = 0;
      see(b.x, b.y, b.z); see(b.x, 0, b.z); if (own) { see(own.x, 0, own.z); see(own.x, 2, own.z); }
      if (i < 3) for (let h = 0; h < g.humans.length; h++) see(F.mine[h].x, 0, F.mine[h].z);
      const back = Math.max(F.low / (0.8 * tv - F.d.y), F.left && F.right ? (F.left + F.right) / (1.7 * th) : 0), slide = F.left && F.right ? (F.right - F.left) / 2 : F.right - F.left;
      const room = Math.min(back, Math.max(0, 23.5 - pos.z), from + 6 - pos.z);
      pos.x += slide; look.x += slide; if (room > 0) { pos.z += room; look.z += room * 0.35; }
    }
    // Hurry when the ball is already near the edge of what's on screen.
    V2.copy(b).project(this.camera); this.rush = 1 + clamp((Math.max(Math.abs(V2.x), Math.abs(V2.y)) - 0.75) * 6, 0, 1.4);
  }

  moveCamera(g, dt, mode) {
    const b = g.ball, pos = V, look = this.look ??= new THREE.Vector3();
    let rate = 3.6;
    const zoom = mode === 'menu' ? 0.85 : mode === 'replay' ? 0.7 : 1; if (zoom !== this.zoom) { this.zoom = zoom; this.resize(); }      // use a longer lens for portraits
    if (mode === 'menu') {
      const { y, far } = this.portrait(g), s = (far + 3.1) / (far + 1.15);
      // The scrim hangs behind the whole crew, drawn larger to look just as it did right behind the star.
      this.backdrop.scale.setScalar(s); this.backdrop.position.set(0, y + (4 - y) * s, 5.6); pos.set(0, y, 8.7 + far);
      look.set(0, y, 8.7); rate = 12;
    } else if (g.phase === 'over' && !g.podium) {
      // The finale: stand back far enough to see the hoop go up and the losers go down. A replay's longer lens stands further back.
      const hx = hoopX(g.winner), lost = g.players.filter((p) => p.team !== g.winner), lx = lost.reduce((s, p) => s + p.x, 0) / lost.length, mid = clamp(hx * 0.6 + lx * 0.4, -10, 10), far = mode === 'replay' ? 21 : 15.5;
      pos.set(mid * 0.9, 4.4, far); look.set(mid, g.finale === 'fireworks' ? 4.3 : 3.3, 0); rate = 3.4;
    } else if (mode === 'replay' && this.cine) {
      // Replays: a long lens down low on the court side, drifting round whoever made the play.
      const c = this.cine, r = this.ballers[c.pid].root.position, side = Math.sign(c.hx) || 1, ball = this.ball.position;
      const rim = (this.cineRim ??= new THREE.Vector3()).set(c.hx, RIM_Y, 0), chest = this.cineAim ??= new THREE.Vector3();
      const follow = c.how === 'shot' && c.h >= c.focusFrom ? V2.copy(ball).lerp(rim, 0.2) : V2.set(r.x, r.y + 1.5, r.z).lerp(rim, c.how === 'shot' ? 0 : 0.28);
      chest.lerp(follow, this.snap ? 1 : 1 - Math.exp(-dt * 5));
      const a = side * (c.winner ? -0.35 - 0.3 * c.u : 0.95 - 0.75 * c.u), R = c.winner ? 11 : c.how === 'shot' ? 9 : 7;      // in front of the play, swinging round toward the court. The winner is shot from the court side, to see the contrail come in
      pos.set(clamp(chest.x + Math.sin(a) * R, -HOOP_X - 1, HOOP_X + 1), Math.max(0.55, chest.y - 0.75), clamp(chest.z + Math.cos(a) * R, 1.5, 11));
      look.copy(chest); rate = 4;
    } else if (g.phase === 'over') {
      const s = g.players[g.mvp ?? 0];
      pos.set(s.x + Math.sin(this.time * 0.3) * 4, 2.4, s.z + 7.4); look.set(s.x - 1.6, 1.6, s.z); rate = 2;
    } else {
      // Lean toward whoever is being played as when they are far from the ball, so they stay in the picture too.
      // That shifts slowly, or every pass and switch would whip the camera across the floor.
      const bp = this.ball.position, mine = g.humans.length ? g.humans.reduce((s, h) => s + g.players[h.pid].x, 0) / g.humans.length : bp.x;
      const want = clamp((mine - bp.x) * 0.4, -5, 5), lean = this.lean = this.snap ? want : (this.lean ?? 0) + (want - (this.lean ?? 0)) * (1 - Math.exp(-dt * 1.5));
      const f = clamp(bp.x * VIEW.follow + lean + clamp((bp.x - (this.wasX ?? bp.x)) / Math.max(dt, 0.004), -9, 9) * 0.09, -8.8, 8.8), deep = clamp(bp.z, -5, 6), up = Math.max(0, bp.y - 3.4), dunk = g.players.find((p) => p.state === 'dunk' && b.holder === p || p.slammed && p.state === 'dunk');
      this.wasX = bp.x; pos.set(f * 0.97, VIEW.up + up * 0.1, VIEW.back + deep * 0.2 + up * 0.4 + clamp((Math.abs(mine - bp.x) - 9) * 0.46, 0, 5)); look.set(f, 0.7 + up * 0.3, -0.4 + deep * 0.2);
      this.settled = g.phase === 'tip' ? 0 : (this.settled ?? 1) + dt; rate = Math.min(3.6, 1.2 + this.settled * 1.6);      // draw back gently after the opening toss
      if (g.phase === 'tip') {        // walk the line: one crew, then the other, then pull back for the toss
        const u = g.phaseT, half = INTRO / 2, side = u < half ? -1 : 1;
        if (u < INTRO) { pos.set(side * (4.9 - (u % half) * 0.6), 1.7, 7.9); look.set(side * 4.2, 1.5, 0); rate = u < 0.05 || (u > half && u < half + 0.1) ? 60 : 4; }
        else { const c = Math.min(TIP_TIME, u) - INTRO; pos.set(0, 2.1 + c * 0.25, 12.6 - c * 1.7); look.set(0, 1.9 + c * 0.22, 0); rate = c < 0.1 ? 60 : 6; }     // push in on every count
      }
      else this.keepIn(g, pos, look, dt);
      if (dunk && Math.abs(mine - dunk.x) < 12) { pos.set(dunk.x * 0.7, 5.6, 13); look.set(dunk.x * 0.8, 2, 0); rate = 4; this.rush = 1; }      // lean in for a dunk without losing the floor
    }
    let k = this.snap ? 1 : 1 - Math.exp(-dt * rate * (this.rush || 1));
    if (this.rush && !this.snap) k = Math.min(k, 19 * dt / Math.max(0.01, this.camPos.distanceTo(pos)));      // in open play, brisk but never a whip
    this.snap = false; this.rush = 0;
    this.camPos.lerp(pos, k); this.camLook.lerp(look, k);
    this.shake = Math.max(0, this.shake - dt * 1.3);
    const s = this.shake * this.shake;
    this.camera.position.set(this.camPos.x + (Math.random() - 0.5) * s, this.camPos.y + (Math.random() - 0.5) * s, this.camPos.z);
    this.camera.lookAt(this.camLook); this.camera.updateMatrixWorld();
    // A replay lens sits down among the players: anyone right on top of it would fill the screen, so they step out of shot.
    for (const bl of this.ballers) if (bl) bl.root.visible = g.lineup || mode !== 'replay' || bl.root.position.distanceTo(V.set(this.camera.position.x, bl.root.position.y + 1, this.camera.position.z)) > 1.6;
    this.camera.getWorldDirection(this.aim ??= new THREE.Vector3()).add(this.camera.position);
  }

  // Pose everyone from a game state without drawing, so a replay starts with the rigs already in step.
  // `fresh` says the rigs are jumping to another moment, so velocity-driven springs (lean, landing dip) shouldn't kick.
  animate(g, dt, fresh = false) {
    g.players.forEach((p, i) => { const b = this.ballers[i]; if (fresh) b.cloth?.reset(); if (fresh) Object.assign(b, { pvx: p.vx, pvz: p.vz, wasUp: Math.max(0, p.y), sunk: undefined, landed: undefined, rimW: undefined, ballMode: '', trick: null, act: null, shy: null, wound: null }); b.update(p, g, dt, this.time, 1); });
  }

  // Skip the glide when jumping between the menu and a game.
  cut() { this.snap = true; this.spectacle.clear(); this.arc.clear(); }

  // Screen position of a point in the world, for DOM drawn over it.
  at(v) { V.copy(v).project(this.camera); return [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight]; }

  // Where a player's feet and head are on screen, for things that sit beside them.
  span(p) {
    const r = this.ballers[p.id].root.position;
    return { foot: this.at(V.set(r.x, r.y, r.z)), head: this.at(V.set(r.x, r.y + p.def.h * SIZE, r.z)) };
  }

  // Screen position above a player's head, for DOM labels.
  above(p) {
    const r = this.ballers[p.id].root.position;
    return this.at(V.set(r.x, r.y + p.def.h * SIZE + 0.3, r.z));
  }
}

// Free a court's shapes and pictures when it is swapped out. Returns its materials, which hold the shaders.
function dispose(root) {
  const mats = new Set();
  root.traverse((o) => {
    o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose();      // its list of places and colours
    for (const m of [o.material].flat()) if (m) { mats.add(m); if (!m.userData.shared) { m.map?.dispose(); m.emissiveMap?.dispose(); } }      // shared: its picture is used by every court
  });
  return mats;
}
