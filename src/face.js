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
  let k = 0.011 * F.brow * two(0.03, 0.033, 0.026, 0.01) + 0.004 * g(0, 0.03, 0.012, 0.012) - 0.016 * two(0.033, 0.012, 0.017, 0.013) + 0.009 * two(0.054, -0.013, 0.02, 0.014);
  k -= 0.004 * two(0.072, 0.04, 0.012, 0.022) + 0.003 * two(0.06, -0.06, 0.014, 0.02);        // temples, under the cheekbones
  k += F.nose * (0.019 * g(0, 0.004, 0.009, 0.022) + 0.03 * g(0, -0.021, 0.0115 * F.nw, 0.0135)) + 0.013 * F.nose * two(0.014 * F.nw, -0.027, 0.0085 * F.nw, 0.0085);
  k += 0.007 * g(0, -0.056, 0.032, 0.02) + F.lip * (0.006 * g(0, -0.0495, 0.021, 0.0052) + 0.0068 * g(0, -0.063, 0.018, 0.0056)) - 0.004 * g(0, -0.0565, 0.022, 0.0028);
  k += 0.013 * F.chin * g(0, -0.098, 0.024, 0.015) - 0.005 * g(0, -0.079, 0.022, 0.006);
  z += k * Math.min(1, front * 1.6);
  return [x, y, z];
}

// How much beard grows at face point (x, y), 0 to 1. Beards are built as a shell in body.js.
export function beardAt(B, x, y) {
  const ax = Math.abs(x), mouth = Math.max(0, 1 - ((x / 0.03) ** 2 + ((y + 0.058) / 0.0115) ** 2)) ** 0.5;
  const stache = smooth(0.034, 0.024, ax) * smooth(-0.033, -0.038, y) * smooth(-0.054, -0.047, y);
  let m = 0;
  const cheek = -0.046 + Math.max(0, Math.min(1, (ax - 0.03) / 0.05)) * 0.062;        // sideburn down to the mouth corner
  if (B === 'full' || B === 'big') m = smooth(cheek + 0.005, cheek - 0.007, y) * smooth(0.098, 0.088, ax);
  if (B === 'goatee') m = smooth(0.036, 0.028, ax) * smooth(-0.052, -0.06, y);
  if (B === 'chin') m = smooth(0.024, 0.017, ax) * smooth(-0.07, -0.078, y);
  if (B === 'stache' || B === 'full' || B === 'big' || B === 'goatee') m = Math.max(m, stache);
  return Math.max(0, m * (1 - smooth(0.2, 0.6, mouth)));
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

export function paintFace(c, cw, ch, d, crew, mood) {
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
  c.fillStyle = dark; c.fillRect(0, Y(-0.106), cw, ch);
  for (const s of [-1, 1]) {
    fill(flip([[0.074, -0.01], [0.05, -0.034], [0.042, -0.062], [0.058, -0.078], [0.076, -0.05]], s), mid, 0.6);
    fill(flip([[0.012, 0.022], [0.03, 0.03], [0.054, 0.02], [0.05, 0.002], [0.032, -0.003], [0.015, 0.004]], s), mid);
  }
  // Hairline stubble so cuts fade into skin instead of ending like a helmet.
  if (d.hair !== 'bald') { c.fillStyle = d.hairCol; for (let i = 0; i < 2600; i++) { const u = hash(i), q = Math.abs(u - 0.5) * 2, base = q < 0.42 ? 0.07 : q < 0.62 ? 0.012 : -0.045, v = hash(i + 5000) ** 2 * 0.04; if (q > 0.4 || v < 0.008) { c.globalAlpha = 0.55 * (1 - v / 0.04); c.fillRect(u * cw, Y(base - v), 2.4, 2.4); } } c.globalAlpha = 1; }

  // Beards sit under the mouth.
  const hc = d.hairCol, B = F.beard;
  const jawline = [[0.079, 0.012], [0.07, -0.02], [0.056, -0.04], [0.04, -0.038], [0.024, -0.036], [0, -0.0385], [-0.024, -0.036], [-0.04, -0.038], [-0.056, -0.04], [-0.07, -0.02], [-0.079, 0.012], [-0.074, -0.06], [-0.05, -0.1], [0, -0.117], [0.05, -0.1], [0.074, -0.06]];
  if (B === 'full' || B === 'big') { fill(jawline, hc); c.fillStyle = hc; c.fillRect(0, Y(-0.108), cw, ch); }
  if (B === 'stubble') { c.fillStyle = hc; c.save(); path(jawline); c.clip(); for (let i = 0; i < 2400; i++) { c.globalAlpha = 0.5; c.fillRect(cw * (0.15 + 0.7 * hash(i)), Y(0.02) + hash(i + 5000) * ch * 0.6, 2, 2.6); } c.restore(); }
  if (B === 'goatee') fill([[0.028, -0.04], [0, -0.0385], [-0.028, -0.04], [-0.033, -0.065], [-0.026, -0.1], [0, -0.112], [0.026, -0.1], [0.033, -0.065]], hc);
  if (B === 'chin') fill([[0.02, -0.078], [0, -0.074], [-0.02, -0.078], [-0.022, -0.1], [0, -0.113], [0.022, -0.1]], hc);

  // Brows and eyes carry most of the expression.
  const brow = { cool: [0.0365, 0.04], grit: [0.0275, 0.043], hype: [0.047, 0.047], shock: [0.055, 0.053] }[mood], open = F.eye * { cool: 0.72, grit: 0.68, hype: 1, shock: 1.45 }[mood];
  for (const s of [-1, 1]) {
    const cock = mood === 'cool' && s > 0 ? 0.0045 : 0, t = 0.0068 * F.brow, [b0, b1] = brow;
    fill(flip([[0.013, b0 + cock], [0.032, b1 + 0.004 + cock], [0.056, b1 - 0.006 + cock], [0.054, b1 - 0.0095 + cock], [0.032, b1 - t + 0.001 + cock], [0.014, b0 - t * 1.25 + cock]], s), d.hair === 'bald' ? ink : hc);
    const up = 0.0098 * open, dn = -0.0066 * Math.sqrt(open), eye = (q) => flip(big(q, 0.036, 0.0125, 1.18), s), lid = eye([[0.0175, 0.0095], [0.027, 0.0115 + up * 0.9], [0.0365, 0.0125 + up], [0.0495, 0.0145]]), low = eye([[0.0495, 0.0145], [0.037, 0.0115 + dn], [0.026, 0.0105 + dn * 0.8], [0.0175, 0.0095]]);
    c.save(); path([...lid, ...low.slice(1, 3)]); c.fillStyle = '#efe6da'; c.fill(); c.clip(); c.fillStyle = 'rgba(60,30,20,0.28)'; c.fillRect(0, Y(0.0125 + up * 0.5), cw, ch * 0.02);
    const ex = s * 0.0345 + (mood === 'cool' ? 0.0018 : 0), ey = 0.0128, er = (mood === 'shock' ? 0.0062 : 0.0092) * px;
    c.fillStyle = '#3a2013'; c.beginPath(); c.ellipse(X(ex, ey), Y(ey), er * 1.25, er, 0, 0, TAU); c.fill();
    c.fillStyle = '#0c0708'; c.beginPath(); c.ellipse(X(ex, ey), Y(ey), er * 0.7, er * 0.56, 0, 0, TAU); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(X(ex + 0.0022, ey), Y(ey + 0.0026), er * 0.3, 0, TAU); c.fill();
    c.restore();
    line(lid, d.body.fem ? 0.0042 : 0.0034); line(low, 0.0013, ink, 0.65);
    if (d.body.fem) line(eye([[0.047, 0.0155], [0.0535, 0.0205]]), 0.003);
    line(eye([[0.021, 0.0165 + up * 0.7], [0.035, 0.0185 + up], [0.049, 0.0175 + up * 0.35]]), 0.0015, dark);
    if (mood === 'grit') line(flip([[0.007, 0.03], [0.0085, 0.018]], s), 0.0022, dark);
    // Nose wings and smile lines.
    fill(flip([[0.0045, -0.0335], [0.0125 * F.nw, -0.0315], [0.0125 * F.nw, -0.0355], [0.006, -0.037]], s), '#2a1411', 0.9);
    line(flip([[0.0175 * F.nw, -0.02], [0.0215 * F.nw, -0.0275], [0.0185 * F.nw, -0.0345]], s), 0.0017, dark);
    if (mood !== 'shock') line(flip([[0.026, -0.031], [0.034, -0.045], [0.0345, -0.058]], s), 0.0016, dark, mood === 'cool' ? 0.6 : 1);
  }

  const M = (q) => big(q, 0, -0.058, mood === 'cool' ? 1.15 : 1.28);
  const lip = tone(S, d.body.fem ? 0.78 : 0.72, d.body.fem ? 46 : 22), inside = '#3a0f14';
  if (mood === 'cool') {          // closed, one corner up
    fill(M([[-0.024, -0.057], [-0.009, -0.0495], [0, -0.0512], [0.009, -0.0495], [0.027, -0.0535], [0.012, -0.0655 - 0.002 * F.lip], [-0.01, -0.0665 - 0.002 * F.lip]]), lip);
    line(M([[-0.0265, -0.0585], [-0.01, -0.0572], [0.008, -0.0575], [0.024, -0.054], [0.031, -0.049]]), 0.0027);
  } else if (mood === 'grit') {
    fill(M([[-0.031, -0.048], [0, -0.0465], [0.031, -0.048], [0.029, -0.068], [0, -0.0715], [-0.029, -0.068]]), lip);
    fill(M([[-0.0275, -0.0505], [0, -0.0495], [0.0275, -0.0505], [0.0255, -0.0655], [0, -0.0675], [-0.0255, -0.0655]]), '#fffdf4');
    line(M([[-0.0265, -0.0585], [0, -0.059], [0.0265, -0.0585]]), 0.0016); for (let i = -3; i <= 3; i++) line(M([[i * 0.0072, -0.0505], [i * 0.0072, -0.0665]]), 0.0011, ink, 0.7);
  } else if (mood === 'hype') {
    fill(M([[-0.035, -0.0425], [0, -0.047], [0.035, -0.0425], [0.025, -0.072], [0, -0.083], [-0.025, -0.072]]), lip);
    c.save(); path(M([[-0.031, -0.0455], [0, -0.0498], [0.031, -0.0455], [0.022, -0.069], [0, -0.0785], [-0.022, -0.069]])); c.fillStyle = inside; c.fill(); c.clip();
    fill(M([[-0.034, -0.04], [0, -0.044], [0.034, -0.04], [0.028, -0.055], [0, -0.0585], [-0.028, -0.055]]), '#fffdf4'); fill(M([[-0.014, -0.071], [0, -0.067], [0.014, -0.071], [0, -0.085]]), '#d8565c'); c.restore();
  } else fill(M([[-0.011, -0.055], [0, -0.0475], [0.011, -0.055], [0.01, -0.07], [0, -0.0765], [-0.01, -0.07]]), inside);

  if (B === 'stache' || B === 'full' || B === 'big' || B === 'goatee') { const t = B === 'big' ? 0.012 : 0.009; fill([[0, -0.0395], [0.018, -0.0385], [0.034, -0.05], [0.036, -0.0585], [0.02, -0.0405 - t], [0, -0.0395 - t * 0.85], [-0.02, -0.0405 - t], [-0.036, -0.0585], [-0.034, -0.05], [-0.018, -0.0385]], hc); }
  if (B === 'handlebar') for (const s of [-1, 1]) fill(flip([[0, -0.0385], [0.02, -0.0395], [0.036, -0.0475], [0.05, -0.0395], [0.053, -0.033], [0.0545, -0.043], [0.041, -0.0565], [0.02, -0.0535], [0, -0.0485]], s), hc);
  if (d.fit.gear.includes('zinc')) { c.fillStyle = '#ffffff'; path([[-0.05, -0.012], [-0.02, -0.005], [0, -0.002], [0.02, -0.005], [0.05, -0.012], [0.048, -0.021], [0.02, -0.0145], [0, -0.0135], [-0.02, -0.0145], [-0.048, -0.021]]); c.fill(); }
}

// ---------------------------------------------------------------- jersey (top 60%) and shorts (bottom 40%)
export function paintKit(c, cw, ch, d, crew) {
  const split = ch * 0.6, X = (a) => (a / TAU + 0.5) * cw, Y = (y) => (1 - (y - 0.92) / (1.68 - 0.92)) * split, top = d.fit.top;
  const main = crew.main, trim = crew.trim, dark = tone(main, 0.78);
  c.fillStyle = d.skin; c.fillRect(0, 0, cw, split);
  c.save(); c.beginPath(); c.rect(0, 0, cw, split); c.clip();
  if (top === 'sailor') { c.fillStyle = '#ffffff'; c.fillRect(0, 0, cw, split); c.fillStyle = '#1a2f5a'; for (let y = Y(1.64); y < split; y += 26) c.fillRect(0, y, cw, 12); }
  if (top === 'tee' || top === 'hoodie') { c.fillStyle = main; c.fillRect(0, Y(1.63), cw, split); c.fillStyle = trim; c.fillRect(0, Y(1.645), cw, 9); }
  else {
    // Tank: wrap hem, then scoop out neck and armholes. Drawn once for the front and once for the back seam.
    const shape = (o, neck) => {
      c.beginPath(); c.moveTo(X(o - 1.6), split + 9); c.lineTo(X(o - 1.6), Y(1.37));
      c.bezierCurveTo(X(o - 1.3), Y(1.4), X(o - 1.18), Y(1.5), X(o - 1.36), Y(1.625)); c.lineTo(X(o - 0.92), Y(1.638));
      c.bezierCurveTo(X(o - 0.62), Y(neck), X(o + 0.62), Y(neck), X(o + 0.92), Y(1.638)); c.lineTo(X(o + 1.36), Y(1.625));
      c.bezierCurveTo(X(o + 1.18), Y(1.5), X(o + 1.3), Y(1.4), X(o + 1.6), Y(1.37)); c.lineTo(X(o + 1.6), split + 9); c.closePath();
    };
    for (const [o, neck] of [[0, 1.49], [Math.PI, 1.58], [-Math.PI, 1.58]]) { shape(o, neck); c.fillStyle = main; c.fill(); c.strokeStyle = trim; c.lineWidth = 15; c.stroke(); }
    c.fillStyle = main; for (const [o, neck] of [[0, 1.49], [Math.PI, 1.58], [-Math.PI, 1.58]]) { c.save(); shape(o, neck); c.clip(); c.fillRect(X(o - 1.62), Y(1.35), X(o + 1.62) - X(o - 1.62), split); c.restore(); }
  }
  // Side panels, fold shadows, hem.
  if (top !== 'sailor' && !d.street) for (const a of [-Math.PI / 2, Math.PI / 2]) { c.fillStyle = trim; c.beginPath(); c.moveTo(X(a) - 13, Y(1.35)); c.lineTo(X(a) + 13, Y(1.35)); c.lineTo(X(a) + 40, split); c.lineTo(X(a) - 40, split); c.fill(); }
  c.strokeStyle = dark; c.lineCap = 'round';
  for (const [a, y1, y2, b] of [[-0.9, 1.33, 1.05, 0.3], [0.95, 1.3, 1.02, -0.35], [2.4, 1.35, 1.05, 0.25], [-2.3, 1.3, 1, -0.3], [0.35, 1.08, 0.96, 0.2], [-0.4, 1.06, 0.95, -0.15]]) { c.lineWidth = 7; c.beginPath(); c.moveTo(X(a), Y(y1)); c.quadraticCurveTo(X(a + b * 0.2), Y((y1 + y2) / 2), X(a + b), Y(y2)); c.stroke(); }
  c.fillStyle = trim; c.fillRect(0, split - 20, cw, 9);
  // Number and wordmark.
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const word = (t, a, y, size, wmax) => { c.font = `900 ${size}px "Arial Narrow", "Helvetica Neue", Helvetica, Arial, sans-serif`; c.lineWidth = size * 0.15; c.strokeStyle = trim === '#ffffff' || trim === '#f5f1e6' ? '#0d1226' : trim; c.strokeText(t, X(a), Y(y), wmax); c.fillStyle = crew.text; c.fillText(t, X(a), Y(y), wmax); };
  const plate = top === 'sailor';
  if (plate) { c.fillStyle = main; for (const a of [0, Math.PI, -Math.PI]) { c.beginPath(); c.roundRect(X(a) - 118, Y(1.49), 236, split, 26); c.fill(); } }
  if (d.street) {
    const art = d.street.art; c.fillStyle = trim;
    if (art === 1) for (let y = 1.4; y > 1.05; y -= 0.09) c.fillRect(0, Y(y), cw, 22);
    if (art === 2) { c.beginPath(); c.arc(X(0), Y(1.36), 62, 0, TAU); c.fill(); }
    if (art === 0) { c.beginPath(); c.moveTo(X(0) - 70, Y(1.28)); c.lineTo(X(0), Y(1.44)); c.lineTo(X(0) + 70, Y(1.28)); c.fill(); }
    c.restore(); c.save();
  } else {
  word(crew.name.toUpperCase().replace('THE ', ''), 0, 1.425, 34, 205);
  for (const a of [0, Math.PI, -Math.PI]) word(String(d.num), a, a ? 1.33 : 1.27, a ? 190 : 150, 210);
  for (const a of [Math.PI, -Math.PI]) word(d.name.toUpperCase(), a, 1.485, 32, 230);
  }
  c.restore();

  if (d.street) {       // civilians: plain trousers
    c.fillStyle = d.street.pants; c.fillRect(0, split, cw, ch - split); c.strokeStyle = tone(d.street.pants, 0.72); c.lineWidth = 8;
    for (const u of [0.25, 0.5, 0.75]) { c.beginPath(); c.moveTo(cw * u, split); c.lineTo(cw * u, ch); c.stroke(); }
    return;
  }
  // Shorts. u = 0.25 and 0.75 are the outer seams.
  c.fillStyle = main; c.fillRect(0, split, cw, ch - split);
  c.fillStyle = trim;
  for (const u of [0.25]) { c.beginPath(); c.moveTo(cw * u - 20, split); c.lineTo(cw * u + 20, split); c.lineTo(cw * u + 62, ch); c.lineTo(cw * u - 62, ch); c.fill(); }
  const V = (y) => ch - (y - 0.5) / (1.08 - 0.5) * 0.38 * ch, hemY = V(d.fit.short); c.fillRect(0, hemY - 24, cw, 13);
  const beltY = V(1.068); c.fillStyle = dark; c.fillRect(0, beltY, cw, V(1.03) - beltY); c.fillStyle = trim; c.fillRect(0, V(1.035), cw, 6);
  c.strokeStyle = dark; c.lineWidth = 7; for (const u of [0.42, 0.56, 0.08, 0.93]) { c.beginPath(); c.moveTo(cw * u, split + 90); c.quadraticCurveTo(cw * (u + 0.02), ch - 200, cw * (u - 0.015), hemY - 34); c.stroke(); }
}
