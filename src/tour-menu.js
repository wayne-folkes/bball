import { CREWS } from './teams.js';
import { COURTS } from './courts.js';
import { TOUR_KEY, crewById, playerKey, playersByKey, roster, opponent, activeCrew,
  newTour, recruit, substitute, decodeTour, saveTour } from './tour.js';

const dialog = document.querySelector('#tour');
const content = dialog.querySelector('.tour-content');
const message = dialog.querySelector('[role=status]');
const stopCourt = rival => COURTS.find(c => CREWS[c.home] === rival);
const button = (action, label, value = '') => `<button data-tour="${action}" value="${value}">${label}</button>`;
const playerButton = (key, action, selected) => {
  const p = playersByKey.get(key);
  const label = `<b>${p.name}</b><small>Run ${p.spd} · Shot ${p.sht} · Dunk ${p.dnk} · Stop ${p.def}</small>`;
  if (!action) return `<div class="tour-player">${label}</div>`;
  return `<button class="tour-player" data-tour="${action}" value="${key}" aria-pressed="${key === selected}">${label}</button>`;
};

export function tourMenu(start) {
  let raw, tour, home, bench, busy = false, damaged = false;
  function render(focusValue) {
    let view;
    if (damaged) {
      view = '<p>This browser’s tour save could not be read.</p>' + button('replace', 'Replace save');
    } else if (!tour) {
      view = `<h3>${crewById.get(home).name}</h3><p>Beat the other ${CREWS.length - 1} crews on their home courts. After each win, sign one of their players. Your roster and next stop are saved in this browser.</p>` + button('new', 'Start solo tour');
    } else {
      const rival = opponent(tour), won = tour.recruits.length + Number(tour.recruiting);
      view = `<p class="tour-progress">${crewById.get(tour.home).name} · ${won} / ${tour.order.length} stops won</p>`;
      if (tour.recruiting) {
        view += `<h3 tabindex="-1">Recruit from ${rival.name}</h3><p>Sign one player for your bench.</p><div class="tour-grid">${rival.players.map(p => playerButton(playerKey(rival, p), 'recruit')).join('')}</div>`;
      } else {
        view += rival ? `<h3>Next up · ${rival.name}</h3><p>${stopCourt(rival).name}</p>` : `<h3>City tour complete</h3><p>You won all ${tour.order.length} stops. Here’s your final roster.</p>`;
        const reserves = roster(tour).filter(key => !tour.starters.includes(key));
        view += `<h4>Starting three</h4>${bench ? '<p>Pick the starter to replace.</p>' : ''}<div class="tour-grid">${tour.starters.map(key => playerButton(key, bench ? 'swap' : null)).join('')}</div>`;
        view += `<h4>Bench</h4><p>${!reserves.length ? 'Your first win opens a roster spot.' : rival ? 'Pick a bench player, then a starter to swap.' : ''}</p><div class="tour-grid">${reserves.map(key => playerButton(key, rival ? 'bench' : null, bench)).join('')}</div>`;
        view += rival ? button('play', 'Play next stop') + ' ' + button('replace', 'Start over') : button('replace', 'Start another tour');
      }
    }
    content.innerHTML = view;
    // Signing can't be undone, so that view starts on its heading and a stray extra press picks nobody.
    const focus = [...content.querySelectorAll('button')].find(b => b.value === focusValue) || content.querySelector('[tabindex]') || content.querySelector('button') || dialog.querySelector('[data-tour=close]');
    focus.focus();
  }
  function open(crewId) {
    home = crewId; bench = null; damaged = false; tour = null; message.textContent = '';
    if (!dialog.open) dialog.showModal();
    try { raw = localStorage.getItem(TOUR_KEY); }
    catch { content.textContent = 'City tour needs local storage. Enable it in this browser to play.'; return; }
    try { tour = decodeTour(raw); } catch { damaged = true; }
    render();
  }
  async function update(next) {
    raw = await saveTour(raw, next);
    tour = next; bench = null; damaged = false;
  }
  dialog.addEventListener('click', async event => {
    const b = event.target.closest('[data-tour]');
    if (!b || busy || event.detail > 1) return;      // the second half of a double click
    const action = b.dataset.tour;
    if (action === 'close') { dialog.close(); return; }
    busy = true;
    message.textContent = '';
    try {
      if (action === 'replace') {
        content.innerHTML = `<h3>Start over with ${crewById.get(home).name}?</h3><p>This replaces the saved tour on this browser.</p>` + button('cancel', 'Keep save') + button('new', 'Replace and start');
        content.querySelector('button').focus(); return;
      }
      if (action === 'new') await update(newTour(home));
      if (action === 'recruit') await update(recruit(tour, b.value));
      if (action === 'bench') bench = bench === b.value ? null : b.value;
      if (action === 'swap') await update(substitute(tour, b.value, bench));
      if (action === 'play') {
        if (localStorage.getItem(TOUR_KEY) !== raw) { open(home); message.textContent = 'Loaded the updated tour.'; return; }
        const rival = opponent(tour);
        dialog.close();
        start({ raw, tour, crew: activeCrew(tour), rival, court: COURTS.indexOf(stopCourt(rival)) }); return;
      }
      render(action === 'swap' ? b.value : undefined);
    } catch (error) {
      message.textContent = error.name === 'Error' ? error.message : 'Could not save your tour. Check browser storage and try again.';
    } finally { busy = false; }
  });
  function navigate(k) {
    if (!dialog.open) return false;
    const buttons = [...dialog.querySelectorAll('button')];
    const index = buttons.indexOf(document.activeElement);
    if (k === 'ok') document.activeElement?.click();
    if (k === 'pause' || k === 'back') dialog.close();
    if (['left', 'up', 'right', 'down'].includes(k)) buttons[(index + (k === 'up' || k === 'left' ? -1 : 1) + buttons.length) % buttons.length].focus();
    return true;
  }
  return { open, navigate };
}
