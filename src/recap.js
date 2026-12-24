// After the game: the morning paper. A front page about the winners, the player of the game in a portrait,
// three awards, the box score, and the tab the losing crew ran up.
import * as THREE from 'three';
import { PARTIES, arms } from './poses.js';
import { Baller } from './players.js';
import { SLAMS } from './dunks.js';
import { rimLight } from './body.js';

const pick = (list, seed) => list[Math.abs(seed) % list.length];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const up = (s) => esc(String(s).toUpperCase());
// Shots are measured in metres but told in feet, to the nearest whole one.
export const feet = (far) => Math.max(1, Math.round(far * 3.28084));
const m = (n) => n.toFixed(2), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Freeze the gesture at a readable beat. A clenched hand needs both finger channels.
export function victoryCamera(b) {
  const party = b.def.swag.party;
  const pose = PARTIES[party](1, 0.6);
  const fist = [-1.12, 0.37, -0.24, -1.84];
  const across = [-0.65, 0.16, 1.12, -1.85];
  const overrides = {
    drive: { ...arms([-0.4, 0.28, 0.4, -1.2], fist), lz: -0.09, ty: 0.24 },
    guns: { ...arms([-1.42, 0.08, 0.25, -0.24], across), ty: -0.35 },
    rattle: { ...arms(fist, [-1.2, 0.54, -0.25, -1.65]), lz: -0.07 },
    marco: { ...arms([-0.3, 0.4, 0.3, -1.2], across), hy: 0.52, rc: 1 },
    up: { ...arms([-1.35, 0.35, 0, -1.66], [-1.22, 0.55, -0.2, -1.65]), hx: -0.12 },
    whistle: { ...arms([-1.48, 0.08, 0, -0.2], across), ty: -0.3 },
    horn: { ...arms(across, fist), hx: -0.09, lz: 0.08, ty: -0.14 },
    wave: { ...arms(fist, [0.25, 0.68, 1, -1.6]), lc: 1, lz: -0.12 },
    gate: { ...arms(across, [-1.4, 0.32, 0, -1.6]), rc: 1, ri: 0 },
    taxi: { ...arms(across, [-1.23, 0.46, 0, -1.8]), rc: 1, ri: 0 },
    lock: { ...arms(across, [-0.43, 0.12, 1.22, -1.84]), rwy: 0, hx: -0.08 },
  };
  const T = { ...b.pose, lc: 0.5, rc: 0.5, hy: 0.23, ty: -0.14, ...pose, by: 0, ...overrides[party] };
  T.li = pose.li ?? T.lc; T.ri = overrides[party]?.ri ?? pose.ri ?? T.rc;
  b.apply(T, 2);
  b.root.rotation.y = -0.39;
  b.cloth?.reset(); b.cloth?.step(0); b.root.updateMatrixWorld(true);

  // Fit the deformed silhouette, including the ink shell. Only crop below the waist.
  const box = new THREE.Box3(), v = new THREE.Vector3(), scale = b.root.scale.y;
  for (const m of b.root.children) if (m.isSkinnedMesh) {
    for (let i = 0; i < m.geometry.attributes.position.count; i++) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      if (v.y >= 0.86 * scale) box.expandByPoint(v);
    }
  }
  const size = Math.max(box.max.x - box.min.x, box.max.y - 0.99 * scale) * 1.07;
  const cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0.1, 10);
  cam.position.set((box.min.x + box.max.x) / 2, box.max.y - size * 0.465, 4);
  return cam;
}

export function portrait(def, crew) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const keep = [rimLight.rimL.value.clone(), rimLight.rimR.value.clone(), rimLight.rimPx.value, rimLight.bounceLight.value];
  let b;
  try {
    r.setSize(1200, 1200, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffeedf', '#483154', 1.35));
    const sun = new THREE.DirectionalLight('#fff1df', 2.5);
    sun.position.set(-4, 4, 4); scene.add(sun);
    rimLight.rimL.value.set('#ffcd80'); rimLight.rimR.value.set('#74dfff'); rimLight.rimPx.value = 1.4; rimLight.bounceLight.value = 0;
    const mood = ['horn', 'drive', 'rattle', 'up', 'tuck'].includes(def.swag.party) ? 'hype' : 'cool';
    b = new Baller(def, crew, mood === 'cool' ? ['cool'] : ['cool', mood], true);
    b.setMood(mood);
    scene.add(b.root);
    r.render(scene, victoryCamera(b));
    return r.domElement.toDataURL('image/png');
  } finally {
    rimLight.rimL.value.copy(keep[0]); rimLight.rimR.value.copy(keep[1]); rimLight.rimPx.value = keep[2]; rimLight.bounceLight.value = keep[3];
    b?.dispose(); b?.free(); r.dispose(); r.forceContextLoss();
  }
}

// What the player of the game is famous for tonight.
function signature(s) {
  if (s.deep >= 2) return [s.deep, 'FROM DEEP'];
  if (s.dunks >= 3) return [s.dunks, 'SLAMS'];
  if (s.blocks >= 4) return [s.blocks, 'BLOCKS'];
  if (s.ast >= 5) return [s.ast, 'DIMES'];
  if (s.steals >= 4) return [s.steals, 'STEALS'];
  return [s.pts, 'POINTS'];
}

export function recap(g, { court = '', issue = 1, stamp = '' } = {}) {
  const w = g.winner, l = 1 - w, W = g.crews[w], L = g.crews[l], P = g.players, by = (id) => P[id], seed = g.score[0] * 31 + g.score[1] * 7 + issue;
  const name = (p) => `<b>${up(p.def.name)}</b>`, crewN = (c) => `<b>${up(c.name)}</b>`;
  const margin = g.score[w] - g.score[l];
  const quip = pick(['TOOK THE LOCAL HOME', 'MISSED THE LAST TRAIN', 'STOOD CLEAR OF THE CLOSING DOORS', 'TRANSFERRED AT THE NEXT STOP', 'WAITED ON THE WRONG PLATFORM'], seed);
  const sub = margin === 1 ? `${up(W.name)} BY ONE. ${up(L.name)} CAN STILL SEE IT.` : `${up(W.name)} BY ${margin}. ${up(L.name)} ${quip}.`;

  // Three moments, in the order they happened: something loud early, the biggest run, and the end.
  const log = g.log, end = log.findLast((e) => e.kind === 'winner');
  const runs = log.filter((e) => e.kind === 'run').sort((a, b) => b.pts - a.pts), run = runs[0];
  const parties = log.filter((e) => e.swing);
  const deductions = [0, 0];
  for (const e of parties) deductions[1 - by(e.pid).team] += e.stolen;
  const loud = parties.find((e) => e !== end && e.stolen) || parties.find((e) => e !== end) || log.filter((e) => e !== end && (e.kind === 'dunk' || e.kind === 'deep' || (e.kind === 'block' && e.oid >= 0)))
    .sort((a, b) => (b.far || 0) + (b.kind === 'dunk' ? 3 : b.kind === 'block' ? 2 : 0) - (a.far || 0) - (a.kind === 'dunk' ? 3 : a.kind === 'block' ? 2 : 0))[0];
  const say = (e) => {
    const p = by(e.pid), o = e.oid >= 0 ? by(e.oid) : null;
    if (e.swing) {
      const steal = e.stolen ? `, took ${e.stolen} from ${crewN(g.crews[1 - p.team])}` : '';
      return `Block Party! ${name(p)} put up ${plural(e.pts, 'point')}${steal}${e === end ? ' and ended it' : ''}.`;
    }
    switch (e.kind) {
      case 'winner': return p.state === 'dunk' || !e.far ? `${name(p)} ended it at the rim. Lights out on ${crewN(L)}.` : `${name(p)} ended it from ${feet(e.far) === 1 ? '1 foot' : `${feet(e.far)} feet`}.${o ? ` ${name(o)} with the feed.` : ''} Good night.`;
      case 'run': return `${e.pts} straight for ${crewN(g.crews[e.team])}. The bench went quiet.`;
      case 'dunk': if (e.big) return `${name(p)} pulled out ${SLAMS[p.def.swag.slam].name}${o ? `, ${name(o)} with the lob` : ''}. Somebody check the rim.`; return `${name(p)} threw one down${o ? `, ${name(o)} with the lob` : ''}. Somebody check the rim.`;
      case 'deep': return `${name(p)} pulled up from ${feet(e.far)} feet. Wet.`;
      case 'block': return `${name(p)} sent ${name(o)} back to the bodega.`;
      default: return `${name(p)} scored.`;
    }
  };
  const moments = [loud, run, end].filter(Boolean).filter((e, i, a) => a.indexOf(e) === i).sort((a, b) => a.t - b.t);

  // Awards go to anybody but the player of the game, when there's somebody who earned one.
  const mvp = by(g.mvp), others = P.filter((p) => p !== mvp);
  const most = (f, min) => { const best = [...others].sort((a, b) => f(b) - f(a))[0]; return best && f(best) >= min ? best : null; };
  const awards = [];
  const setter = most((p) => p.stats.ast, 2); if (setter) awards.push(['TABLE SETTER', setter, `${plural(setter.stats.ast, 'assist')}. Somebody buy them a slice.`]);
  const thief = most((p) => p.stats.steals, 2); if (thief) awards.push(['PICKPOCKET OF THE NIGHT', thief, `${plural(thief.stats.steals, 'steal')}. Check your pockets.`]);
  const wall = most((p) => p.stats.blocks, 3); if (wall && awards.length < 2) awards.push(['LANDLORD OF THE NIGHT', wall, `${wall.stats.blocks} blocks. Everybody out.`]);
  const brick = most((p) => p.stats.fga - p.stats.fgm, 3);
  if (brick) awards.push(['BRICKLAYER OF THE NIGHT', brick, `${brick.stats.fgm} for ${brick.stats.fga}. The rim filed a complaint.`, true]);

  // The losers' tab at the corner store.
  const lost = P.filter((p) => p.team === l), won = P.filter((p) => p.team === w), sum = (list, f) => list.reduce((a, p) => a + f(p.stats), 0);
  const items = [
    [sum(lost, (s) => s.fga - s.fgm), 'Bricks, assorted', 2.5], [sum(lost, (s) => s.tov), 'Ball, misplaced', 4],
    [sum(won, (s) => s.blocks), 'Shots, returned to sender', 3], [sum(won, (s) => s.dunks), 'Posters, unframed', 6],
    [1, 'Ride home, one way', 2.9],
  ].filter(([n]) => n > 0);
  const total = items.reduce((a, [n, , each]) => a + n * each, 0);
  const excuses = 3 + (seed % 9);

  const [big, what] = signature(mvp.stats), s = mvp.stats, says = mvp.def.says?.score || ['Next.'];
  // Players keep their earned points. Only the team total pays for a rival's Block Party.
  const adjustments = g.crews.flatMap((crew, i) => deductions[i] ? [
    `${crewN(crew)} ${sum(i === w ? won : lost, (s) => s.pts)} − ${deductions[i]} = ${g.score[i]}`,
  ] : []);
  const caption = adjustments.length ? `<caption>Block Party deductions · ${adjustments.join(' · ')}</caption>` : '';
  const box = `<table class="numbers">${caption}<tr><th></th><th>Pts</th><th>FG</th><th>Deep</th><th>Reb</th><th>Ast</th><th>Stl</th><th>Blk</th><th>Dunk</th></tr>`
    + P.map((p) => `<tr class="${p.team === w ? 'w' : ''}"><td><i style="background:${g.crews[p.team].main}"></i>${esc(p.def.name)}</td><td>${p.stats.pts}</td><td>${p.stats.fgm}/${p.stats.fga}</td><td>${p.stats.deep}</td><td>${p.stats.reb}</td><td>${p.stats.ast}</td><td>${p.stats.steals}</td><td>${p.stats.blocks}</td><td>${p.stats.dunks}</td></tr>`).join('') + '</table>';

  return `
  <div class="paper">
    <header class="mast"><h2>THE LATE TRAIN</h2><span class="motto">Printed between stops</span>${stamp ? `<span class="stamp">${esc(stamp)}</span>` : ''}<span class="meta">No. ${issue}<br>Price: one swipe<br>${esc(court) || 'Next stop: yours'}</span></header>
    <h3 class="head" style="--c:${W.main};--n:${W.name.replace(/^The /, '').length}">${up(W.name.replace(/^The /, ''))}</h3>
    <p class="sub">${sub}</p>
    <div class="score"><div class="sc"><b style="--c:${W.main}">${g.score[w]}</b><span>-</span><b class="l">${g.score[l]}</b><small>${up(L.name)}</small></div>
      <ol class="plays">${moments.map((e) => `<li><span>${e.score[w]}-${e.score[l]}</span><p>${say(e)}</p></li>`).join('')}</ol></div>
    <div class="fold">
      <nav class="tabs"><button class="on" data-tab="front">Front page</button><button data-tab="numbers">The numbers</button><span class="next"><b>Up</b> Word gets around. The next crew won't be so polite.</span></nav>
      <div class="front">
        <div class="awards">${awards.slice(0, 3).map(([t, p, line, bad]) => `<div><em class="${bad ? 'bad' : ''}" style="--c:${W.main}">${t}</em><strong>${up(p.def.name)}</strong><span>${esc(line)}</span></div>`).join('')}</div>
        <div class="tab"><header><h4>TAB</h4><span>Bill to<br><b>${up(L.name)}</b></span></header>
          <ul>${items.map(([n, t, each]) => `<li><b>${n}</b><span>${t}</span><i>${m(n * each)}</i></li>`).join('')}<li><b>${excuses}</b><span>Excuses</span><i>declined</i></li></ul>
          <footer><span>Due now</span><b>${m(total)}</b></footer><p>Cash only. ${esc(W.name)} will wait.</p></div>
      </div>
      <div class="numbers-wrap" hidden>${box}</div>
      <div class="acts"><button data-act="rematch" style="background:${W.main};color:#16131c">Run it back</button><button data-act="menu">Change crews</button></div>
    </div>
  </div>
  <aside class="pog" style="--c:${W.main}">
    <div class="stat"><b>${big}</b><strong>${what.split(' ').join('<br>')}</strong><span>${plural(s.pts, 'point')}</span><span>${plural(s.reb, 'rebound')}</span><span>${plural(s.ast, 'assist')}</span></div>
    <q>${esc(pick(says, seed))}</q>
    <img alt="${esc(mvp.def.name)}, player of the game">
    <div class="who"><strong>${esc(mvp.def.name)}</strong><span>${esc(mvp.def.tag || '')} <i>#${mvp.def.num}</i></span></div>
  </aside>`;
}

// Tabs flip between the front page and the box score.
export function wire(root) {
  root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    root.querySelectorAll('[data-tab]').forEach((o) => o.classList.toggle('on', o === b));
    root.querySelector('.front').hidden = b.dataset.tab !== 'front';
    root.querySelector('.numbers-wrap').hidden = b.dataset.tab !== 'numbers';
  }));
}
