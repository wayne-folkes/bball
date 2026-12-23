// Fictional crews. Stats run 1-10: spd = speed, sht = shooting, dnk = dunking, def = steals and blocks.
//
// body:  w shoulders, m muscle, belly, leg thickness, head size (all 1 = average; belly 0 = flat), fem = narrower frame,
//        optional neck thickness, tuck (how far the head sits down onto it) and hip (width of the hips)
// face:  jaw, nose (length), nw (nose width), lip, chin, brow (weight), eye (openness), beard, plus extras
// fit:   what they wear. top = tank | tee | sailor | hoodie, sleeve = none | short | long, short = hem height (under 0.3 = pants), sock = sock height, foot = shoe size, gear = accessories
// wear:  their own streetwear, in the crew's colours. top/alt/alt2 colours and a print (plain, stripes, pin, rib, camo, tiedye, block, split,
//        chevron, colorblock, cab, roof, zip, jumper, hivis, apron, uniform, peacoat, floral, comb, overalls, yoke, waistcoat, jersey), num for a number ('back' = only there), name or logo + graphic for a chest print, under = a tee beneath a tank, crop,
//        baggy, hem = cut short at that height, rise = high-waisted shorts up to that height, tuck = shirt tucked into them, belt = waistband colour on long pants, band = headband colour;
//        bottom/balt and a bprint (mesh, track, solid, cargo, camo, denim, plaid, checks, board, pin, cab), tights, socks, sockBand
// swag:  how they carry themselves. bounce, lean, arms (swing), drop (how low they dribble, if higher than their position's), idle, party (scored) and sore (beaten) name poses in poses.js,
//        slam names their own dunk in dunks.js, trip and fall say how they go when they get crossed over or knocked down
// says:  trash talk, by moment
const P = (name, num, h, stats, skin, rest) => ({ name, num, h, spd: stats[0], sht: stats[1], dnk: stats[2], def: stats[3], skin, ...rest });

export const CREWS = [
  {
    id: 'bridge', name: 'Bridge & Tunnel', letter: 'B', main: '#ff6319', trim: '#12307a', text: '#ffffff',
    players: [
      P('Easy Pass', 7, 1.84, [9, 7, 5, 6], '#8a5638', {
        tag: 'Never stops for change', hair: 'cornrows', hairCol: '#1d1512',
        body: { w: 0.92, m: 0.88, belly: 0, leg: 0.92, head: 1.04 }, face: { jaw: 0.92, nose: 0.95, nw: 1.05, lip: 1.0, chin: 1.0, brow: 1.2, eye: 1.0, beard: 'goatee' },
        fit: { top: 'tank', short: 0.54, sock: 0.22, shoe: '#ffffff', gear: ['band', 'sleeveL', 'wristR'] },
        wear: { top: '#ff6319', alt: '#12307a', alt2: '#f4f1ea', print: 'chevron', num: true, under: '#f4f1ea', bottom: '#27406e', bprint: 'denim' },
        swag: { bounce: 1.35, lean: 0.05, arms: 1.25, idle: 'bop', party: 'gate', sore: 'pockets', slam: 'lane', trip: 'windmill', fall: 'flat' },
        says: { score: ['No toll, no problem', 'Keep the change'], dunk: ['Small lane, big truck'], block: ['Lane closed'], steal: ['That one\'s prepaid'], burned: ['Okay, okay, okay'], talk: ['You\'re in the cash lane'] } }),
      P('Carpool', 3, 1.9, [6, 9, 4, 6], '#e0a883', {
        tag: 'Dad of four, buckets for days', hair: 'capback', hairCol: '#4a2f1e',
        body: { w: 1.06, m: 0.96, belly: 1, leg: 1.08, head: 1.06 }, face: { jaw: 1.02, nose: 1.25, nw: 1.1, lip: 0.8, chin: 0.7, brow: 1.2, eye: 0.9, beard: 'full' },
        fit: { top: 'tee', short: 0.56, sock: 0.42, shoe: '#e9e9e9', gear: ['wristL', 'wristR', 'kneeR'] },
        wear: { top: '#f4f1ea', alt: '#ff6319', alt2: '#ff6319', logo: 'DAD MODE', graphic: 'circle', logoInk: '#12307a', baggy: true, bottom: '#12307a', bprint: 'cargo', sockBand: '#ff6319' },
        swag: { bounce: 0.7, lean: -0.03, arms: 0.75, idle: 'hips', party: 'drive', sore: 'knees', slam: 'family', trip: 'skate', fall: 'sit' },
        says: { score: ['Buckle up', 'Are we there yet?'], dunk: ['My back! Worth it'], block: ['Not in my minivan'], steal: ['I turn this car around'], burned: ['My knees, man'], talk: ['Past your bedtime'] } }),
      P('Toll Booth', 50, 2.16, [4, 3, 9, 9], '#6b4430', {
        tag: 'Exact change only', hair: 'bald', hairCol: '#15100e',
        body: { w: 1.3, m: 1.38, belly: 0.35, leg: 1.28, head: 0.98 }, face: { jaw: 1.2, nose: 1.1, nw: 1.45, lip: 1.25, chin: 1.3, brow: 1.7, eye: 0.7, beard: 'big' },
        fit: { top: 'tank', short: 0.13, sock: 0.2, shoe: '#12307a', gear: ['band', 'wristL', 'wristR'] },
        wear: { top: '#ff6319', alt: '#12307a', alt2: '#f4f1ea', print: 'colorblock', num: true, bottom: '#f4f1ea', balt: '#12307a', bprint: 'solid' },
        swag: { bounce: 0.5, lean: 0.02, arms: 0.7, idle: 'crossed', party: 'stop', sore: 'stare', slam: 'gate', trip: 'skate', fall: 'sit' },
        says: { score: ['Paid.'], dunk: ['Exact change', 'Lift gate. Slam gate.'], block: ['Closed', 'Go around'], steal: ['Mine'], burned: ['Hmph'], talk: ['Turn back'] } }),
    ],
  },
  {
    id: 'pier', name: 'Pier Pressure', letter: 'P', main: '#1557c0', trim: '#ffffff', text: '#ffffff',
    players: [
      P('Riptide', 1, 1.82, [8, 8, 5, 6], '#c98a5e', {
        tag: 'Pulls you under, smiling', hair: 'pony', hairCol: '#6b3f22', tips: '#f0b45a',
        body: { w: 0.9, m: 0.9, belly: 0, leg: 1.04, hip: 1.08, head: 1.02, fem: 1 }, face: { jaw: 0.72, nose: 0.8, nw: 0.85, lip: 1.25, chin: 0.75, brow: 0.8, eye: 1.2 },
        fit: { top: 'tee', short: 0.13, sock: 0.2, shoe: '#5fd0e8', gear: ['band', 'sleeveR', 'zinc'] },
        wear: { top: '#5fd0e8', alt: '#1557c0', print: 'plain', num: true, crop: true, rise: 1.165, belt: '#5fd0e8', bottom: '#1557c0', balt: '#5fd0e8', bprint: 'track' },
        swag: { bounce: 1.2, lean: 0.03, arms: 1.1, idle: 'hips', party: 'wave', sore: 'shrug', slam: 'whirl', trip: 'reel', fall: 'roll' },
        says: { score: ['Tide\'s in', 'Surf\'s up'], dunk: ['Wipeout!'], block: ['Undertow'], steal: ['Swept away'], burned: ['Rude current'], talk: ['Can you even swim?'] } }),
      P('Dock Holiday', 23, 1.97, [7, 6, 8, 6], '#6e452e', {
        tag: 'Fastest crossover in the West Side', hair: 'flattop', hairCol: '#17110f',
        body: { w: 1.04, m: 1.05, belly: 0, leg: 0.98, head: 1 }, face: { jaw: 0.95, nose: 1.15, nw: 1.15, lip: 1.05, chin: 1.15, brow: 1.1, eye: 0.75, beard: 'stache' },
        fit: { sleeve: 'none', top: 'hoodie', short: 0.5, sock: 0.24, shoe: '#c9863f', gear: ['bandana', 'toothpick', 'wristL'] },
        wear: { top: '#1557c0', alt: '#f4f1ea', print: 'plain', num: true, name: 'Dock', bottom: '#ffffff', balt: '#1557c0', bprint: 'mesh', baggy: true },
        swag: { bounce: 0.95, lean: -0.06, arms: 1, idle: 'holster', party: 'guns', sore: 'brow', slam: 'draw', trip: 'windmill', fall: 'flat' },
        says: { score: ['Draw', 'High noon'], dunk: ['Dead or alive'], block: ['This court ain\'t big enough'], steal: ['Stick \'em up'], burned: ['Tarnation'], talk: ['Say when'] } }),
      P('Tugboat', 44, 2.08, [5, 4, 8, 8], '#efbf9c', {
        tag: 'Small engine, huge pull', hair: 'beanie', hairCol: '#b4532a',
        body: { w: 1.32, m: 1.25, belly: 0.8, leg: 1.22, head: 1.02 }, face: { jaw: 1.16, nose: 1.4, nw: 1.35, lip: 0.85, chin: 1.1, brow: 1.4, eye: 0.85, beard: 'big' },
        fit: { top: 'sailor', short: 0.55, sock: 0.3, shoe: '#17305c', gear: ['wristR'] },
        wear: { top: '#ffffff', alt: '#1557c0', print: 'stripes', bottom: '#17305c', bprint: 'cargo' },
        swag: { bounce: 0.6, lean: 0.05, arms: 0.8, idle: 'hips', party: 'horn', sore: 'stomp', slam: 'steam', trip: 'skate', fall: 'sit' },
        says: { score: ['Toot toot', 'All aboard'], dunk: ['FULL STEAM!'], block: ['Man overboard'], steal: ['Reel it in'], burned: ['Taking on water'], talk: ['You\'re shallow'] } }),
    ],
  },
  {
    id: 'highrise', name: 'High Rise', letter: 'H', main: '#8b2fa8', trim: '#17131f', text: '#ffffff',
    players: [
      P('Penthouse', 88, 1.95, [7, 9, 5, 5], '#a86a44', {
        tag: 'Private elevator, public buckets', hair: 'afro', hairCol: '#1c1311',
        body: { w: 0.96, m: 0.9, belly: 0, leg: 0.92, head: 0.98 }, face: { jaw: 0.82, nose: 1, nw: 1.1, lip: 1.2, chin: 0.95, brow: 0.9, eye: 0.8, beard: 'goatee' },
        fit: { sleeve: 'long', top: 'tee', short: 0.5, sock: 0.2, shoe: '#f0c23a', gear: ['shades', 'chain'] },
        wear: { top: '#17131f', alt: '#f0c23a', alt2: '#8b2fa8', print: 'chevron', num: true, baggy: true, bottom: '#8b2fa8', balt: '#f0c23a', bprint: 'mesh' },
        swag: { bounce: 1.1, lean: -0.08, arms: 1.05, idle: 'chin', party: 'dust', sore: 'shades', slam: 'view', trip: 'reel', fall: 'roll' },
        says: { score: ['The view is lovely', 'Put it on my tab'], dunk: ['Top floor, thank you'], block: ['Members only'], steal: ['I\'ll take that'], burned: ['My shades!'], talk: ['Do you have a reservation?'] } }),
      P('Elevator', 11, 1.9, [8, 4, 10, 5], '#64402c', {
        tag: 'Only goes up', hair: 'hightop', hairCol: '#17110f', tips: '#e7b84c',
        body: { w: 0.94, m: 1.06, belly: 0, leg: 1.12, head: 1 }, face: { jaw: 0.86, nose: 0.85, nw: 1.25, lip: 1.3, chin: 0.9, brow: 0.9, eye: 1.25 },
        fit: { top: 'tank', short: 0.62, sock: 0.3, shoe: '#ff3d7f', gear: ['legR', 'wristL', 'kneeL'] },
        wear: { top: '#8b2fa8', alt: '#ff3d7f', print: 'split', num: true, tights: '#17131f', bottom: '#17131f', balt: '#ff3d7f', bprint: 'track' },
        swag: { bounce: 1.7, lean: 0.06, arms: 1.35, idle: 'bop', party: 'up', sore: 'squat', slam: 'shaft', trip: 'windmill', fall: 'flat' },
        says: { score: ['Going up!'], dunk: ['PENTHOUSE, PLEASE', 'Mind your head'], block: ['Wrong floor'], steal: ['Doors closing'], burned: ['Basement...'], talk: ['Bet you take the stairs'] } }),
      P('Landlord', 0, 2.16, [4, 4, 7, 10], '#7a4b32', {
        tag: 'Rent is due', hair: 'pony', hairCol: '#5f5a5c',
        body: { w: 1.2, m: 1.16, belly: 0.3, leg: 1.1, head: 0.98 }, face: { jaw: 1.1, nose: 1.1, nw: 1.3, lip: 1.1, chin: 1.15, brow: 1.35, eye: 0.7, beard: 'full' },
        fit: { sleeve: 'long', top: 'hoodie', short: 0.13, sock: 0.2, shoe: '#f5f1e6', gear: ['readers', 'keys'] },
        wear: { top: '#6d2486', alt: '#f0c23a', print: 'zip', bottom: '#6d2486', balt: '#f0c23a', bprint: 'track' },
        swag: { bounce: 0.45, lean: -0.05, arms: 0.6, idle: 'behind', party: 'rent', sore: 'bill', slam: 'evict', trip: 'skate', fall: 'sit' },
        says: { score: ['Rent is due', 'First of the month!'], dunk: ['FINAL NOTICE'], block: ['Evicted!', 'Not on my property'], steal: ['Keeping the deposit'], burned: ['I\'ll fix it Tuesday'], talk: ['You\'re two months behind'] } }),
    ],
  },
  {
    id: 'cagers', name: 'The Cagers', letter: 'C', main: '#d8232a', trim: '#f5f1e6', text: '#ffffff',
    players: [
      P('Sixth Ave', 6, 1.78, [10, 6, 4, 7], '#704530', {
        tag: 'Beats every light', hair: 'puffs', puffs: 1.22, hairCol: '#1a1210',
        body: { w: 0.91, m: 1, belly: 0, leg: 1.15, hip: 1.14, head: 1.02, neck: 0.95, tuck: 0.018, fem: 1 }, face: { relaxed: true, jaw: 0.97, nose: 0.88, nw: 1.12, lip: 1.08, chin: 0.74, brow: 0.77, eye: 0.91 },
        fit: { top: 'tank', short: 0.735, sock: 0.29, foot: 0.94, shoe: '#ffe23d', gear: ['band', 'wristL', 'wristR'] },
        wear: { top: '#d8232a', alt: '#17131f', alt2: '#ffd23d', print: 'roof', num: 'back', ink: '#ffd23d', tuck: true, band: '#ffd23d', rise: 1.165, bottom: '#fff1d8', balt: '#17131f', bprint: 'cab' },
        swag: { bounce: 1.4, lean: 0.12, arms: 1.35, drop: 0.123, idle: 'bop', party: 'taxi', sore: 'outrage', slam: 'hail', trip: 'reel', fall: 'roll' },
        says: { score: ['TAXI!', 'Meter\'s running'], dunk: ['Short? Who\'s short?'], block: ['Red light!'], steal: ['No standing'], burned: ['I\'m walkin\' here!'], talk: ['Too slow, tourist'] } }),
      P('Chain Link', 14, 1.99, [6, 8, 6, 6], '#c58a63', {
        tag: 'Rattles the cage and you', hair: 'locs', hairCol: '#2a1a14', tips: '#a8552e',
        body: { w: 0.98, m: 0.94, belly: 0, leg: 0.92, head: 0.99 }, face: { jaw: 0.88, nose: 1.2, nw: 1, lip: 1, chin: 1.05, brow: 1, eye: 0.72, beard: 'stubble' },
        fit: { sleeve: 'long', top: 'hoodie', short: 0.52, sock: 0.24, shoe: '#2b2b30', gear: ['steel', 'sleeveL'] },
        wear: { top: '#2b2b30', alt: '#d8232a', alt2: '#f5f1e6', logo: 'CAGED', graphic: 'drip', logoInk: '#2b2b30', bottom: '#d8232a', balt: '#2b2b30', bprint: 'camo' },
        swag: { bounce: 0.85, lean: -0.04, arms: 0.9, idle: 'chin', party: 'rattle', sore: 'hood', slam: 'climb', trip: 'windmill', fall: 'roll' },
        says: { score: ['Hear that? Chains.', 'Cash'], dunk: ['Shake the fence!'], block: ['Caged'], steal: ['Linked up'], burned: ['Lucky'], talk: ['This is my cage'] } }),
      P('Padlock', 32, 2.07, [5, 4, 8, 9], '#5e3a28', {
        tag: 'Nobody has the key', hair: 'cornrows', hairCol: '#120d0b',
        body: { w: 1.22, m: 1.3, belly: 0, leg: 1.16, head: 0.97 }, face: { jaw: 1.14, nose: 1, nw: 1.4, lip: 1.25, chin: 1.2, brow: 1.4, eye: 0.8, beard: 'goatee' },
        fit: { top: 'tank', short: 0.52, sock: 0.2, shoe: '#f5f1e6', gear: ['specs', 'padlock', 'wristR'] },
        wear: { top: '#f5f1e6', alt: '#d8232a', print: 'rib', tuck: true, rise: 1.12, bottom: '#26262c', bprint: 'denim' },
        swag: { bounce: 0.6, lean: 0.03, arms: 0.8, idle: 'crossed', party: 'lock', sore: 'fist', slam: 'bolt', trip: 'skate', fall: 'flat' },
        says: { score: ['Locked in'], dunk: ['Bolted down'], block: ['Access denied', 'Click.'], steal: ['Confiscated'], burned: ['...picked'], talk: ['Lose your keys?'] } }),
    ],
  },
  {
    id: 'deepend', name: 'Deep End', letter: 'D', main: '#fccc0a', trim: '#0b6f78', text: '#10262b',
    players: [
      P('Marco', 2, 1.86, [8, 9, 4, 5], '#d9a37b', {
        tag: 'Shoots with his eyes closed', hair: 'shaggy', hairCol: '#5a3a1e',
        body: { w: 0.92, m: 0.87, belly: 0, leg: 0.93, head: 1.05 }, face: { jaw: 0.8, nose: 1.45, nw: 0.8, lip: 0.85, chin: 0.85, brow: 1, eye: 1.2 },
        fit: { top: 'tee', short: 0.62, sock: 0.16, shoe: '#ff5b4a', gear: ['swimgoggles', 'zinc', 'wristL'] },
        wear: { top: '#0b6f78', alt: '#fccc0a', logo: 'MARCO', graphic: 'star', logoInk: '#0b6f78', hem: 1.04, rise: 1.1, bottom: '#fccc0a', balt: '#ff5b4a', bprint: 'board' },
        swag: { bounce: 1.25, lean: -0.02, arms: 1.2, idle: 'bop', party: 'marco', sore: 'hide', slam: 'blind', trip: 'reel', fall: 'flat' },
        says: { score: ['Marco!', 'Nothing but water'], dunk: ['I can\'t believe that worked'], block: ['Polo!'], steal: ['Found you'], burned: ['Fish out of water'], talk: ['Marcooo...'] } }),
      P('Cannonball', 10, 1.9, [7, 4, 10, 5], '#7b4a30', {
        tag: 'Everybody out of the way', hair: 'fro', hairCol: '#1c1210',
        body: { w: 1.22, m: 1.16, belly: 1.15, leg: 1.28, head: 1.05 }, face: { jaw: 1.14, nose: 0.9, nw: 1.4, lip: 1.25, chin: 0.8, brow: 1.1, eye: 1.15, beard: 'chin' },
        fit: { top: 'tank', short: 0.55, sock: 0.34, shoe: '#0b6f78', gear: ['band', 'wristL', 'wristR', 'kneeL'] },
        wear: { top: '#fccc0a', alt: '#0b6f78', alt2: '#ff5b4a', print: 'block', num: true, under: '#ffffff', bottom: '#0b6f78', balt: '#fccc0a', bprint: 'plaid' },
        swag: { bounce: 1.3, lean: 0.06, arms: 1.1, idle: 'bop', party: 'tuck', sore: 'flop', slam: 'splash', trip: 'windmill', fall: 'sit' },
        says: { score: ['Splash!'], dunk: ['CANNONBAAAALL!', 'Everybody wet?'], block: ['Pool\'s full'], steal: ['Yoink!'], burned: ['Belly flop'], talk: ['Incoming!'] } }),
      P('Lifeguard', 55, 2.05, [5, 6, 6, 10], '#b97750', {
        tag: 'No running. No scoring.', hair: 'visor', hairCol: '#3b2115', tips: '#c77f3e',
        body: { w: 1.02, m: 1.06, belly: 0, leg: 1.08, head: 0.97, fem: 1 }, face: { jaw: 0.86, nose: 0.9, nw: 0.9, lip: 1.1, chin: 1, brow: 1.1, eye: 0.85 },
        fit: { top: 'tank', short: 0.5, sock: 0.2, shoe: '#ffffff', gear: ['whistle', 'zinc', 'wristR'] },
        wear: { top: '#ff5b4a', alt: '#fccc0a', alt2: '#fccc0a', print: 'rib', logo: 'GUARD', graphic: 'box', logoInk: '#ff5b4a', bottom: '#0b6f78', balt: '#fccc0a', bprint: 'mesh' },
        swag: { bounce: 0.8, lean: 0, arms: 0.9, idle: 'crossed', party: 'whistle', sore: 'scold', slam: 'rescue', trip: 'reel', fall: 'roll' },
        says: { score: ['Adult swim'], dunk: ['Clear the pool'], block: ['NO DIVING', 'Out of the water!'], steal: ['Ten minute break'], burned: ['Slippery when wet'], talk: ['Walk, don\'t run'] } }),
    ],
  },
  {
    id: 'shore', name: 'Shore Leave', letter: 'S', main: '#9db4c6', trim: '#12284f', text: '#12284f',
    players: [
      P('Crackerjack', 43, 1.83, [9, 8, 4, 6], '#dca583', {
        tag: 'Back on board by midnight', hair: 'dixie', hairCol: '#8a4526',
        body: { w: 0.93, m: 0.92, belly: 0, leg: 0.94, head: 1.03 }, face: { jaw: 0.9, nose: 0.85, nw: 0.95, lip: 0.95, chin: 1.0, brow: 1.0, eye: 1.2, ear: 1.2 },
        fit: { top: 'tee', short: 0.62, sock: 0.24, shoe: '#17305c', gear: ['neckerchief', 'wristL'] },
        wear: { top: '#f7f5ef', alt: '#12284f', print: 'jumper', hem: 1.05, rise: 1.12, bottom: '#f7f5ef', balt: '#12284f', bprint: 'mesh', sockBand: '#12284f' },
        swag: { bounce: 1.45, lean: 0.02, arms: 1.15, idle: 'bop', party: 'salute', sore: 'swab', slam: 'hornpipe', trip: 'windmill', fall: 'flat' },
        says: { score: ['Aye aye!', 'Ship shape'], dunk: ['Anchors aweigh!'], block: ['Permission denied'], steal: ['Finders keepers, sailor'], burned: ['Man down'], talk: ['I ship out at midnight'] } }),
      P('Wave Off', 18, 1.9, [7, 5, 6, 9], '#7a4a30', {
        tag: 'Nobody lands without her say', hair: 'cranial', hairCol: '#1a1210',
        body: { w: 0.97, m: 1, belly: 0, leg: 1.04, head: 0.99, fem: 1 }, face: { jaw: 0.84, nose: 0.9, nw: 1.2, lip: 1.25, chin: 0.9, brow: 1.1, eye: 1 },
        fit: { sleeve: 'long', top: 'tee', short: 0.13, sock: 0.2, shoe: '#2b2f38', gear: ['goggles', 'paddles'] },
        wear: { top: '#f6c81e', alt: '#12284f', alt2: '#dfe6ea', print: 'hivis', bottom: '#2c4a80', balt: '#f6c81e', bprint: 'track' },
        swag: { bounce: 0.9, lean: 0.03, arms: 1, idle: 'crossed', party: 'waveoff', sore: 'grounded', slam: 'launch', trip: 'reel', fall: 'roll' },
        says: { score: ['Cleared to land', 'Three wire'], dunk: ['LAUNCH!'], block: ['Wave off! Wave off!'], steal: ['Not on my deck'], burned: ['Bolter...'], talk: ['Clear the deck'] } }),
      P('Mess Hall', 99, 2.13, [3, 5, 9, 9], '#c98f6a', {
        tag: 'Feeds three thousand, twice', hair: 'toque', hairCol: '#2a211d',
        body: { w: 1.28, m: 1.12, belly: 1.3, leg: 1.24, head: 1.04 }, face: { jaw: 1.18, nose: 1.3, nw: 1.4, lip: 1, chin: 0.75, brow: 1.5, eye: 0.85, beard: 'stache' },
        fit: { top: 'tee', short: 0.55, sock: 0.2, shoe: '#f5f1e6', gear: ['wristR'] },
        wear: { top: '#2c4a80', alt: '#f7f5ef', alt2: '#f7f5ef', print: 'apron', baggy: true, bottom: '#e9edf0', balt: '#3f5680', bprint: 'checks' },
        swag: { bounce: 0.5, lean: 0, arms: 0.7, idle: 'hips', party: 'stir', sore: 'smoke', slam: 'tray', trip: 'skate', fall: 'sit' },
        says: { score: ['Soup\'s on', 'Who wants seconds?'], dunk: ['ORDER UP!'], block: ['Kitchen\'s closed'], steal: ['Hands off my tray'], burned: ['Something\'s burning'], talk: ['You look hungry'] } }),
    ],
  },
  {
    id: 'huddled', name: 'Huddled Masses', letter: 'M', main: '#74cfb1', trim: '#8f3f1d', text: '#0c2f33',
    players: [
      P('Knockoff', 20, 1.8, [9, 7, 4, 7], '#b87a50', {
        tag: 'Genuine everything, five dollars', hair: 'foamcrown', hairCol: '#1d1413',
        body: { w: 0.9, m: 0.86, belly: 0.15, leg: 0.9, head: 1.05 }, face: { jaw: 0.88, nose: 1.3, nw: 1.15, lip: 0.95, chin: 0.8, brow: 1.45, eye: 1.15, ear: 1.15 },
        fit: { top: 'tee', short: 0.56, sock: 0.34, shoe: '#c4582c', gear: ['sling', 'wristR'] },
        wear: { top: '#fbf1d9', alt: '#b5532a', alt2: '#74cfb1', logo: 'LIBER-TEE', graphic: 'box', logoInk: '#0c2f33', baggy: true, bottom: '#74cfb1', balt: '#b5532a', bprint: 'mesh', sockBand: '#b5532a' },
        swag: { bounce: 1.4, lean: 0.07, arms: 1.2, idle: 'hustle', party: 'wares', sore: 'haggle', slam: 'statue', trip: 'reel', fall: 'flat' },
        says: { score: ['Two for ten!', 'No refunds'], dunk: ['That one\'s the real thing'], block: ['Get your own corner'], steal: ['Fell off a truck'], burned: ['Hey, I paid for that'], talk: ['Is that jersey even real?'] } }),
      P('Off Limits', 86, 1.93, [7, 5, 5, 10], '#6f4630', {
        tag: 'Please stay behind the rope', hair: 'ranger', hairCol: '#1b1210',
        body: { w: 0.94, m: 1.02, belly: 0, leg: 1.06, head: 1, fem: 1 }, face: { jaw: 0.9, nose: 0.95, nw: 1.3, lip: 1.3, chin: 0.95, brow: 1, eye: 0.9 },
        fit: { top: 'tee', short: 0.6, sock: 0.4, shoe: '#7a4a28', gear: ['badge', 'radio'] },
        wear: { top: '#bfe6d3', alt: '#1f5a52', alt2: '#8f3f1d', print: 'uniform', bottom: '#e6cd98', balt: '#1f5a52', bprint: 'cargo', socks: '#e9dcbb', sockBand: '#1f5a52' },
        swag: { bounce: 0.7, lean: -0.02, arms: 0.85, idle: 'patrol', party: 'tour', sore: 'radio', slam: 'stairs', trip: 'skate', fall: 'roll' },
        says: { score: ['And on your left, two points', 'Keep the group together'], dunk: ['Crown level. Watch your step'], block: ['Behind the rope!', 'Park\'s closed'], steal: ['I\'ll hold onto that'], burned: ['Sir. SIR.'], talk: ['Do you have a permit for that?'] } }),
      P('Last Boat', 5, 2.11, [4, 5, 8, 9], '#e3a585', {
        tag: 'Leaves at five, with or without you', hair: 'skipper', hairCol: '#ece8df',
        body: { w: 1.2, m: 1.14, belly: 0.6, leg: 1.12, head: 1 }, face: { jaw: 1.1, nose: 1.35, nw: 1.2, lip: 0.9, chin: 1.05, brow: 1.7, eye: 0.75, beard: 'full' },
        fit: { sleeve: 'long', top: 'tee', short: 0.13, sock: 0.2, shoe: '#23211f', gear: ['epaulets'] },
        wear: { top: '#8fdcc2', alt: '#17474b', alt2: '#f0c23a', print: 'peacoat', bottom: '#f6ead0', balt: '#17474b', bprint: 'track' },
        swag: { bounce: 0.5, lean: -0.05, arms: 0.65, idle: 'deck', party: 'watch', sore: 'spyglass', slam: 'anchor', trip: 'skate', fall: 'sit' },
        says: { score: ['Right on schedule', 'All ashore'], dunk: ['Drop anchor!'], block: ['You missed the boat'], steal: ['Mind the gap'], burned: ['Rough crossing'], talk: ['Next one\'s tomorrow'] } }),
    ],
  },
  {
    id: 'bloomers', name: 'Late Bloomers', letter: 'L', main: '#46a64a', trim: '#fff3d6', text: '#ffffff',
    players: [
      P('Wallflower', 12, 1.79, [8, 9, 4, 6], '#f0c8a2', {
        tag: 'Nobody picks her. Big mistake', hair: 'topknot', hairCol: '#241a1c',
        body: { w: 0.87, m: 0.8, belly: 0, leg: 0.94, head: 1.03, fem: 1 }, face: { jaw: 0.8, nose: 0.7, nw: 0.95, lip: 1.05, chin: 0.7, brow: 0.75, eye: 1.05 },
        fit: { sleeve: 'long', top: 'tank', short: 0.62, sock: 0.36, shoe: '#ff8fb0', gear: ['peony'] },
        wear: { top: '#3f9e47', alt: '#fff3d6', alt2: '#ff8fb0', print: 'floral', under: '#ffc4d2', bottom: '#fff3d6', balt: '#3f9e47', bprint: 'solid', socks: '#ffc4d2', sockBand: '#3f9e47' },
        swag: { bounce: 1.05, lean: 0.04, arms: 0.95, idle: 'shy', party: 'bouquet', sore: 'pluck', slam: 'bloom', trip: 'reel', fall: 'sit' },
        says: { score: ['Oh! Sorry', 'A dozen, long stem'], dunk: ['Full bloom!'], block: ['Not this row'], steal: ['Picked'], burned: ['He loves me not...'], talk: ['I brought you a wreath'] } }),
      P('Hive Mind', 40, 1.97, [6, 7, 5, 8], '#8a5839', {
        tag: 'Forty thousand assistants', hair: 'veil', hairCol: '#8d8783',
        body: { w: 0.95, m: 0.89, belly: 0, leg: 0.94, head: 0.99 }, face: { jaw: 0.76, nose: 1.2, nw: 1.35, lip: 1.15, chin: 1.15, brow: 1.15, eye: 0.85 },
        fit: { sleeve: 'long', top: 'tee', short: 0.13, sock: 0.2, shoe: '#7a5a34', gear: ['gauntlets'] },
        wear: { top: '#fbf3dd', alt: '#3f9e47', alt2: '#f2a922', print: 'comb', tuck: true, rise: 1.12, belt: '#3f9e47', bottom: '#fbf3dd', balt: '#3f9e47', bprint: 'track' },
        swag: { bounce: 0.75, lean: -0.01, arms: 0.7, idle: 'hum', party: 'waggle', sore: 'stung', slam: 'swarm', trip: 'windmill', fall: 'roll' },
        says: { score: ['Sweet', 'Easy now, girls'], dunk: ['The queen says hello'], block: ['Bzzt.'], steal: ['We talked it over'], burned: ['Don\'t run. They smell fear'], talk: ['Hold very, very still'] } }),
      P('Old Growth', 77, 2.18, [3, 4, 9, 10], '#d49a78', {
        tag: 'Planted here before the subway', hair: 'boonie', hairCol: '#7d3f22',
        body: { w: 1.29, m: 1.28, belly: 0.7, leg: 1.3, head: 1 }, face: { jaw: 1.15, nose: 1.45, nw: 1.5, lip: 0.9, chin: 1, brow: 1.8, eye: 0.8, beard: 'big', hang: 0.07 },
        fit: { top: 'tee', short: 0.13, sock: 0.2, shoe: '#6b4426', gear: [] },
        wear: { top: '#f3e2b4', alt: '#8c5a2c', alt2: '#3c8a42', print: 'overalls', tuck: true, rise: 1.12, belt: '#8c5a2c', bottom: '#3c8a42', balt: '#2c6b34', bprint: 'solid' },
        swag: { bounce: 0.35, lean: 0.01, arms: 0.55, idle: 'rooted', party: 'oak', sore: 'timber', slam: 'uproot', trip: 'skate', fall: 'flat' },
        says: { score: ['Mm. Good soil'], dunk: ['Pulled it up by the root'], block: ['Keep off the grass', 'No'], steal: ['Weeds'], burned: ['Timber'], talk: ['I knew you as a sapling'] } }),
    ],
  },
  {
    id: 'innings', name: 'Extra Innings', letter: 'E', main: '#f1e8cd', trim: '#16265a', text: '#16265a',
    players: [
      P('Cheap Seats', 4, 1.81, [7, 10, 4, 6], '#cf9670', {
        tag: 'Hits row Z from the first base line', hair: 'papercap', hairCol: '#4b2618',
        body: { w: 0.95, m: 0.94, belly: 0.25, leg: 1.08, head: 1.04, fem: 1 }, face: { jaw: 0.98, nose: 0.9, nw: 1.05, lip: 1.2, chin: 0.85, brow: 1.05, eye: 1.2 },
        fit: { top: 'tee', short: 0.5, sock: 0.42, shoe: '#16265a', gear: ['peanuts', 'wristR'] },
        wear: { top: '#f6eed6', alt: '#16265a', alt2: '#16265a', print: 'yoke', logo: 'PEANUTS', graphic: 'box', logoInk: '#f6eed6', bottom: '#f6eed6', balt: '#16265a', bprint: 'pin', socks: '#16265a', sockBand: '#f6eed6' },
        swag: { bounce: 1.15, lean: -0.01, arms: 1.1, idle: 'chew', party: 'pitch', sore: 'shells', slam: 'rowz', trip: 'windmill', fall: 'sit' },
        says: { score: ['PEANUTS! Getcha peanuts!', 'Pass it down the row'], dunk: ['Souvenir!'], block: ['Down in front!'], steal: ['Exact change, hon'], burned: ['Aw, ya bum'], talk: ['You paid to see this?'] } }),
      P('Backstop', 13, 1.92, [4, 6, 7, 10], '#a96f4a', {
        tag: 'Knees retired. He didn\'t', hair: 'catcher', hairCol: '#4a423f',
        body: { w: 1.24, m: 1.2, belly: 0.55, leg: 1.24, head: 1.03 }, face: { jaw: 1.18, nose: 1.25, nw: 1.35, lip: 0.95, chin: 1.2, brow: 1.5, eye: 0.8, beard: 'stubble', grit: 1 },
        fit: { top: 'tank', short: 0.5, sock: 0.2, shoe: '#23262f', gear: ['protector', 'shins'] },
        wear: { top: '#f6eed6', alt: '#16265a', alt2: '#16265a', print: 'pin', num: 'back', ink: '#f6eed6', under: '#16265a', bottom: '#f6eed6', balt: '#16265a', bprint: 'pin', socks: '#f6eed6' },
        swag: { bounce: 0.6, lean: 0.06, arms: 0.8, idle: 'mitt', party: 'signs', sore: 'popup', slam: 'slide', trip: 'skate', fall: 'sit' },
        says: { score: ['Right down the middle'], dunk: ['SAFE!', 'Block the plate, I dare you'], block: ['Yer out!', 'Not in my house'], steal: ['Caught ya leaning'], burned: ['Passed ball'], talk: ['Your mother blinked first'] } }),
      P('Seventh Stretch', 61, 2.15, [5, 7, 6, 8], '#eec6a8', {
        tag: 'Plays you on, plays you off', hair: 'maestro', hairCol: '#f0eeea',
        body: { w: 0.98, m: 0.86, belly: 0, leg: 0.92, head: 0.99 }, face: { jaw: 0.78, nose: 1.55, nw: 0.95, lip: 0.8, chin: 1.25, brow: 1.4, eye: 1.05, ear: 1.3 },
        fit: { sleeve: 'long', top: 'tee', short: 0.13, sock: 0.2, shoe: '#16265a', gear: ['rounds', 'bowtie'] },
        wear: { top: '#f6eed6', alt: '#16265a', alt2: '#16265a', print: 'waistcoat', hem: 1.05, rise: 1.14, bottom: '#f6eed6', balt: '#16265a', bprint: 'pin' },
        swag: { bounce: 0.85, lean: -0.03, arms: 0.9, idle: 'stretch', party: 'organ', sore: 'discord', slam: 'stops', trip: 'reel', fall: 'flat' },
        says: { score: ['Da da da DUM', 'Everybody clap your hands'], dunk: ['All the stops!'], block: ['Wrong note'], steal: ['I\'ll take the solo'], burned: ['Play him off'], talk: ['Any requests? A dirge?'] } }),
    ],
  },
];
