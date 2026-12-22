// The six courts. Each build() returns its lighting plus a Kit full of scenery.
// The camera sits at +z looking toward -z, so scenery goes behind z = -9 and off to the sides.
import { build as bridge } from './courts/bridge.js';
import { build as piers } from './courts/piers.js';
import { build as roof } from './courts/roof.js';
import { build as west4 } from './courts/west4.js';
import { build as deck } from './courts/deck.js';
import { build as pool } from './courts/pool.js';

export const COURTS = [
  { id: 'bridge', name: 'Under the Manhattan Bridge', station: 'York St', lines: [['F', '#ff6319']], home: 0, track: 'crosstown', build: bridge },
  { id: 'piers', name: 'Chelsea Piers', station: '23 St', lines: [['C', '#0039a6'], ['E', '#0039a6']], home: 1, track: 'riverside', build: piers },
  { id: 'roof', name: 'Skyscraper Rooftop', station: '34 St', lines: [['B', '#ff6319'], ['D', '#ff6319'], ['Q', '#fccc0a']], home: 2, track: 'penthouse', build: roof },
  { id: 'west4', name: 'West 4th Street', station: 'W 4 St', lines: [['A', '#0039a6'], ['C', '#0039a6'], ['E', '#0039a6'], ['B', '#ff6319'], ['D', '#ff6319'], ['F', '#ff6319']], home: 3, track: 'crosstown', build: west4 },
  { id: 'pool', name: 'The Empty Pool', station: 'Bedford Av', lines: [['L', '#8a8d90']], home: 4, track: 'drained', build: pool },
  { id: 'deck', name: 'The Intrepid Flight Deck', station: '50 St', lines: [['C', '#0039a6'], ['E', '#0039a6']], home: 1, track: 'riverside', build: deck },
];
