# Got Next

[![Got Next: a player soars toward the hoop at sunset on Chelsea Piers](assets/share.jpg)](https://bball.folkes.dev)

Fast 3-on-3 street basketball in the browser. Nine New York courts, nine crews, play to 21 and win by two.

**[Play it now at bball.folkes.dev](https://bball.folkes.dev)**, on a computer or a phone. There's nothing to install.

![Instant replay of a dunk at Chelsea Piers](docs/dunk.webp)

| | |
|---|---|
| ![Choosing a crew, a player and a subway stop](docs/crews.jpg) | ![A match on purple petals at the Botanical Gardens](docs/garden.jpg) |
| Pick a crew, then a court by its subway stop | The Botanical Gardens |
| ![A match on the Yankee Stadium infield](docs/stadium.jpg) | ![A match on the flight deck of the Intrepid](docs/intrepid.jpg) |
| Yankee Stadium | The flight deck of the Intrepid |
| ![Lightning strikes the losing crew under the Manhattan Bridge](docs/winner.jpg) | ![The end-of-game newspaper, with the score and player of the game](docs/paper.jpg) |
| Win the game and the losers get it: this time, lightning | The morning paper after every game |

The players, courts and cloth are all built in code. There are no 3D model files apart from the Statue of Liberty, which a script sculpts.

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

On a phone or tablet, controls appear on the screen. The stick shows up wherever your left thumb lands, and pushing it past the ring is Turbo. Shoot, Pass and Trick sit under your right thumb and change to Jump, Switch and Steal on defense. Party appears when your meter is full. Hold the phone sideways to see more of the court. Two players need a gamepad: player 1 takes the screen and player 2 the pad.

- Baskets count for one, or two beyond the arc. The arc lights up when one drops from out there. You can block shots even on the way down.
- Hold shoot to jump. A ring closes in around the ball; let go when it meets the colored band, at the top of the jump. If the ring stops outside the band you were early, inside it you were late. Better shooters get a wider band.
- Turbo at the rim dunks. Turbo and pass throws the lob. Turbo and steal is a shove.
- Keep Shoot held after take-off for your player's own signature dunk, or press Shoot while a lob is in the air. It fills the meter faster but is easier to block. To stop one, be at the top of your jump when they reach the rim.
- Press Trick while moving toward the attacking hoop to go between the legs, or away to go behind the back. Move up or down, or stand still, for a crossover. Hold Turbo and press Trick to spin.
- Crossovers are quick and cheap. A spin goes through a defender but takes a lot of turbo. Behind the back can't be stolen and makes room. Between the legs does little alone, but your next move is much more likely to drop your defender.
- Press Pass or Shoot during the final 0.2 seconds of a trick to queue your next move. Hold Turbo with the follow-up for a lob or a dunk in range.
- Tricks, dunks, steals and blocks fill the team meter. Press Block Party when it’s full. Your crew has 12 seconds to start a shot, dunk or alley-oop. A make adds one extra point and takes one from your opponent, down to zero. The first attempt spends the power even if it misses or gets blocked. An unused charge expires when the timer runs out.
- When a shot or dunk could win the game, the ball leaves a contrail. If it drops, the hoop erupts, lightning finds the losing crew, they freeze solid, or fireworks go up. You get a different one each game.
- For two players, gamepads are the better choice: many keyboards drop keys when several are held at once.

## City tour

Select your crew and choose **City tour** for a solo run against every other crew on its home court. After a win, sign one opponent. Select a bench player and then a starter to swap them before the next game. A loss lets you retry that stop.

Open **City tour** again in the same browser to resume. Recruitment and lineup changes save as you make them. Leaving during a match restarts that matchup at tip-off. **Start over** replaces the saved tour with a new one for the crew you have picked. **Run it** still starts a separate pickup game.

## Courts

Under the Manhattan Bridge, Chelsea Piers, a skyscraper rooftop, West 4th Street, an empty pool, the flight deck of the Intrepid, Liberty Island on the Fourth of July, the Botanical Garden in spring, and Yankee Stadium under the lights.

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
| `src/arc.js` | The glow round the arc when a shot from beyond it drops |
| `src/finale.js`, `spectacle.js`, `water.js` | The game-winning shot: its rules, and the contrail, volcano, lightning, ice, fireworks and water |
| `src/main.js`, `input.js`, `touch.js`, `guide.js`, `audio.js` | Menus, scoreboard, controls and sound |
| `src/mc.js`, `stands.js` | What the MC says and how the crowd reacts, and when |
| `src/analytics.js` | Vercel Web Analytics and Speed Insights. Counts screens seen, matches started and matches finished by mode and court, on the hosted game only |
| `assets/` | Music loops cut by `tools/loops.py`, effects built by `tools/audio.py` and `tools/stands.py`, the MC's lines recorded by `tools/mc.py`, and the Statue of Liberty (`liberty.bin`), sculpted by `tools/liberty.py`. Sources and licenses are in `assets/CREDITS.md` |

If a computer can't keep up, the game lowers its own resolution until it can.

## License

The code is under the [MIT License](LICENSE). Other people's work in this repo keeps its own terms: the music is CC BY, and [`assets/CREDITS.md`](assets/CREDITS.md) lists every sound with its source and license. Keep those credits if you reuse them.

The motion data was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

three.js (MIT) and the Bungee and Sedgwick Ave fonts (OFL) are included in `vendor/`.
