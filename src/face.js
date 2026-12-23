// Head sculpting and hand-inked textures: faces in several moods, plus the jersey and shorts.
export const MOODS = ['cool', 'grit', 'hype', 'shock'];
const W = 0.082, H = 0.125, D = 0.1, TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Full at the cheekbones, a corner at the jaw, then in to the chin.
const widthAt = (ny, F) => 1 - 0.05 * smooth(0.35, 0.9, ny) - 0.06 * smooth(0.1, -0.4, ny) - Math.max(0, 0.94 - 0.82 * F.jaw) * smooth(-0.42, -0.8, ny);
const radiusAt = (t) => { const s = Math.sin(t * Math.PI); return t < 0.5 ? s ** 0.92 : s ** 0.72; };

// Surface of the head. a: angle around (0 = face), t: 0 crown to 1 chin. F: face settings; F.flat skips the features.
export function headPoint(a, t, F) {
  const ny = Math.cos(t * Math.PI), r = radiusAt(t), front = Math.max(0, Math.cos(a));
  const x = Math.sin(a) * r * W * widthAt(ny, F), y = ny * H;
  const ca = Math.cos(a), cf = ca > 0 ? ca ** 0.78 : ca;      // a flatter face plane, turning harder at the sides
  let z = cf * r * D * (ca < 0 ? 1.1 - 0.42 * smooth(0, -0.8, ny) : 1 - 0.05 * smooth(-0.1, -0.7, ny));
  if (F.flat || front <= 0) return [x, y, z];
  const g = (x0, y0, sx, sy) => Math.exp(-(((x - x0) / sx) ** 2) - ((y - y0) / sy) ** 2), two = (x0, ...q) => g(x0, ...q) + g(-x0, ...q);
  let k = 0.011 * F.brow * two(0.03, 0.033, 0.026, 0.01) + 0.004 * g(0, 0.03, 0.012, 0.012) - 0.009 * two(0.033, 0.012, 0.019, 0.014) + 0.011 * two(0.051, -0.013, 0.021, 0.016);
  k -= 0.004 * two(0.072, 0.04, 0.012, 0.022) + 0.003 * two(0.06, -0.06, 0.014, 0.02);        // temples, under the cheekbones
  k += F.nose * (0.019 * g(0, 0.004, 0.009, 0.022) + 0.03 * g(0, -0.021, 0.0115 * F.nw, 0.0135)) + 0.013 * F.nose * two(0.014 * F.nw, -0.027, 0.0085 * F.nw, 0.0085);
  k += 0.007 * g(0, -0.056, 0.032, 0.02) + F.lip * (0.006 * g(0, -0.0495, 0.021, 0.0052) + 0.0068 * g(0, -0.063, 0.018, 0.0056)) - 0.004 * g(0, -0.0565, 0.022, 0.0028);
  k += 0.015 * F.chin * g(0, -0.097, 0.031, 0.019) - 0.005 * g(0, -0.079, 0.022, 0.006);
  z += k * Math.min(1, front * 1.6);
  return [x, y, z];
}

// How much beard grows at head point (x, y, z), 0 to 1. Beards are built as a shell in body.js.
export function beardAt(B, x, y, z = 1) {
  const ax = Math.abs(x), mouth = Math.max(0, 1 - ((x / 0.043) ** 2 + ((y + 0.061) / 0.027) ** 2)) ** 0.5;
  const stache = smooth(0.034, 0.024, ax) * smooth(-0.033, -0.038, y) * smooth(-0.054, -0.047, y);
  let m = 0;
  const cheek = -0.046 + Math.max(0, Math.min(1, (ax - 0.03) / 0.05)) * 0.062;        // sideburn down to the mouth corner
  if (B === 'full' || B === 'big') {       // a sideburn down the front of the ear, then back along the jaw to its corner, thinning out raggedly
    const edge = 0.006 - 0.034 * smooth(-0.026, -0.05, y) + 0.03 * smooth(-0.07, -0.1, y) + 0.0016 * Math.sin(y * 420) + 0.0012 * Math.sin(y * 910 + 1);
    m = smooth(cheek + 0.005, cheek - 0.007, y) * smooth(edge, edge + 0.034, z);
  }
  if (B === 'goatee') m = smooth(0.036, 0.028, ax) * smooth(-0.052, -0.06, y);
  if (B === 'chin') m = smooth(0.024, 0.017, ax) * smooth(-0.07, -0.078, y);
  if (B === 'stache' || B === 'full' || B === 'big' || B === 'goatee') m = Math.max(m, stache);
  return Math.max(0, m * (1 - smooth(0.2, 0.6, mouth)));
}

// Hairline height by how far round the head it is (0 = face, 1 = back). LINES holds the styles that differ from the usual one.
export const LINES = { hightop: { side: 0.045 }, capback: { front: 0.05, side: 0, back: -0.07 }, beanie: { front: 0.03, side: -0.01, back: -0.075 }, maestro: { front: 0.1, side: 0.034, back: -0.06 } };
export function hairline(q, { front = 0.074, side = 0.03, back = -0.055 } = {}) {
  const mix = (a, b, t) => a + (b - a) * Math.min(1, t);
  return q < 0.36 ? mix(front, side, (q / 0.36) ** 3) : q < 0.56 ? side : mix(side, back, (q - 0.56) / 0.2);
}

// Texture u for a point on the face at horizontal position x and height y.
export function uOf(x, y, F) {
  const ny = Math.max(-0.99, Math.min(0.99, y / H)), t = Math.acos(ny) / Math.PI;
  const a = Math.asin(Math.max(-1, Math.min(1, x / (radiusAt(t) * W * widthAt(ny, F))))) / Math.PI;
  let u = a / 0.6; for (let i = 0; i < 6; i++) u -= (0.45 * u + 0.55 * u ** 3 - a) / (0.45 + 1.65 * u * u);
  return (u + 1) / 2;
}

const hash = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const tone = (hex, k, warm = 0) => { const [r, g, b] = rgb(hex); return `rgb(${Math.min(255, r * k + warm) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`; };

// A mood can carry a mark: '-' for shut eyes, '<' or '>' for a look to the player's right or left. 'grin' is 'cool' with a smile.
export function paintFace(c, cw, ch, d, crew, face) {
  const mark = face.match(/[-<>]$/)?.[0], bare = mark ? face.slice(0, -1) : face, smile = bare === 'grin', mood = smile ? 'cool' : bare;
  const F = d.face, S = d.skin, ink = '#160d0c', X = (x, y) => uOf(x, y, F) * cw, Y = (y) => (1 - (y / H + 1) / 2) * ch, px = ch / (2 * H);
  const path = (pts, close = true) => {       // smooth curve through face-space points
    const q = pts.map(([x, y]) => [X(x, y), Y(y)]), n = q.length, at = (i) => (close ? q[(i + n) % n] : q[Math.max(0, Math.min(n - 1, i))]);
    c.beginPath(); c.moveTo(...q[0]);
    for (let i = 0; i < (close ? n : n - 1); i++) { const [a, b, e, f] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; c.bezierCurveTo(b[0] + (e[0] - a[0]) / 6, b[1] + (e[1] - a[1]) / 6, e[0] - (f[0] - b[0]) / 6, e[1] - (f[1] - b[1]) / 6, e[0], e[1]); }
    if (close) c.closePath();
  };
  const fill = (pts, color, a = 1) => { c.globalAlpha = a; c.fillStyle = color; path(pts); c.fill(); c.globalAlpha = 1; };
  const line = (pts, w, color = ink, a = 1) => { c.globalAlpha = a; c.strokeStyle = color; c.lineWidth = w * px; c.lineCap = c.lineJoin = 'round'; path(pts, false); c.stroke(); c.globalAlpha = 1; };
  const flip = (pts, s) => pts.map(([x, y]) => [x * s, y]);
  const big = (pts, x0, y0, k) => pts.map(([x, y]) => [x0 + (x - x0) * k, y0 + (y - y0) * k]);     // faces have to read from the cheap seats

  c.fillStyle = S; c.fillRect(0, 0, cw, ch);
  // Painted-in form: temples, cheek hollows, under the jaw.
  const dark = tone(S, 0.74, 4), mid = tone(S, 0.86, 6);
  const jaw = c.createLinearGradient(0, Y(-0.094), 0, Y(-0.12)); jaw.addColorStop(0, S); jaw.addColorStop(1, dark); c.fillStyle = jaw; c.fillRect(0, Y(-0.094), cw, ch);       // soft, so the chin has no hard band
  for (const s of [-1, 1]) {
    fill(flip([[0.074, -0.01], [0.05, -0.034], [0.042, -0.062], [0.058, -0.078], [0.076, -0.05]], s), mid, 0.6);
    fill(flip([[0.012, 0.022], [0.03, 0.03], [0.054, 0.02], [0.05, 0.002], [0.032, -0.003], [0.015, 0.004]], s), mid);
  }
  // Hairline stubble so cuts fade into skin instead of ending like a helmet. It follows the line the hair itself is cut to.
  if (!F.relaxed && d.hair !== 'bald') { c.fillStyle = d.hairCol; for (let i = 0; i < 2600; i++) { const u = hash(i), q = Math.abs(u - 0.5) * 2, v = hash(i + 5000) ** 2 * 0.016; c.globalAlpha = 0.5 * (1 - v / 0.016); c.fillRect(u * cw, Y(hairline(0.45 * q + 0.55 * q ** 3, LINES[d.hair]) + 0.004 - v), 2.4, 2.4); } c.globalAlpha = 1; }

  // Beards sit under the mouth.
  const hc = d.hairCol, B = F.beard;
  const jawline = [[0.079, 0.012], [0.07, -0.02], [0.056, -0.04], [0.04, -0.038], [0.024, -0.036], [0, -0.0385], [-0.024, -0.036], [-0.04, -0.038], [-0.056, -0.04], [-0.07, -0.02], [-0.079, 0.012], [-0.074, -0.06], [-0.05, -0.1], [0, -0.117], [0.05, -0.1], [0.074, -0.06]];
  if (B === 'full' || B === 'big') { fill(jawline, hc); c.fillStyle = hc; c.fillRect(0, Y(-0.108), cw, ch); }
  if (B === 'stubble') { c.fillStyle = hc; c.save(); path(jawline); c.clip(); for (let i = 0; i < 2400; i++) { c.globalAlpha = 0.5; c.fillRect(cw * (0.15 + 0.7 * hash(i)), Y(0.02) + hash(i + 5000) * ch * 0.6, 2, 2.6); } c.restore(); }
  if (B === 'goatee') fill([[0.028, -0.04], [0, -0.0385], [-0.028, -0.04], [-0.033, -0.065], [-0.026, -0.1], [0, -0.112], [0.026, -0.1], [0.033, -0.065]], hc);
  if (B === 'chin') fill([[0.02, -0.078], [0, -0.074], [-0.02, -0.078], [-0.022, -0.1], [0, -0.113], [0.022, -0.1]], hc);

  // A relaxed grin for the bouncing and hands-on-hips poses, a sidelong
  // glance for quieter players. Reuse the same textures during gameplay.
  const grin = !F.relaxed && mood === 'cool' && (smile || ['bop', 'hips'].includes(d.swag?.idle));
  const glance = mark === '<' ? -0.009 : mark === '>' ? 0.009 : !F.relaxed && mood === 'cool' ? (grin ? -0.0025 : 0.003) : 0;
  // Brows and eyes carry most of the expression.
  const brow = { cool: [0.0365, 0.04], grit: [0.0275, 0.043], hype: [0.031, 0.042], shock: [0.055, 0.053] }[mood], open = mark === '-' ? 0.03 : F.eye * { cool: 0.72, grit: 0.6, hype: 0.82, shock: 1.45 }[mood];
  for (const s of [-1, 1]) {
    const cock = mood === 'hype' && s > 0 ? 0.005 : smile ? (s > 0 ? 0.009 : 0.004) : mood === 'cool' && s > 0 ? (F.relaxed ? 0.002 : 0.007) : 0, t = 0.0078 * F.brow, [b0, b1] = brow;
    fill(flip([[0.013, b0 + cock], [0.032, b1 + 0.004 + cock], [0.056, b1 - 0.006 + cock], [0.054, b1 - 0.0095 + cock], [0.032, b1 - t + 0.001 + cock], [0.014, b0 - t * 1.25 + cock]], s), d.hair === 'bald' ? ink : tone(hc, 0.65));
    // The lid casts a tapered shadow over the iris. Draw pupils in face
    // coordinates so the UV stretch at the temples doesn't turn them into slits.
    const up = 0.0098 * open, dn = -0.0066 * Math.sqrt(open);
    const eye = (q) => flip(big(q, 0.036, 0.0125, F.relaxed ? 1.03 : 1.12), s);
    const lid = eye([[0.0175, 0.0095], [0.027, 0.0115 + up * 0.85], [0.04, 0.013 + up], [0.051, 0.015]]);
    const low = eye([[0.051, 0.015], [0.04, 0.0125 + dn], [0.026, 0.0105 + dn * 0.75], [0.0175, 0.0095]]);
    if (mark === '-') {
      line(low, 0.003);
    } else {
      c.save(); path([...lid, ...low.slice(1, 3)]); c.fillStyle = '#efe6da'; c.fill(); c.clip();
      const ex = s * 0.0345 + glance, ey = 0.013, er = mood === 'shock' ? 0.0062 : 0.0088;
      const iris = (dx, dy, r, color) => {
        const x = ex + dx, y = ey + dy, rx = (X(x + r, y) - X(x - r, y)) / 2;
        c.fillStyle = color; c.beginPath(); c.ellipse(X(x, y), Y(y), rx, r * px, 0, 0, TAU); c.fill();
      };
      iris(0, 0, er, ink);
      iris(0, -0.0006, er * 0.82, '#663622');
      iris(0, 0, er * 0.62, '#100a0c');
      fill([...lid, ...eye([[0.04, 0.01 + up * 0.8], [0.027, 0.0095 + up * 0.6]])], '#27111a', 0.36);
      iris(0.0026, 0.0022, er * (F.relaxed ? 0.13 : 0.18), '#fff9e7');
      c.restore();
      line(lid, F.relaxed ? 0.0028 : d.body.fem ? 0.0042 : 0.0034);
      line(low.slice(0, 3), 0.0013, ink, 0.65);
    }
    if (d.body.fem) line(eye([[0.047, 0.0155], [0.0535, 0.0205]]), 0.003);
    line(eye([[0.021, 0.0165 + up * 0.7], [0.035, 0.0185 + up], [0.049, 0.0175 + up * 0.35]]), 0.0015, dark);
    if (mood === 'grit') line(flip([[0.007, 0.03], [0.0085, 0.018]], s), 0.0022, dark);
    // Nose wings and smile lines.
    fill(flip([[0.0045, -0.0335], [0.0125 * F.nw, -0.0315], [0.0125 * F.nw, -0.0355], [0.006, -0.037]], s), '#2a1411', 0.9);
    line(flip([[0.0175 * F.nw, -0.02], [0.0215 * F.nw, -0.0275], [0.0185 * F.nw, -0.0345]], s), 0.0017, dark);
    if (!F.relaxed && mood !== 'shock') line(flip([[0.026, -0.031], [0.034, -0.045], [0.0345, -0.058]], s), 0.0016, dark, mood === 'cool' ? 0.6 : 1);
  }

  const M = (q) => big(q, 0, -0.058, mood === 'cool' ? 1.15 : 1.28);
  const lip = tone(S, d.body.fem ? 0.78 : 0.72, d.body.fem ? 46 : 22), inside = '#3a0f14';
  if (F.relaxed && (mood === 'cool' || mood === 'grit')) {
    // A pressed lip during play, lifting slightly to one side at rest.
    const lift = smile ? 0.009 : mood === 'cool' ? 0.004 : 0;
    const corners = [[-0.024, -0.057], [0.025, -0.057 + lift]];
    fill([corners[0], [-0.008, -0.05], [0, -0.052], [0.008, -0.05], corners[1],
      [0.01, -0.066], [-0.01, -0.066]], lip);
    line([corners[0], [-0.009, -0.057], [0.006, -0.059], corners[1]], 0.0021, inside);
    line([[-0.008, -0.062], [0, -0.063], [0.007, -0.062]], 0.0017, '#e89c82', 0.5);
  } else if (grin) {
    fill(M([[-0.033, -0.051], [0, -0.053], [0.034, -0.045], [0.017, -0.065], [-0.012, -0.068]]), inside);
    fill(M([[-0.028, -0.053], [0, -0.055], [0.029, -0.049], [0.012, -0.06], [-0.011, -0.062]]), '#fff8e5');
    line(M([[-0.016, -0.067], [0, -0.069], [0.015, -0.065]]), 0.004, lip);
  } else if (mood === 'cool') {          // closed, one corner up
    fill(M([[-0.024, -0.057], [-0.009, -0.0495], [0, -0.0512], [0.009, -0.0495], [0.027, -0.0535], [0.012, -0.0655 - 0.002 * F.lip], [-0.01, -0.0665 - 0.002 * F.lip]]), lip);
    line(M([[-0.0265, -0.0585], [-0.01, -0.0572], [0.008, -0.0575], [0.024, -0.054], [0.031, -0.049]]), 0.0027);
  } else if (mood === 'grit') {
    // Working hard looks different on everyone: biting the lip, a set jaw, or a snarl off one side.
    const how = d.face.grit ?? d.num % 3, side = d.num % 2 ? 1 : -1, G = (q) => big(q.map(([x, y]) => [x * side, y]), 0, -0.058, 1.12);
    if (how === 0) {
      fill(G([[-0.025, -0.0575], [-0.009, -0.0505], [0, -0.0522], [0.009, -0.0505], [0.027, -0.0555], [0.012, -0.0595], [-0.01, -0.06]]), lip);
      fill(G([[-0.0165, -0.0575], [0, -0.0572], [0.0185, -0.0565], [0.0165, -0.0632], [0, -0.0645], [-0.0145, -0.0635]]), '#f3e7d0');
      for (const x of [-0.0085, -0.0005, 0.0075]) line(G([[x, -0.058], [x, -0.0632]]), 0.0009, inside, 0.45);
      line(G([[-0.027, -0.059], [-0.0165, -0.0575], [0, -0.0568], [0.0185, -0.0562], [0.029, -0.0545]]), 0.0024, inside);
      line(G([[-0.0185, -0.0632], [0, -0.0655], [0.0195, -0.0625]]), 0.0022, inside); line(G([[-0.012, -0.0685], [0.002, -0.0698], [0.014, -0.068]]), 0.0032, lip);
    } else if (how === 1) {
      fill(G([[-0.026, -0.0605], [-0.01, -0.0525], [0, -0.0535], [0.01, -0.0525], [0.026, -0.0605], [0.011, -0.0665], [-0.011, -0.0665]]), lip);
      line(G([[-0.03, -0.0645], [-0.024, -0.0605], [-0.008, -0.0588], [0.008, -0.0588], [0.024, -0.0605], [0.03, -0.0645]]), 0.0029, inside);
      line(G([[-0.011, -0.0725], [0, -0.0712], [0.011, -0.0725]]), 0.002, dark);
    } else {
      const bare = G([[-0.02, -0.0585], [-0.004, -0.0555], [0.014, -0.0505], [0.0285, -0.0475], [0.0265, -0.0585], [0.012, -0.0635], [-0.006, -0.062]]);
      line(G([[-0.022, -0.0565], [-0.004, -0.0528], [0.014, -0.0475], [0.029, -0.0445]]), 0.0036, lip);
      c.save(); path(bare); c.fillStyle = inside; c.fill(); c.clip();
      fill(G([[-0.012, -0.0565], [0.012, -0.05], [0.0265, -0.0478], [0.025, -0.0555], [0.01, -0.0595], [-0.008, -0.0602]]), '#f3e7d0');
      for (const [x, y] of [[0.001, -0.0555], [0.009, -0.0525], [0.0165, -0.0505], [0.0225, -0.049]]) line(G([[x, y], [x - 0.0006, y - 0.0075]]), 0.0009, inside, 0.45);
      c.restore(); line([...bare, bare[0]], 0.0016, ink); line(G([[-0.01, -0.0665], [0.004, -0.0685], [0.017, -0.0665]]), 0.0034, lip);
      line(G([[0.0215, -0.029], [0.032, -0.036], [0.0365, -0.049]]), 0.0022, dark);      // the cheek folds on that side
    }
  } else if (mood === 'hype') {
    // The lifted corner follows the raised brow. Tuck the tongue behind
    // the lower lip and let the upper teeth catch the light.
    const shout = M([[-0.029, -0.051], [-0.007, -0.051], [0.019, -0.049], [0.031, -0.046],
      [0.021, -0.065], [0.005, -0.074], [-0.015, -0.071]]);
    line(M([[-0.017, -0.071], [0.003, -0.076], [0.019, -0.07]]), 0.004, lip);
    c.save(); path(shout); c.fillStyle = inside; c.fill(); c.clip();
    fill(M([[-0.031, -0.044], [0.03, -0.041], [0.02, -0.055], [-0.003, -0.059], [-0.02, -0.057]]), '#fff4dc');
    fill(M([[-0.019, -0.072], [-0.005, -0.068], [0.013, -0.07], [0.017, -0.078], [-0.01, -0.078]]), '#a83e4a');
    c.restore();
    line([...shout, shout[0]], 0.0016, ink);
  } else fill(M([[-0.011, -0.055], [0, -0.0475], [0.011, -0.055], [0.01, -0.07], [0, -0.0765], [-0.01, -0.07]]), inside);

  if (B === 'stache' || B === 'full' || B === 'big' || B === 'goatee') { const t = B === 'big' ? 0.012 : 0.009; fill([[0, -0.0395], [0.018, -0.0385], [0.034, -0.05], [0.036, -0.0585], [0.02, -0.0405 - t], [0, -0.0395 - t * 0.85], [-0.02, -0.0405 - t], [-0.036, -0.0585], [-0.034, -0.05], [-0.018, -0.0385]], hc); }
  if (B === 'handlebar') for (const s of [-1, 1]) fill(flip([[0, -0.0385], [0.02, -0.0395], [0.036, -0.0475], [0.05, -0.0395], [0.053, -0.033], [0.0545, -0.043], [0.041, -0.0565], [0.02, -0.0535], [0, -0.0485]], s), hc);
  if (d.fit.gear.includes('zinc')) { c.fillStyle = '#ffffff'; path([[-0.05, -0.012], [-0.02, -0.005], [0, -0.002], [0.02, -0.005], [0.05, -0.012], [0.048, -0.021], [0.02, -0.0145], [0, -0.0135], [-0.02, -0.0145], [-0.048, -0.021]]); c.fill(); }
}

// ---------------------------------------------------------------- jersey (top 60%) and shorts (bottom 40%)
export const TANK = { front: 1.49, back: 1.58 };        // how low the tank's neckline dips, front and back
export const RIB_V = 0.39;        // texture v of the knit-rib strip (canvas rows 60-62%, which no panel maps to) used by the neck and arm binding
const bez = (p0, p1, p2, p3, n) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]); });
// Top edge of a tank panel centred on angle o, as [angle, height]: up one armhole, round the neck, down the other.
export function tankLine(o, neck, n = 9) {
  const P = (a, y) => [o + a, y];
  return [P(-1.6, 1.37), ...bez(P(-1.6, 1.37), P(-1.3, 1.4), P(-1.18, 1.5), P(-1.36, 1.625), n), P(-0.92, 1.638),
    ...bez(P(-0.92, 1.638), P(-0.62, neck), P(0.62, neck), P(0.92, 1.638), n + 4), P(1.36, 1.625), ...bez(P(1.36, 1.625), P(1.18, 1.5), P(1.3, 1.4), P(1.6, 1.37), n)];
}

// Straps that carry on over the shoulder: one line round the neck and one round each arm, joining the front of a tank to the back.
export function strapLines() {
  const F = tankLine(0, TANK.front), K = tankLine(Math.PI, TANK.back), T = Math.PI * 2, wide = ([a, y]) => [a, y - 0.021 * Math.max(0, (y - 1.5) / 0.125) ** 1.5];
  const arm = (L, o, s) => L.filter(([a]) => s * (a - o) > 1.0).map(wide), neck = (L, o) => L.filter(([a]) => Math.abs(a - o) < 0.93), over = (a0, a1, y) => [0.2, 0.4, 0.6, 0.8].map((t) => [a0 + (a1 - a0) * t, y]);
  const right = [...arm(F, 0, 1).reverse(), ...over(1.36, Math.PI - 1.36, 1.604), ...arm(K, Math.PI, -1).reverse()];
  const loop = [...neck(F, 0), ...over(0.92, Math.PI - 0.92, 1.638), ...neck(K, Math.PI), ...over(Math.PI + 0.92, T - 0.92, 1.638), [T - 0.92, 1.638]];
  return [loop, right, right.map(([a, y]) => [-a, y])];
}

export function paintKit(c, cw, ch, d, crew) {
  const split = ch * 0.6, X = (a) => (a / TAU + 0.5) * cw, Y = (y) => (1 - (y - 0.92) / (1.68 - 0.92)) * split, top = d.fit.top;
  const W = d.wear || {}, print = W.print || (d.street ? 'street' : d.wear ? 'plain' : 'jersey'), jersey = print === 'jersey';
  const main = crew.main, trim = crew.trim, dark = tone(main, 0.78), seam = tone(main, 0.58), lite = tone(main, 1.25, 18);
  const soft = (px) => { c.filter = px ? `blur(${px}px)` : 'none'; };
  // A row of stitches along a polyline of canvas points, shifted sideways by off pixels (positive = to the right of travel).
  const stitch = (q, off, color = seam, w = 2.2) => {
    const p = q.map((pt, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [pt[0] - ty / l * off, pt[1] + tx / l * off]; });
    c.save(); c.setLineDash([7, 5]); c.lineWidth = w; c.strokeStyle = color; c.lineCap = 'butt'; c.beginPath(); p.forEach((pt, i) => (i ? c.lineTo(...pt) : c.moveTo(...pt))); c.stroke(); c.restore();
  };
  const hline = (y, x0 = 0, x1 = cw) => [[x0, y], [x1, y]];
  // Soft fold: a blurred shadow stroke with a highlight just beside it.
  let fm = main;
  const fold = (pts, w, k = 1) => {
    // A wedge: broad where the cloth is pinched, dying to a point, with a hard edge and a sliver of light along one side.
    const [a, b, e] = pts.length === 3 ? pts : [pts[0], [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2], pts[1]];
    const wedge = (wide, dx, dy) => {
      const L = [], R = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t, x = u * u * a[0] + 2 * u * t * b[0] + t * t * e[0], y = u * u * a[1] + 2 * u * t * b[1] + t * t * e[1], tx = u * (b[0] - a[0]) + t * (e[0] - b[0]), ty = u * (b[1] - a[1]) + t * (e[1] - b[1]), l = Math.hypot(tx, ty) || 1, q = wide * Math.sin(Math.PI * (0.12 + 0.88 * t) ** 0.62) ** 0.9; L.push([x + dx - ty / l * q, y + dy + tx / l * q]); R.unshift([x + dx + ty / l * q, y + dy - tx / l * q]); }
      c.beginPath(); [...L, ...R].forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.fill();
    };
    c.globalAlpha = 0.4 * k; c.fillStyle = tone(fm, 1.3, 22); wedge(w * 0.42, w * 0.6, -w * 0.3);
    c.globalAlpha = 0.75 * k; c.fillStyle = tone(fm, 0.66); wedge(w * 0.72, 0, 0);
    c.globalAlpha = 0.8 * k; c.fillStyle = tone(fm, 0.42); wedge(w * 0.2, -w * 0.12, 0);
    c.globalAlpha = 1;
  };

  // Streetwear prints, painted inside the garment's outline. Angles: X(0) is the chest, X(±π) the back.
  const pattern = () => {
    const blobs = (n, colors, r0, seed) => { for (let i = 0; i < n; i++) { c.fillStyle = colors[i % colors.length]; c.beginPath(); const x = hash(i + seed) * cw, y = hash(i * 3.1 + seed) * split, r = r0 * (0.6 + hash(i * 7.7 + seed)); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, q = r * (0.7 + 0.5 * hash(i * 13 + k + seed)); c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q * 1.5, y + Math.sin(a) * q); } c.closePath(); c.fill(); } };
    if (print === 'stripes') { c.fillStyle = trim; for (let y = Y(1.6); y < split; y += 54) c.fillRect(0, y, cw, 24); }
    if (print === 'pin') { c.fillStyle = trim; for (let i = 0; i < 24; i++) c.fillRect((i + 0.5) * cw / 24 - 2.5, 0, 5, split); }
    if (print === 'uniform') {      // a park ranger's shirt: collar, tie, buttoned placket and two pockets with flaps
      const q = tone(main, 0.86), P = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([a, y], i) => c[i ? 'lineTo' : 'moveTo'](X(a), Y(y))); c.fill(); };
      for (const o of [0, Math.PI, -Math.PI]) stitch([[X(o - 1.6), Y(1.53)], [X(o), Y(o ? 1.5 : 1.53)], [X(o + 1.6), Y(1.53)]], 0, tone(main, 0.6), 4);      // the yoke
      c.fillStyle = q; c.fillRect(X(-0.11), Y(1.6), X(0.11) - X(-0.11), split); stitch([[X(-0.1), Y(1.5)], [X(-0.1), split]], 0); stitch([[X(0.1), Y(1.5)], [X(0.1), split]], 0);
      for (const s of [-1, 1]) {
        P([[s * 0.24, 1.468], [s * 0.86, 1.468], [s * 0.86, 1.36], [s * 0.55, 1.345], [s * 0.24, 1.36]], q); P([[s * 0.22, 1.475], [s * 0.88, 1.475], [s * 0.88, 1.448], [s * 0.55, 1.43], [s * 0.22, 1.448]], tone(main, 0.7)); stitch([[X(s * 0.24), Y(1.36)], [X(s * 0.55), Y(1.345)], [X(s * 0.86), Y(1.36)]], 0, tone(main, 0.55), 3);
        c.fillStyle = W.alt2; c.beginPath(); c.arc(X(s * 0.55), Y(1.442), 6, 0, TAU); c.fill();
      }
      P([[-0.1, 1.6], [0.1, 1.6], [0.07, 1.545], [0.13, 1.31], [0, 1.27], [-0.13, 1.31], [-0.07, 1.545]], W.alt2); P([[-0.1, 1.6], [0.1, 1.6], [0.07, 1.55], [-0.07, 1.55]], tone(W.alt2, 0.72));      // the tie, tucked in at the bottom
      for (const s of [-1, 1]) { P([[0, 1.63], [s * 0.06, 1.6], [s * 0.42, 1.52], [s * 0.72, 1.6], [s * 0.72, 1.64]], tone(main, 0.7)); P([[0, 1.64], [s * 0.05, 1.605], [s * 0.41, 1.53], [s * 0.69, 1.605], [s * 0.69, 1.65]], main); }
      c.fillStyle = W.alt2; for (const y of [1.22, 1.14, 1.06]) { c.beginPath(); c.arc(X(0), Y(y), 7, 0, TAU); c.fill(); }
    }
    if (print === 'peacoat') {      // a captain's jacket: wide lapels over a shirt and tie, and two rows of brass buttons
      const P = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([a, y], i) => c[i ? 'lineTo' : 'moveTo'](X(a), Y(y))); c.fill(); }, line = tone(main, 0.6);
      P([[-0.42, 1.66], [0.42, 1.66], [0.06, 1.38], [-0.06, 1.38]], '#fffaf0'); P([[-0.085, 1.62], [0.085, 1.62], [0.06, 1.56], [0.1, 1.42], [0, 1.37], [-0.1, 1.42], [-0.06, 1.56]], trim);
      stitch([[X(-0.36), Y(1.37)], [X(-0.42), Y(1.2)], [X(-0.42), split]], 0, line, 5);      // where it laps over
      for (const s of [-1, 1]) {
        P([[0, 1.355], [s * 0.36, 1.66], [s * 0.7, 1.66], [s * 0.72, 1.575], [s * 0.52, 1.548], [s * 0.74, 1.515], [s * 0.3, 1.36], [0, 1.315]], trim); P([[s * 0.07, 1.372], [s * 0.41, 1.66], [s * 0.66, 1.66], [s * 0.67, 1.583], [s * 0.45, 1.55], [s * 0.66, 1.512], [s * 0.28, 1.376], [s * 0.05, 1.343]], tone(trim, 1.35, 8));
        P([[s * 0.72, 1.13], [s * 1.35, 1.13], [s * 1.35, 1.098], [s * 0.72, 1.098]], tone(main, 0.8));
        for (const y of [1.34, 1.25, 1.16, 1.07]) { const x = X(s * (0.3 + (1.34 - y) * 0.12)); c.fillStyle = '#6b4a10'; c.beginPath(); c.arc(x + 1.5, Y(y) + 3, 13, 0, TAU); c.fill(); c.fillStyle = W.alt2; c.beginPath(); c.arc(x, Y(y), 12, 0, TAU); c.fill(); c.fillStyle = '#fff0b0'; c.beginPath(); c.arc(x - 3, Y(y) - 4, 4, 0, TAU); c.fill(); }
      }
      for (const o of [Math.PI, -Math.PI]) { stitch([[X(o), Y(1.5)], [X(o), split]], 0, line, 4); c.fillStyle = tone(main, 0.82); c.fillRect(X(o) - 100, Y(1.2), 200, 26); c.fillStyle = W.alt2; for (const q of [-1, 1]) { c.beginPath(); c.arc(X(o) + q * 82, Y(1.2) + 13, 9, 0, TAU); c.fill(); } }
    }
    if (print === 'floral') {       // big loose blossoms, no two the same size
      const spots = [[0.32, 1.4, 1], [-0.62, 1.33, 0.86], [0.75, 1.2, 0.9], [-0.18, 1.16, 1.05], [-1.05, 1.13, 0.8], [1.3, 1.31, 0.78], [-1.5, 1.27, 0.85], [0.3, 1.0, 0.8], [1.35, 1.06, 0.9], [2.0, 1.37, 0.9], [2.75, 1.45, 1.05], [2.35, 1.17, 1], [-2.1, 1.42, 0.95], [-2.65, 1.25, 1.05], [-2.05, 1.08, 0.85], [3.05, 1.05, 0.9], [-0.6, 0.98, 0.7], [-0.1, 1.5, 0.6]];
      const leaf = (x, y, a, L, col) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.5, -L * 0.36, L, 0); c.quadraticCurveTo(L * 0.5, L * 0.36, 0, 0); c.fill(); c.strokeStyle = tone(main, 0.6); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(L * 0.85, 0); c.stroke(); c.restore(); };
      spots.forEach(([a, y, k], n) => { for (let i = 0; i < 4; i++) leaf(X(a), Y(y), n * 1.3 + i * 1.7, 76 * k, i % 2 ? tone(main, 0.68) : tone(main, 1.3, 20)); });
      spots.forEach(([a, y, k], n) => {
        const pink = n % 3 !== 1, x = X(a), v = Y(y), R = 41 * k, petals = (r, w, col, off) => { c.fillStyle = col; for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + n + off; c.beginPath(); c.ellipse(x + Math.cos(q) * r * 0.55, v + Math.sin(q) * r * 0.55, r * 0.56, r * w, q, 0, TAU); c.fill(); } };
        petals(R * 1.1, 0.44, tone(main, 0.42), 0); petals(R, 0.4, pink ? W.alt2 : trim, 0); petals(R * 0.68, 0.38, pink ? '#ffc9d6' : '#ffe9a8', 0.5); c.fillStyle = '#e8a126'; c.beginPath(); c.arc(x, v, R * 0.2, 0, TAU); c.fill();
      });
    }
    if (print === 'comb') {         // a white bee suit: a long zip, and honeycomb filling up from the hem, some cells capped and some not
      const R = 25, dx = R * 1.5, dy = R * Math.sqrt(3), n = Math.round(cw / dx / 2) * 2, sx = cw / n, hex = (x, y, r) => { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + Math.cos(i / 6 * TAU) * r * sx / dx, y + Math.sin(i / 6 * TAU) * r); c.closePath(); };
      for (let i = 0; i < n; i++) for (let j = 0; j < 9; j++) { const x = i * sx, y = (W.tuck ? Y(W.rise - 0.05) : split + 6) - j * dy - (i % 2 ? dy / 2 : 0), h = j + (i % 2) / 2, k = hash(i * 7.3 + j * 3.1); if (h > 3.2 + 3.1 * hash(Math.floor(i / 2) * 5.9 + 2) + 0.9 * k) continue; for (const X0 of i ? [x] : [x, cw]) { hex(X0, y, R * 1.04); c.fillStyle = '#9a5a12'; c.fill(); hex(X0, y, R * 0.86); c.fillStyle = k < 0.22 ? '#7a4310' : k < 0.6 ? W.alt2 : '#ffc94f'; c.fill(); if (k > 0.22) { hex(X0 - 4, y - 5, R * 0.36); c.fillStyle = 'rgba(255,240,190,.75)'; c.fill(); } } }
      c.fillStyle = trim; c.fillRect(X(0) - 11, 0, 22, split); c.fillStyle = '#e2b13c'; for (let y = 0; y < split; y += 9) c.fillRect(X(0) - 4 + (y / 9 % 2) * 2, y, 6, 5);
      for (const s of [-1, 1]) { const x0 = X(s * 0.55); c.strokeStyle = tone(main, 0.74); c.lineWidth = 4; c.strokeRect(x0 - 48, Y(1.47), 96, 84); c.fillStyle = trim; c.fillRect(x0 - 50, Y(1.47) - 4, 100, 18); }
    }
    if (print === 'overalls') {     // a bib with a pocket, straps over the shoulders that cross behind, brass buckles
      const D = W.alt2, dk = tone(D, 0.66), P = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([a, y], i) => c[i ? 'lineTo' : 'moveTo'](X(a), Y(y))); c.fill(); };
      c.fillStyle = 'rgba(140,90,44,.28)'; for (let x = 0; x < cw; x += 64) c.fillRect(x, 0, 22, split); for (let y = 0; y < split; y += 56) c.fillRect(0, y, cw, 20);      // the check of an old work shirt
      for (const o of [Math.PI, -Math.PI]) for (const s of [-1, 1]) { P([[o + s * 0.95, 1.66], [o + s * 0.62, 1.66], [o - s * 0.34, 1.2], [o - s * 0.08, 1.2]], dk); P([[o + s * 0.91, 1.66], [o + s * 0.66, 1.66], [o - s * 0.3, 1.2], [o - s * 0.12, 1.2]], D); }
      for (const o of [Math.PI, -Math.PI]) P([[o - 1.7, 1.12], [o - 0.5, 1.26], [o + 0.5, 1.26], [o + 1.7, 1.12], [o + 1.7, 0.9], [o - 1.7, 0.9]], D);
      for (const s of [-1, 1]) { P([[s * 0.43, 1.44], [s * 0.7, 1.44], [s * 0.94, 1.66], [s * 0.64, 1.66]], dk); P([[s * 0.46, 1.44], [s * 0.67, 1.44], [s * 0.91, 1.66], [s * 0.68, 1.66]], D); }
      P([[-0.72, 1.455], [0.72, 1.455], [0.8, 1.27], [1.5, 1.13], [1.7, 1.12], [1.7, 0.9], [-1.7, 0.9], [-1.7, 1.12], [-1.5, 1.13], [-0.8, 1.27]], D);
      stitch([[X(-0.69), Y(1.443)], [X(0.69), Y(1.443)]], 0, '#f0cf8a', 4); for (const s of [-1, 1]) stitch([[X(s * 0.68), Y(1.45)], [X(s * 0.765), Y(1.275)], [X(s * 1.5), Y(1.118)]], 0, '#f0cf8a', 4);
      c.fillStyle = tone(D, 0.84); c.fillRect(X(-0.4), Y(1.39), X(0.4) - X(-0.4), 92); stitch([[X(-0.38), Y(1.39) + 8], [X(0.38), Y(1.39) + 8]], 0, '#f0cf8a', 4); stitch([[X(-0.38), Y(1.39)], [X(-0.38), Y(1.39) + 88], [X(0.38), Y(1.39) + 88], [X(0.38), Y(1.39)]], 0, '#f0cf8a', 4);
      for (const s of [-1, 1]) { c.fillStyle = '#7d5a18'; c.beginPath(); c.roundRect(X(s * 0.565) - 21, Y(1.47), 42, 34, 8); c.fill(); c.fillStyle = '#e2b13c'; c.beginPath(); c.roundRect(X(s * 0.565) - 18, Y(1.47) + 1, 36, 28, 7); c.fill(); c.fillStyle = D; c.fillRect(X(s * 0.565) - 9, Y(1.47) + 9, 18, 12); }
    }
    if (print === 'yoke') {         // pinstripes under a solid yoke, the way a stand vendor's shirt is cut
      c.fillStyle = trim; for (let i = 0; i < 24; i++) c.fillRect((i + 0.5) * cw / 24 - 2.5, 0, 5, split);
      for (const o of [0, Math.PI, -Math.PI]) { c.beginPath(); c.moveTo(X(o - 1.7), 0); c.lineTo(X(o - 1.7), Y(1.49)); c.quadraticCurveTo(X(o - 0.8), Y(1.44), X(o), Y(1.51)); c.quadraticCurveTo(X(o + 0.8), Y(1.44), X(o + 1.7), Y(1.49)); c.lineTo(X(o + 1.7), 0); c.fill(); }
      c.fillStyle = '#d8343a'; for (const o of [0, Math.PI, -Math.PI]) { c.beginPath(); c.moveTo(X(o - 1.7), Y(1.49)); c.quadraticCurveTo(X(o - 0.8), Y(1.44), X(o), Y(1.51)); c.quadraticCurveTo(X(o + 0.8), Y(1.44), X(o + 1.7), Y(1.49)); c.lineTo(X(o + 1.7), Y(1.478)); c.quadraticCurveTo(X(o + 0.8), Y(1.428), X(o), Y(1.498)); c.quadraticCurveTo(X(o - 0.8), Y(1.428), X(o - 1.7), Y(1.478)); c.fill(); }
    }
    if (print === 'waistcoat') {    // a pinstriped waistcoat over a dress shirt, with a keyboard running all the way round the bottom
      const cut = (o, neck) => { c.beginPath(); c.moveTo(X(o - 1.6), split); c.lineTo(X(o - 1.6), Y(1.36)); c.quadraticCurveTo(X(o - 1.12), Y(1.4), X(o - 1.02), Y(1.68)); c.lineTo(X(o - 0.5), Y(1.68)); c.lineTo(X(o), Y(neck)); c.lineTo(X(o + 0.5), Y(1.68)); c.lineTo(X(o + 1.02), Y(1.68)); c.quadraticCurveTo(X(o + 1.12), Y(1.4), X(o + 1.6), Y(1.36)); c.lineTo(X(o + 1.6), split); c.closePath(); };
      stitch([[X(0), 0], [X(0), Y(1.4)]], 0, tone(main, 0.7), 3);
      for (const [o, neck] of [[0, 1.42], [Math.PI, 1.62], [-Math.PI, 1.62]]) { c.save(); cut(o, neck); c.fillStyle = trim; c.fill(); c.clip(); c.fillStyle = main; for (let i = 0; i < 24; i++) c.fillRect((i + 0.5) * cw / 24 - 2, 0, 4, split); c.restore(); cut(o, neck); c.strokeStyle = tone(trim, 1.9, 10); c.lineWidth = 5; c.stroke(); }
      c.fillStyle = tone(trim, 0.6); c.fillRect(X(0) - 2, Y(1.42), 4, split); c.fillStyle = '#e2b13c'; for (const y of [1.36, 1.28, 1.2, 1.12]) { c.beginPath(); c.arc(X(0) + 13, Y(y), 8, 0, TAU); c.fill(); }
      const K = 42, q = cw / K, y0 = Y(W.hem ? W.hem + 0.098 : 1.062), h = Y(0.975) - Y(1.062); c.fillStyle = '#0d1430'; c.fillRect(0, y0 - 7, cw, h + 14); c.fillStyle = '#fffdf4'; for (let i = 0; i < K; i++) c.fillRect(i * q + 1.5, y0, q - 3, h);
      c.fillStyle = '#0d1430'; for (let i = 0; i < K; i++) if (![2, 6].includes(i % 7)) c.fillRect((i + 1) * q - q * 0.3, y0, q * 0.6, h * 0.62);
    }
    if (print === 'rib') { c.fillStyle = 'rgba(0,0,0,0.09)'; for (let x = 0; x < cw; x += 7) c.fillRect(x, 0, 3, split); }
    if (print === 'camo') { soft(1.5); blobs(70, [tone(main, 0.7), trim, tone(trim, 0.7, 10)], 34, 5); soft(0); }
    if (print === 'tiedye') {
      soft(10); for (const o of [0, Math.PI, -Math.PI]) for (let k = 9; k > 0; k--) { c.fillStyle = k % 2 ? trim : (W.alt2 || main); c.beginPath(); c.ellipse(X(o), Y(1.3), k * 52, k * 40, 0.4, 0, TAU); c.fill(); }
      soft(0); c.globalAlpha = 0.35; c.fillStyle = main; c.fillRect(0, 0, cw, split); c.globalAlpha = 1;
    }
    if (print === 'block') { c.fillStyle = trim; c.fillRect(0, Y(1.52), cw, Y(1.36) - Y(1.52)); c.fillStyle = W.alt2 || '#ffffff'; c.fillRect(0, Y(1.36), cw, 10); }
    if (print === 'split') { c.fillStyle = trim; c.fillRect(X(0), 0, X(Math.PI / 2) - X(0), split); c.fillRect(X(-Math.PI), 0, X(-Math.PI / 2) - X(-Math.PI), split); }
    if (print === 'chevron') for (const [y, col] of [[1.24, trim], [1.17, W.alt2 || '#ffffff'], [1.1, trim]]) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, Y(y)); for (let x = 0; x <= cw; x += 64) c.lineTo(x, Y(y) + ((x / 64) % 2 ? -34 : 0)); c.lineTo(cw, Y(y) + 30); for (let x = cw; x >= 0; x -= 64) c.lineTo(x, Y(y) + 30 + ((x / 64) % 2 ? -34 : 0)); c.fill();
    }
    if (print === 'colorblock') { c.fillStyle = W.alt2 || '#ffffff'; c.fillRect(0, 0, cw, Y(1.2)); c.fillStyle = trim; c.fillRect(0, Y(1.2) - 6, cw, 14); }
    if (print === 'cab') {       // a taxi's checkered stripe right round the chest: two rows of squares between two thin lines
      const n = 40, q = cw / n, h = Y(1) - Y(1.027), y0 = Y(1.412);
      c.fillStyle = W.alt2 || '#ffffff'; c.fillRect(0, y0, cw, h * 2); c.fillStyle = trim; c.fillRect(0, y0 - 9, cw, 9); c.fillRect(0, y0 + h * 2, cw, 9);
      for (let i = 0; i < n; i++) c.fillRect(i * q, y0 + (i % 2) * h, q, h);
    }
    if (print === 'roof') {      // the lit sign off a cab's roof, with a row of checks running round either side of it
      const y = Y(1.376), q = 23, ink = '#17131f';
      c.fillStyle = W.alt2; c.fillRect(0, y - q, cw, q * 2); c.fillStyle = ink; c.fillRect(0, y - q - 5, cw, 5); c.fillRect(0, y + q, cw, 5);
      for (let i = 0; i < cw / q; i++) c.fillRect(i * q, i % 2 ? y : y - q, q, q);
      const box = (g, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(X(0) - 92 - g, y + 50 + g); c.lineTo(X(0) - 62 - g * 0.8, y - 50 - g); c.quadraticCurveTo(X(0), y - 78 - g, X(0) + 62 + g * 0.8, y - 50 - g); c.lineTo(X(0) + 92 + g, y + 50 + g); c.closePath(); c.fill(); };
      box(13, main); box(8, ink); box(0, W.alt2); c.save(); c.globalAlpha = 0.75; c.fillStyle = '#fff6cf'; c.beginPath(); c.ellipse(X(0), y - 14, 58, 32, 0, 0, TAU); c.filter = 'blur(12px)'; c.fill(); c.restore();
      c.fillStyle = ink; c.fillRect(X(0) - 104, y + 50, 208, 13); c.font = '900 104px "Arial Black", "Helvetica Neue", Helvetica, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(d.num), X(0), y + 1);
    }
    if (print === 'zip') {       // a track jacket: a zip down the front under a thick and a thin stripe round the chest
      c.fillStyle = tone(main, 0.4); c.fillRect(X(0) - 5, 0, 10, split); c.fillStyle = tone(main, 1.25, 40); for (let y = 0; y < split; y += 9) c.fillRect(X(0) - 3, y, 6, 4);
      c.fillStyle = trim; c.fillRect(0, Y(1.42), cw, 30); c.fillRect(0, Y(1.42) + 42, cw, 10);
    }
    if (print === 'jumper') {      // a sailor's: a square flap down the back and a V in front, both edged with three white lines
      const flap = (g, col) => { c.fillStyle = col; for (const o of [Math.PI, -Math.PI]) { const w = 0.98 - g * 1.1; c.fillRect(X(o - w), 0, X(o + w) - X(o - w), Y(1.42 + g)); } for (const q of [-1, 1]) { c.beginPath(); c.moveTo(X(0), Y(1.36 + g * 1.5)); c.lineTo(X(q * (1.25 - g * 1.1)), Y(1.6)); c.lineTo(X(q * 2.3), Y(1.6)); c.lineTo(X(q * 2.3), 0); c.lineTo(X(0), 0); c.fill(); } };
      flap(0, trim); for (const g of [0.014, 0.032, 0.05]) { flap(g, '#ffffff'); flap(g + 0.007, trim); }
      c.fillStyle = main; c.beginPath(); c.moveTo(X(0), Y(1.5)); c.lineTo(X(0.42), 0); c.lineTo(X(-0.42), 0); c.fill();
    }
    if (print === 'hivis') {       // deck crew: silver bands round the chest and over both shoulders, edged in navy
      const band = (x, y, w, h) => { c.fillStyle = trim; c.fillRect(x - 5, y - 5, w + 10, h + 10); c.fillStyle = W.alt2; c.fillRect(x, y, w, h); };
      for (const o of [0, Math.PI, -Math.PI]) for (const q of [-1, 1]) band(X(o + q * 0.6) - 13, 0, 26, Y(1.25));
      for (const y of [1.27, 1.12]) band(-20, Y(y), cw + 40, 26);
    }
    if (print === 'apron') {       // a bib apron: neck straps, a pocket, and strings tied round the back
      const A = W.alt2, tie = tone(A, 0.82); c.fillStyle = A; c.fillRect(0, Y(1.17) - 9, cw, 18);
      for (const q of [-1, 1]) { c.beginPath(); c.moveTo(X(q * 0.5), Y(1.44)); c.lineTo(X(q * 0.36), Y(1.44)); c.lineTo(X(q * 0.62), 0); c.lineTo(X(q * 0.8), 0); c.fill(); }
      c.beginPath(); c.moveTo(X(-0.5), Y(1.45)); c.lineTo(X(0.5), Y(1.45)); c.lineTo(X(0.62), Y(1.3)); c.lineTo(X(1.15), Y(1.17)); c.lineTo(X(1.2), split); c.lineTo(X(-1.2), split); c.lineTo(X(-1.15), Y(1.17)); c.lineTo(X(-0.62), Y(1.3)); c.fill();
      stitch([[X(-0.47), Y(1.435)], [X(0.47), Y(1.435)]], 0, tie, 3); c.strokeStyle = tie; c.lineWidth = 4; c.strokeRect(X(-0.42), Y(1.16), X(0.42) - X(-0.42), 74);
      c.fillStyle = main; c.font = '900 46px "Arial Narrow", "Helvetica Neue", Helvetica, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CHOW', X(0), Y(1.33));
      for (const o of [Math.PI, -Math.PI]) for (const q of [-1, 1]) { c.fillStyle = A; c.beginPath(); c.ellipse(X(o) + q * 24, Y(1.17), 26, 13, q * 0.5, 0, TAU); c.fill(); c.fillRect(X(o) + q * 12 - 5, Y(1.17), 10, 70); }
    }
    if (print === 'check') { c.fillStyle = trim; for (let y = 0; y < split; y += 64) for (let x = (y / 64 % 2) * 64; x < cw; x += 128) c.fillRect(x, y, 64, 64); }
  };
  c.fillStyle = top === 'tank' && W.under ? W.under : d.skin; c.fillRect(0, 0, cw, split);
  c.save(); c.beginPath(); c.rect(0, 0, cw, split); c.clip();
  const panels = [[0, TANK.front], [Math.PI, TANK.back], [-Math.PI, TANK.back]];
  if (top === 'sailor') { c.fillStyle = main; c.fillRect(0, 0, cw, split); c.fillStyle = trim; for (let y = Y(1.64); y < split; y += 26) c.fillRect(0, y, cw, 12); }
  if (top === 'tee' || top === 'hoodie') {
    c.fillStyle = main; c.fillRect(0, Y(1.63), cw, split); c.fillStyle = trim; c.fillRect(0, Y(1.645), cw, 9);
    c.save(); c.beginPath(); c.rect(0, Y(1.63), cw, split); c.clip(); pattern(); c.restore();
    if (top === 'tee') { stitch(hline(Y(1.645) + 16), 0); stitch(hline(Y(1.645) + 21), 0); }
  } else {
    // Tank: wrap hem, then scoop out neck and armholes. Drawn once for the front and twice for the back, across the seam.
    const shape = (o, neck) => { const L = tankLine(o, neck); c.beginPath(); c.moveTo(X(L[0][0]), split + 9); L.forEach(([a, y]) => c.lineTo(X(a), Y(y))); c.lineTo(X(L[L.length - 1][0]), split + 9); c.closePath(); };
    for (const [o, neck] of panels) { shape(o, neck); c.fillStyle = main; c.fill(); c.strokeStyle = trim; c.lineWidth = 15; c.lineJoin = 'round'; c.stroke(); }
    c.fillStyle = main; for (const [o, neck] of panels) { c.save(); shape(o, neck); c.clip(); c.fillRect(X(o - 1.62), Y(1.35), X(o + 1.62) - X(o - 1.62), split); c.restore(); }
    // Twin-needle stitching just inside the binding.
    for (const [o, neck] of panels) { c.save(); shape(o, neck); c.clip(); pattern(); c.restore(); c.save(); shape(o, neck); c.strokeStyle = trim; c.lineWidth = 15; c.lineJoin = 'round'; c.stroke(); c.restore(); }
    for (const [o, neck] of panels) { c.save(); shape(o, neck); c.clip(); const q = tankLine(o, neck).map(([a, y]) => [X(a), Y(y)]); stitch(q, 13); stitch(q, 18); c.restore(); }
  }
  if (W.tuck && top === 'tank') for (const s of [-1, 1]) {
    c.fillStyle = main; c.beginPath(); [[Math.PI - 0.8, 1.5], [Math.PI - 0.86, 1.642], [0.86, 1.642], [0.8, 1.5], ...strapLines()[1].filter(([, y]) => y > 1.5)].forEach(([a, y], i) => c[i ? 'lineTo' : 'moveTo'](X(s * a), Y(y))); c.fill();
  }
  // Side panels, soft folds (under the arms, and where the jersey bunches above the waistband), hem.
  if (top !== 'sailor' && jersey) for (const a of [-Math.PI / 2, Math.PI / 2]) {
    c.fillStyle = trim; c.beginPath(); c.moveTo(X(a) - 13, Y(1.35)); c.lineTo(X(a) + 13, Y(1.35)); c.lineTo(X(a) + 40, split); c.lineTo(X(a) - 40, split); c.fill();
    for (const s of [-1, 1]) stitch([[X(a) + s * 13, Y(1.35)], [X(a) + s * 40, split]], s * 5, tone(main, 0.62), 1.8);
  }
  if (top !== 'sailor') {
    for (const s of [-1, 1]) for (const [da, y2, bend] of [[0.12, 1.18, 0.1], [0.3, 1.24, 0.12], [0.5, 1.3, 0.1]]) for (const side of [-1, 1]) {
      const a0 = s * Math.PI / 2 + side * 0.06;     // fan out from the armpit, to the front and to the back
      fold([[X(a0), Y(1.38)], [X(a0 + side * (da * 0.6 + bend)), Y((1.38 + y2) / 2)], [X(a0 + side * da * 1.6), Y(y2)]], 12, 0.9);
    }
    c.save(); soft(14); const g = c.createLinearGradient(0, Y(1.1), 0, split); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.7, 'rgba(20,10,30,0.16)'); g.addColorStop(1, 'rgba(20,10,30,0.3)'); c.fillStyle = g; c.fillRect(0, Y(1.1), cw, split - Y(1.1)); c.restore();
    for (let i = 0; i < 14; i++) { const a = -Math.PI + (i + 0.5) / 14 * TAU + Math.sin(i * 2.3) * 0.12, h = 0.06 + 0.04 * hash(i + 40); fold([[X(a), split - 4], [X(a + 0.04 * Math.sin(i)), Y(0.96 + h * 0.6)], [X(a + 0.07 * Math.sin(i * 1.7)), Y(0.96 + h + 0.04)]], 14, 0.8); }
  }
  if (jersey) { c.fillStyle = trim; c.fillRect(0, split - 20, cw, 9); }
  // Number and wordmark: tackle twill, with an outline, a stitched edge and a soft drop shadow so they read at a glance.
  const edge = trim === '#ffffff' || trim === '#f5f1e6' ? '#0d1226' : trim, font = (size) => `900 ${size}px "Arial Narrow", "Helvetica Neue", Helvetica, Arial, sans-serif`;
  const glyphs = (t, cx, cy, size, wmax, R) => {       // place characters along an arc of radius R (0 = straight), squeezed to fit wmax
    c.font = font(size); const gap = size > 60 ? size * 0.01 : size * 0.06, ws = [...t].map((g) => c.measureText(g).width + gap), tot = ws.reduce((a, b) => a + b, 0) - gap, k = Math.min(1, wmax / tot);
    let at = -tot * k / 2; return [...t].map((g, i) => { const w = ws[i] * k, mid = at + (w - gap * k) / 2; at += w; const th = R ? mid / R : 0; return { g, k, x: R ? cx + Math.sin(th) * R : cx + mid, y: R ? cy + R - Math.cos(th) * R : cy, th }; });
  };
  const word = (t, a, y, size, wmax, R = 0) => {
    const list = glyphs(t, X(a), Y(y), size, wmax, R);
    const each = (fn) => list.forEach((q) => { c.save(); c.translate(q.x, q.y); c.rotate(q.th); c.scale(q.k, 1); fn(q.g); c.restore(); });
    c.font = font(size); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.miterLimit = 2;
    const big = size > 60, out = size * (big ? 0.22 : 0.26);
    c.save(); c.shadowColor = 'rgba(10,6,20,0.3)'; c.shadowBlur = size * 0.025; c.shadowOffsetY = size * 0.025; c.lineWidth = out + (big ? size * 0.05 : 0); c.strokeStyle = edge; each((g) => c.strokeText(g, 0, 0)); c.restore();
    // Stitches round the outer edge: a dashed stroke a little wider than the outline, mostly painted over by it.
    if (big) { c.save(); c.setLineDash([size * 0.035, size * 0.025]); c.lineWidth = out + size * 0.05; c.strokeStyle = tone(main, 1.25, 30); each((g) => c.strokeText(g, 0, 0)); c.restore(); }
    c.lineWidth = out; c.strokeStyle = edge; each((g) => c.strokeText(g, 0, 0));
    c.fillStyle = crew.text; each((g) => c.fillText(g, 0, 0));
  };
  const plate = top === 'sailor' && jersey;
  if (plate) { c.fillStyle = main; for (const a of [0, Math.PI, -Math.PI]) { c.beginPath(); c.roundRect(X(a) - 118, Y(1.49), 236, split, 26); c.fill(); } }
  if (d.street) {
    const art = d.street.art; c.fillStyle = trim;
    if (art === 1) for (let y = 1.4; y > 1.05; y -= 0.09) c.fillRect(0, Y(y), cw, 22);
    if (art === 2) { c.beginPath(); c.arc(X(0), Y(1.36), 62, 0, TAU); c.fill(); }
    if (art === 0) { c.beginPath(); c.moveTo(X(0) - 70, Y(1.28)); c.lineTo(X(0), Y(1.44)); c.lineTo(X(0) + 70, Y(1.28)); c.fill(); }
    c.restore(); c.save();
  } else if (jersey || W.num) {       // jersey numbers, on any garment that wants them
    // A name or wordmark across the chest, the number below it, and the player's name across the back.
    if (W.num !== 'back') word((W.name || W.logo || crew.team?.name || crew.name).toUpperCase().replace('THE ', ''), 0, W.name ? 1.46 : 1.43, W.name ? 46 : 36, 235, 360);
    for (const a of W.num === 'back' ? [Math.PI, -Math.PI] : [0, Math.PI, -Math.PI]) word(String(d.num), a, a ? 1.33 : 1.27, a ? 190 : 150, 210);
    for (const a of [Math.PI, -Math.PI]) word(d.name.toUpperCase(), a, 1.49, 34, 235, 420);
  } else if (W.logo) {       // graphic tee: a chest print, and a small tag across the shoulders at the back
    const g = W.graphic || 'circle', gc = W.alt2 || trim, cx = X(0), cy = Y(1.4);
    c.fillStyle = gc; c.strokeStyle = edge; c.lineWidth = 8;
    if (g === 'circle') { c.beginPath(); c.arc(cx, cy, 78, 0, TAU); c.fill(); c.stroke(); }
    if (g === 'star') { c.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, q = k % 2 ? 40 : 92; c.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } c.closePath(); c.fill(); c.stroke(); }
    if (g === 'box') { c.fillRect(cx - 120, cy - 34, 240, 68); c.strokeRect(cx - 120, cy - 34, 240, 68); }
    if (g === 'drip') { c.beginPath(); c.moveTo(cx - 110, cy - 40); c.lineTo(cx + 110, cy - 40); for (let k = 0; k <= 8; k++) { const x = cx + 110 - k * 27.5; c.lineTo(x, cy + 20 + (k % 2 ? 30 + 20 * hash(k) : 0)); } c.closePath(); c.fill(); c.stroke(); }
    const ink = W.logoInk || main;
    const list = glyphs(W.logo, cx, cy, g === 'box' ? 44 : 40, g === 'circle' ? 128 : 210, 0);
    c.font = font(g === 'box' ? 44 : 40); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink;
    list.forEach((q) => { c.save(); c.translate(q.x, q.y); c.scale(q.k, 1); c.fillText(q.g, 0, 0); c.restore(); });
    if (!d.fit.gear.includes('sling')) for (const a of [Math.PI, -Math.PI]) { const l2 = glyphs(W.logo, X(a), Y(1.55), 26, 140, 0); c.fillStyle = gc; c.font = font(26); l2.forEach((q) => { c.save(); c.translate(q.x, q.y); c.scale(q.k, 1); c.fillText(q.g, 0, 0); c.restore(); }); }
  }
  if (W.hem) { c.fillStyle = trim; c.fillRect(0, Y(W.hem) - 13, cw, 13); stitch(hline(Y(W.hem) - 18), 0); }       // cut short: the hem band goes where the cloth ends
  if (W.crop) { c.fillStyle = d.skin; c.fillRect(0, Y(1.27), cw, split - Y(1.27)); c.fillStyle = trim; c.fillRect(0, Y(1.27) - 12, cw, 12); }
  c.restore();

  // Knit-rib strip for the binding tubes: alternating light and dark wales.
  c.fillStyle = trim; c.fillRect(0, split, cw, ch * 0.02); c.fillStyle = tone(trim, 0.7); for (let x = 0; x < cw; x += 4) c.fillRect(x, split, 2, ch * 0.02);

  const SM = W.bottom || main, ST = W.balt || trim, bp = W.bprint || 'mesh', sseam = tone(SM, 0.58); fm = SM;
  if (!d.street && d.fit.short < 0.3) {       // joggers or track pants: full-length panels
    c.fillStyle = SM; c.fillRect(0, ch * 0.62, cw, ch * 0.38);
    if (bp === 'camo') { c.save(); c.beginPath(); c.rect(0, ch * 0.62, cw, ch * 0.38); c.clip(); for (let i = 0; i < 60; i++) { c.fillStyle = [tone(SM, 0.7), ST, tone(ST, 0.75)][i % 3]; c.beginPath(); c.ellipse(hash(i + 3) * cw, ch * 0.62 + hash(i * 2.3) * ch * 0.38, 30 + 30 * hash(i * 5.1), 18 + 14 * hash(i * 1.9), hash(i) * 3, 0, TAU); c.fill(); } c.restore(); }
    if (bp === 'pin') { c.fillStyle = ST; for (let i = 0; i < 14; i++) c.fillRect((i + 0.5) * cw / 14 - 3, ch * 0.62, 6, ch * 0.38); }
    if (bp === 'track') { c.fillStyle = ST; for (const o of [-16, 8]) c.fillRect(cw * 0.25 + o - 4, ch * 0.62, 12, ch * 0.38); }
    c.strokeStyle = sseam; c.lineWidth = 4; for (const u of bp === 'track' ? [0.75] : [0.25, 0.75]) {        // side seams only: a line down the front reads as a panel
      c.beginPath(); c.moveTo(cw * u, ch * 0.66); c.lineTo(cw * u, ch); c.stroke(); }
    // Folds, laid out like the shorts' (u = 0.5 front, 0.25 outer seam, 0.75 inseam, 0 and 1 back): pulled from the crotch and
    // hip, pinched at the front and back of the knee, slack down the shin, and stacked over the shoe.
    const lo = Math.min(0.5, d.fit.short - 0.01), PV = (y) => ch - (y - lo) / (1.08 - lo) * 0.38 * ch, PU = (u) => cw * u, hem = d.fit.short;
    const crease = (list) => { for (const [u0, y0, u1, y1, w, k = 0.8, bow = 0.012] of list) fold([[PU(u0), PV(y0)], [PU((u0 + u1) / 2 + bow), PV((y0 + y1) / 2 - 0.012)], [PU(u1), PV(y1)]], w, k); };
    crease([[0.74, 0.85, 0.56, 0.74, 13], [0.78, 0.82, 0.6, 0.67, 12], [0.76, 0.84, 0.93, 0.74, 13], [0.3, 0.86, 0.42, 0.7, 11, 0.7], [0.22, 0.84, 0.1, 0.69, 11, 0.7],
      [0.36, 0.56, 0.52, 0.525, 11], [0.66, 0.55, 0.5, 0.505, 10], [0.38, 0.47, 0.54, 0.44, 9, 0.7],
      [-0.1, 0.54, 0.09, 0.515, 12], [0.9, 0.54, 1.09, 0.515, 12], [-0.08, 0.485, 0.07, 0.5, 11], [0.92, 0.485, 1.07, 0.5, 11],
      [0.4, 0.4, 0.55, 0.3, 10, 0.7], [0.64, 0.36, 0.52, 0.26, 10, 0.7], [0.16, 0.38, 0.04, 0.27, 10, 0.7]]);
    for (let i = 0; i < 9; i++) { const u = i / 9 + 0.05 * hash(i + 60), y = hem + 0.035 + 0.075 * hash(i * 2.9 + 60); crease([[u - 0.07, y - 0.008, u + 0.07, y + 0.01, 9, 0.85, 0]]); }
    c.fillStyle = W.belt || tone(SM, 0.8); c.fillRect(0, ch * 0.62, cw, ch * 0.03);
    return;
  }
  if (d.street) {       // civilians: plain trousers
    c.fillStyle = d.street.pants; c.fillRect(0, ch * 0.62, cw, ch * 0.38); c.strokeStyle = tone(d.street.pants, 0.72); c.lineWidth = 6;
    for (const u of [0.25, 0.75]) { c.beginPath(); c.moveTo(cw * u, ch * 0.62); c.lineTo(cw * u, ch); c.stroke(); }
    return;
  }
  // Shorts. On the legs u = 0.5 is the front, 0.25 the outer seam, 0.75 the inseam, 0 and 1 the back; on the hips u runs 0 (back) to 0.5 (front).
  const base = Math.min(0.5, d.fit.short - 0.01);
  const V = (y) => ch - (y - base) / (1.08 - base) * 0.38 * ch, hemY = V(d.fit.short), U = (u) => cw * u;
  c.save(); c.beginPath(); c.rect(0, ch * 0.62, cw, ch * 0.38); c.clip();
  c.fillStyle = SM; c.fillRect(0, ch * 0.62, cw, ch * 0.38);
  if (bp === 'camo') for (let i = 0; i < 70; i++) { c.fillStyle = [tone(SM, 0.7), ST, tone(ST, 0.72)][i % 3]; c.beginPath(); c.ellipse(hash(i + 9) * cw, ch * 0.62 + hash(i * 2.7) * ch * 0.38, 34 + 34 * hash(i * 5.3), 20 + 16 * hash(i * 1.3), hash(i * 4) * 3, 0, TAU); c.fill(); }
  if (bp === 'denim') { c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 2; for (let x = -ch; x < cw; x += 6) { c.beginPath(); c.moveTo(x, ch); c.lineTo(x + ch * 0.38, ch * 0.62); c.stroke(); } }
  if (bp === 'plaid') { c.globalAlpha = 0.45; c.fillStyle = ST; for (let x = 0; x < cw; x += 90) c.fillRect(x, ch * 0.62, 34, ch * 0.38); for (let y = ch * 0.62; y < ch; y += 90) c.fillRect(0, y, cw, 34); c.globalAlpha = 1; }
  if (bp === 'checks') { c.globalAlpha = 0.6; c.fillStyle = ST; for (let x = 0; x < cw; x += 44) c.fillRect(x, ch * 0.62, 20, ch * 0.38); for (let y = ch * 0.62; y < ch; y += 44) c.fillRect(0, y, cw, 20); c.globalAlpha = 1; }      // cook's trousers
  if (bp === 'pin' && d.fit.short >= 0.3) { c.fillStyle = ST; for (let i = 0; i < 14; i++) c.fillRect((i + 0.5) * cw / 14 - 3, ch * 0.62, 6, ch * 0.38); }
  if (bp === 'board') { c.fillStyle = ST; for (let i = 0; i < 90; i++) { const x = hash(i + 21) * cw, y = ch * 0.62 + hash(i * 3.3 + 1) * ch * 0.38; c.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; c.ellipse(x + Math.cos(a) * 13, y + Math.sin(a) * 13, 11, 6, a, 0, TAU); } c.fill(); } }
  // Folds first, so stripes and stitching sit on top. Crotch: diagonals from the inseam; knees: soft creases above the hem; long drapes between.
  for (const [u0, y0, u1, y1] of [[0.74, 0.9, 0.62, 0.8], [0.79, 0.9, 0.68, 0.83], [0.76, 0.89, 0.9, 0.81]]) fold([[U(u0), V(y0)], [U((u0 + u1) / 2 + 0.01), V((y0 + y1) / 2)], [U(u1), V(y1)]], 13);
  if (bp !== 'cab') for (const [u, dy, w] of [[0.5, 46, 0.1], [0.46, 72, 0.07], [0.0, 52, 0.08], [1.0, 52, 0.08], [0.03, 84, 0.05], [0.97, 84, 0.05]]) fold([[U(u - w), hemY - dy + 6], [U(u), hemY - dy - 6], [U(u + w), hemY - dy + 4]], 10, 0.9);
  for (const u of [0.42, 0.56, 0.08, 0.93]) fold([[U(u), V(0.84)], [U(u + 0.02), (V(0.84) + hemY) / 2], [U(u - 0.015), hemY - 40]], 11, 0.75);
  // Side stripe with piping stitches (mesh hoop shorts and track shorts only).
  if (bp === 'mesh' || bp === 'track') {
  c.fillStyle = ST; c.beginPath(); c.moveTo(U(0.25) - 20, ch * 0.62); c.lineTo(U(0.25) + 20, ch * 0.62); c.lineTo(U(0.25) + 62, ch); c.lineTo(U(0.25) - 62, ch); c.fill();
  for (const s of [-1, 1]) stitch([[U(0.25) + s * 20, V(1.03)], [U(0.25) + s * 62, ch]], -s * 5, sseam, 1.8);
  }
  if (bp === 'cab') for (const side of [-1, 1]) {      // spikes either side of the seam, sweeping up from the cuff
    const x = (u) => U(0.25 + side * u);
    c.fillStyle = main; c.fillRect(x(0) - 21, ch * 0.62, 42, ch * 0.38); c.fillStyle = ST; c.beginPath(); c.moveTo(x(0.012), V(1.03)); c.lineTo(x(0.16), hemY - 28); c.lineTo(x(0.05), hemY); c.fill();
    c.strokeStyle = W.alt2; c.lineWidth = 7; c.beginPath(); c.moveTo(x(0.055), V(0.94)); c.lineTo(x(0.16), hemY - 28); c.stroke();
  }
  if (bp === 'cargo') for (const u of [0.22, 0.78]) { c.fillStyle = tone(SM, 0.85); c.fillRect(U(u) - 55, hemY - 190, 110, 120); c.strokeStyle = sseam; c.lineWidth = 4; c.strokeRect(U(u) - 55, hemY - 190, 110, 120); c.fillStyle = tone(SM, 0.75); c.fillRect(U(u) - 58, hemY - 200, 116, 28); stitch([[U(u) - 50, hemY - 75], [U(u) + 50, hemY - 75]], 0, sseam, 1.8); }
  // Hem: a turned-up double layer with a trim stripe and twin-needle stitching.
  if (bp === 'denim') { c.fillStyle = '#e8e2d4'; for (let x = 0; x < cw; x += 5) c.fillRect(x, hemY - 10 - 14 * hash(x), 2, 14 + 14 * hash(x)); }
  else { c.fillStyle = tone(SM, 0.9); c.fillRect(0, hemY - 30, cw, 30); }
  if (bp === 'mesh') { c.fillStyle = ST; c.fillRect(0, hemY - 22, cw, 11); }
  if (bp === 'cab') { c.fillStyle = main; c.fillRect(0, hemY - 26, cw, 15); }
  stitch(hline(hemY - 30), 0, sseam); stitch(hline(hemY - 35), 0, sseam);
  c.fillStyle = tone(SM, 0.62); c.fillRect(0, hemY - 3, cw, 3);
  // Waistband: a darker elastic band with a trim line, stitched below; a drawcord at the front.
  const beltY = V(1.068); c.fillStyle = bp === 'denim' || bp === 'cargo' ? tone(SM, 0.8) : tone(SM, 0.78); c.fillRect(0, beltY, cw, V(1.03) - beltY);
  c.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = beltY + 4; y < V(1.03); y += 7) c.fillRect(0, y, cw, 2);
  if (bp === 'mesh' || bp === 'track') { c.fillStyle = ST; c.fillRect(0, V(1.035), cw, 6); }
  if (bp === 'cab') { const h = (V(1.032) - beltY - 6) / 2, w = cw / 2 / 22; c.fillStyle = W.alt2; c.fillRect(0, beltY, cw, V(1.03) - beltY); c.fillStyle = ST; for (let i = 0; i < 44; i++) c.fillRect(i * w, beltY + 3 + (i % 2) * h, w, h); c.fillRect(0, beltY, cw, 3); c.fillRect(0, V(1.032) - 3, cw, 5); }
  stitch(hline(V(1.03) + 5), 0, sseam); stitch(hline(V(1.03) + 10), 0, sseam);
  c.strokeStyle = ST; c.lineWidth = 5; c.lineCap = 'round';
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(U(0.5 + s * 0.012), V(1.048)); c.quadraticCurveTo(U(0.5 + s * 0.02), V(1.02), U(0.5 + s * 0.016), V(0.99)); c.stroke(); c.fillStyle = edge; c.fillRect(U(0.5 + s * 0.016) - 4, V(0.99), 8, 12); }
  c.restore();
}
