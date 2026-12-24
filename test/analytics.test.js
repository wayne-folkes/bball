import test from 'node:test';
import assert from 'node:assert/strict';
import { startAnalytics, screenView, screenPath } from '../src/analytics.js';

const page = (hostname, hash = '') => { const added = []; return { added, location: { hostname, hash }, document: { createElement: () => ({}), head: { append: (s) => added.push(s.src) } } }; };

test('analytics load on the hosted game only, and not for the debug links', () => {
  for (const host of ['bball.folkes.dev', 'bball-git-x.vercel.app']) { const w = page(host); assert.equal(startAnalytics(w), true); assert.deepEqual(w.added, ['/_vercel/insights/script.js', '/_vercel/speed-insights/script.js']); }
  for (const w of [page('localhost'), page('127.0.0.1'), page('notfolkes.dev'), page('bball.folkes.dev', '#winner-freeze')]) { assert.equal(startAnalytics(w), false); assert.deepEqual(w.added, []); assert.equal(w.va, undefined); }
});

test('each screen counts once, and matches name their mode and court', () => {
  const w = page('bball.folkes.dev'); startAnalytics(w);
  for (const s of ['menu', 'play', 'play', 'end', 'play', 'menu']) screenView(screenPath(s, 'solo', 'west4'), w);
  assert.deepEqual(w.vaq.map(([kind, d]) => [kind, d.path]), ['/play/solo/west4', '/results/solo/west4', '/play/solo/west4', '/'].map((p) => ['pageview', p]));
  assert.doesNotThrow(() => screenView('/play/tour/pool', page('localhost')), 'nothing to send to');
});
