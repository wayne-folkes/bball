# Got Next

Fast 3-on-3 street basketball in the browser. Six New York courts, five crews, play to 21 and win by two.

## Run it

No build step and nothing to install:

```
npm start        # python3 -m http.server 8000
```

Then open http://localhost:8000. `npm test` runs the rules tests.

## Play

| | 1 player | 2P, player 1 | 2P, player 2 | Gamepad |
|---|---|---|---|---|
| Move | WASD | WASD | Arrows | Stick |
| Shoot, dunk / Jump | J | F | , | X |
| Pass / Switch | K | G | . | A |
| Trick / Steal | L | H | / | B |
| Turbo | Shift | Left Shift | Right Shift | Triggers |
| Block Party | I | T | M | Y |

- Baskets count for one, or two beyond the arc. You can block shots even on the way down.
- Let go of shoot at the top of the jump.
- Turbo at the rim dunks. Turbo and pass throws the lob. Turbo and steal is a shove.
- Tricks, dunks and blocks fill your meter. When it's full, start a Block Party.
- For two players, gamepads are the better choice: many keyboards drop keys when several are held at once.

## Courts

Under the Manhattan Bridge, Chelsea Piers, a skyscraper rooftop, West 4th Street, an empty pool, and the flight deck of the Intrepid.

## How it's put together

| File | What it does |
|---|---|
| `src/sim.js`, `src/ai.js` | The game itself: rules, movement, computer players. No graphics, so it can be tested on its own |
| `src/teams.js` | Crews, players, ratings and lines |
| `src/players.js`, `body.js`, `face.js`, `poses.js` | Character models and hand-made poses |
| `src/moves.js`, `motion.js` | Recorded basketball motion and how it's picked. `motion.js` is built by `tools/mocap.py` |
| `src/courts/` | One file per court |
| `src/kit.js`, `crowd.js` | Shared parts for building courts |
| `src/stage.js`, `post.js`, `mirror.js` | Camera, lighting, ink outlines, glow and wet floors |
| `src/main.js`, `input.js`, `guide.js`, `audio.js` | Menus, scoreboard, controls and sound |
| `assets/` | Music and effects, built by `tools/audio.py`. Sources and licenses are in `assets/CREDITS.md` |

If a computer can't keep up, the game lowers its own resolution until it can.

The motion data was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

three.js (MIT) and the Bungee and Sedgwick Ave fonts (OFL) are included in `vendor/`.
