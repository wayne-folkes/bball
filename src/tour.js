// Save catalogue keys only. Player definitions (including animations and ratings) come from the current build.
import { CREWS } from './teams.js';

export const TOUR_KEY = 'got-next.city-tour.v1';
export const crewById = new Map(CREWS.map(crew => [crew.id, crew]));
export const playerKey = (crew, player) => crew.id + '/' + player.num;
export const playersByKey = new Map(CREWS.flatMap(crew => crew.players.map(p => [playerKey(crew, p), p])));
const homeKeys = id => crewById.get(id).players.map(p => playerKey(crewById.get(id), p));

export function newTour(home) {
  const order = CREWS.filter(c => c.id !== home).map(c => c.id);
  return { version: 1, run: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random(), home, order, recruits: [], starters: homeKeys(home), recruiting: false };
}

export const roster = tour => [...homeKeys(tour.home), ...tour.recruits];
export const opponent = tour => crewById.get(tour.order[tour.recruits.length]);
export const activeCrew = tour => ({
  ...crewById.get(tour.home),
  // The third slot takes the tip. Keep the tallest starter there after a substitution.
  players: tour.starters.map(key => playersByKey.get(key)).sort((a, b) => a.h - b.h),
});

export function winStop(tour) {
  if (!opponent(tour) || tour.recruiting) throw new Error('This stop has already been won.');
  return { ...tour, recruiting: true };
}

export function recruit(tour, key) {
  if (!tour.recruiting || !homeKeys(opponent(tour).id).includes(key)) throw new Error('Choose a player from the defeated crew.');
  return { ...tour, recruits: [...tour.recruits, key], recruiting: false };
}

export function substitute(tour, outgoing, incoming) {
  if (!tour.starters.includes(outgoing) || tour.starters.includes(incoming) || !roster(tour).includes(incoming)) {
    throw new Error('Choose one starter and one bench player.');
  }
  return { ...tour, starters: tour.starters.map(key => key === outgoing ? incoming : key) };
}

export function decodeTour(raw) {
  if (raw === null) return null;
  const t = JSON.parse(raw);
  if (t?.version === 1 && typeof t.run === 'string' && crewById.has(t.home) && Array.isArray(t.order) && t.order.length > 0 &&
      new Set(t.order).size === t.order.length && t.order.every(id => id !== t.home && crewById.has(id)) &&
      Array.isArray(t.recruits) && t.recruits.length <= t.order.length &&
      t.recruits.every((key, i) => homeKeys(t.order[i]).includes(key)) &&
      typeof t.recruiting === 'boolean' && (!t.recruiting || opponent(t)) &&
      Array.isArray(t.starters) && t.starters.length === 3 && new Set(t.starters).size === 3 &&
      t.starters.every(key => roster(t).includes(key))) return t;
  throw new Error('Unrecognized tour save.');
}

// Each match or roster view owns the exact snapshot it opened. A stale tab cannot award a second recruit.
// Async, so a refused save is a rejected promise and always lets go of the lock.
const locked = async write => (navigator.locks ? navigator.locks.request(TOUR_KEY, async () => write()) : write());

export async function saveTour(expected, next) {
  return locked(() => {
    if (localStorage.getItem(TOUR_KEY) !== expected) throw new Error('Your tour changed in another tab. Reopen City tour to load it.');
    const raw = JSON.stringify(next);
    localStorage.setItem(TOUR_KEY, raw);
    return raw;
  });
}

// A win counts even if the lineup was changed in another tab meanwhile, as long as that tour is still at this stop.
export async function saveWin({ raw: opened, tour }) {
  return locked(() => {
    const raw = localStorage.getItem(TOUR_KEY), now = raw === opened ? tour : decodeTour(raw);
    if (now?.run !== tour.run || now.recruits.length !== tour.recruits.length) throw new Error('Your tour moved on in another tab. Open City tour from the main menu to load it.');
    if (now.recruiting) return raw;      // already won there: one stop, one recruit
    const next = JSON.stringify(winStop(now));
    localStorage.setItem(TOUR_KEY, next);
    return next;
  });
}
