// The courts. Each build() yields its Kit first, then checkpoints and uploadable pictures, and returns the lit court.
// The camera sits at +z looking toward -z, so scenery goes behind z = -9 and off to the sides.
import { build as bridge } from './courts/bridge.js';
import { build as piers } from './courts/piers.js';
import { build as roof } from './courts/roof.js';
import { build as west4 } from './courts/west4.js';
import { build as deck } from './courts/deck.js';
import { build as pool } from './courts/pool.js';
import { build as liberty } from './courts/liberty.js';
import { build as garden } from './courts/garden.js';
import { build as stadium } from './courts/stadium.js';

export const COURTS = [
  { id: 'bridge', name: 'Under the Manhattan Bridge', station: 'York St', lines: [['F', '#ff6319']], home: 0, track: 'oldschool', build: bridge },
  { id: 'piers', name: 'Chelsea Piers', station: '23 St', lines: [['C', '#0039a6'], ['E', '#0039a6']], home: 1, track: 'funky', build: piers },
  { id: 'roof', name: 'Skyscraper Rooftop', station: '34 St', lines: [['B', '#ff6319'], ['D', '#ff6319'], ['Q', '#fccc0a']], home: 2, track: 'flow', build: roof },
  { id: 'west4', name: 'West 4th Street', station: 'W 4 St', lines: [['A', '#0039a6'], ['C', '#0039a6'], ['E', '#0039a6'], ['B', '#ff6319'], ['D', '#ff6319'], ['F', '#ff6319']], home: 3, track: 'oldschool', build: west4 },
  { id: 'pool', name: 'The Empty Pool', station: 'Bedford Av', lines: [['L', '#8a8d90']], home: 4, track: 'style', build: pool },
  { id: 'deck', name: 'The Intrepid Flight Deck', station: '50 St', lines: [['C', '#0039a6'], ['E', '#0039a6']], home: 5, track: 'funky', build: deck },
  { id: 'liberty', name: 'Liberty Island', station: 'South Ferry', lines: [['1', '#ee352e']], home: 6, track: 'flow', build: liberty },
  { id: 'garden', name: 'The Botanical Gardens', station: 'Botanical Gardens', lines: [['B', '#ff6319'], ['D', '#ff6319'], ['4', '#00933c']], home: 7, track: 'style', build: garden },
  { id: 'stadium', name: 'Yankee Stadium', station: 'The Stadium', lines: [['B', '#ff6319'], ['D', '#ff6319'], ['4', '#00933c']], home: 8, track: 'oldschool', build: stadium },
];
