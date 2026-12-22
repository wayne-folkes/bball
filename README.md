# Got Next

Fast 3-on-3 street basketball in the browser. Six New York courts, five crews, first to 21.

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
| `src/players.js`, `body.js`, `face.js`, `poses.js` | Character models and animation |
| `src/courts/` | One file per court |
| `src/kit.js`, `crowd.js` | Shared parts for building courts |
| `src/stage.js`, `post.js`, `mirror.js` | Camera, lighting, ink outlines, glow and wet floors |
| `src/main.js`, `input.js`, `audio.js` | Menus, scoreboard, controls and sound (all synthesized) |

If a computer can't keep up, the game lowers its own resolution until it can.

three.js (MIT) and the Bungee and Sedgwick Ave fonts (OFL) are included in `vendor/`.
