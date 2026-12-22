// After the game: the morning paper. A front page about the winners, the player of the game in a portrait,
// three awards, the box score, and the tab the losing crew ran up.
import * as THREE from 'three';
import { Baller } from './players.js';
import { rimLight } from './body.js';

const pick = (list, seed) => list[Math.abs(seed) % list.length];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const up = (s) => esc(String(s).toUpperCase());
const m = (n) => n.toFixed(2), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// The player of the game, drawn once into a picture with a clear background.
export function portrait(def, crew, team) {
  const W = 760, H = 960, r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff1dc', '#3a2a40', 1.5));
  const sun = new THREE.DirectionalLight('#fff4e6', 2.4); sun.position.set(-2, 4, 5); scene.add(sun);
  const keep = [rimLight.rimL.value.clone(), rimLight.rimR.value.clone(), rimLight.rimPx.value];
  rimLight.rimL.value.set('#ffffff'); rimLight.rimR.value.set(crew.main); rimLight.rimPx.value = H / 900;
  const b = new Baller(def, crew, ['cool', 'hype'], true), g = { ball: { x: 0, z: 9, holder: null }, phase: 'over', winner: team, offense: team, lineup: true };
  const p = { x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vz: 0, vy: 0, face: 0, state: 'run', t: 0, team };
  b.update(p, g, 0.016, 1, 1); for (let k = 0; k < 40; k++) b.apply(b.target(p, g, 1), 0.05);
  b.setMood('hype'); b.root.rotation.y = -0.45; scene.add(b.root); b.root.updateMatrixWorld(true);
  const k = def.h / 1.98 * 1.16, cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 100);
  cam.position.set(-0.35, 1.7 * k, 2.6); cam.lookAt(0.02, 1.58 * k, 0);
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  rimLight.rimL.value.copy(keep[0]); rimLight.rimR.value.copy(keep[1]); rimLight.rimPx.value = keep[2];
  b.dispose(); b.free(); r.dispose(); r.forceContextLoss();
  return url;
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
  const loud = log.filter((e) => e !== end && (e.kind === 'dunk' || e.kind === 'deep' || (e.kind === 'block' && e.oid >= 0)))
    .sort((a, b) => (b.far || 0) + (b.kind === 'dunk' ? 3 : b.kind === 'block' ? 2 : 0) - (a.far || 0) - (a.kind === 'dunk' ? 3 : a.kind === 'block' ? 2 : 0))[0];
  const say = (e) => {
    const p = by(e.pid), o = e.oid >= 0 ? by(e.oid) : null;
    switch (e.kind) {
      case 'winner': return p.state === 'dunk' || !e.far ? `${name(p)} ended it at the rim. Lights out on ${crewN(L)}.` : `${name(p)} ended it from ${e.far} meters.${o ? ` ${name(o)} with the feed.` : ''} Good night.`;
      case 'run': return `${e.pts} straight for ${crewN(g.crews[e.team])}. The bench went quiet.`;
      case 'dunk': return `${name(p)} threw one down${o ? `, ${name(o)} with the lob` : ''}. Somebody check the rim.`;
      case 'deep': return `${name(p)} pulled up from ${e.far} meters. Wet.`;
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
  const wall = most((p) => p.stats.blocks, 3); if (wall && awards.length < 2) awards.push(['DOORMAN OF THE NIGHT', wall, `${wall.stats.blocks} blocks. Not on the list.`]);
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
  const box = `<table class="numbers"><tr><th></th><th>Pts</th><th>FG</th><th>Deep</th><th>Reb</th><th>Ast</th><th>Stl</th><th>Blk</th><th>Dunk</th></tr>`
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
