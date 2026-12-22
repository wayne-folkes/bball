# Got Next · streetball audit and handoff

Original baseline d96aa9d. The comparisons below describe that baseline. Run `npm test` and `npm start`. Compare the opening matchup with `/tools/lineup.html?crew=0&pose=idle`, then try crews 1–4, view=side, back and face. Use the same viewport before and after.

## Where things stand (22 December 2026)

Everything below marked done is committed on `main`. Vercel builds each push. `main` is not the repository's default branch on GitHub, which is still `claude/nice-mendel-eu4dkj` and is behind.

- **Just finished:** the 15-player model audit, and the team select speed and memory work. See the two handoffs below. All 57 tests passed at that point.
- **Also finished:** the circular shot meter with easier timing, in `src/meter.js`, `src/sim.js`, `src/main.js` and `index.html`. All 67 tests pass. The timing numbers are under P1. How it feels to play belongs in the playtest.
- **Still to confirm:** the owner's Safari had killed the tab for using too much memory. The fix was measured in Chromium only, so Safari needs a long idle spell on team select.
- **Next:** the solo and co-op playtest in P0, which needs people. Then the saved tour loop in P2, the first open item an agent can build alone.

## P0 · Players and rules

[RIMLIGHT](https://claude.ai/artifact/3xUWGCyoGdUb1vcoyVJ4Qv) observations cover its main menu and Pick-Up selector. Its low dribble silhouette and isolated, ball-in-hand player make the clothes and gesture readable. A long, loose jersey overlaps wide folded shorts. The narrow calves and chunky shoes accentuate the flare. Got Next has expressive hair, accessories and custom kits, but a round exposed hip piece, nearly straight legs and stiff waists make even different builds look assembled.

- [x] Reshape shorts and pants in src/body.js. Blend the seat into fuller folded legs, flare basketball hems and bind long pants through the knee. Check a bent stance and the short and long cuts.
- [x] Give uncropped jerseys a loose, folded lower edge that overlaps the waistband. Preserve cropped kits.
- [x] Push signature poses and faces. Give each crew a ball handler in a low asymmetric stance, vary gaze and mouth expression, and check neck, shoulder and hand contact in close-up and replay.
- [x] Enforce win by two in score events, game end and instructions. Cover deuce and a Block Party swing.
- [x] Permit blocks on descending shots until rim resolution. Test early, late and out-of-reach contests.
- [x] Balance CPU defense in solo and co-op. Allow time to set up, reduce swipe and shove frequency, and keep drives contested. Sprinting no longer converts a normal CPU reach into a shove. Downed and stumbling players no longer contest jumpers.
- [x] Teach AI defenders to time jumps for descending shots at the basket. Only one nearby defender can commit per shot. CPU opponents attempt this less often against human teams.
- [ ] Playtest full solo and co-op games with new and experienced players. Check whether early pull-ups are too easy, whether drives still feel crowded and whether five seconds of backcourt space is enough. Record crew, score, steals and blocks before further tuning.

Full court, six players, untimed play, ones and twos, and foul-free shoving already work. At baseline src/sim.js ends at 21 even with a one-point lead and blocks only during the first 0.34 seconds.

- [x] Redesign Sixth Ave’s face. A fuller jaw, relaxed lids, rounder irises and a closed-mouth half-smile replace the wide grin. Compare her at `/tools/lineup.html?crew=3&only=0&view=face` and in the opening menu.
- [x] Inspect the seat seam and knee clipping on deep cuts. The seat closes on every crew, bellies no longer push shorts through the back of the jersey, and knee pads follow the bent knee. Check with `/tools/lineup.html?crew=0&pose=cut&view=back`.

### Defense balance handoff

Run `node tools/defense.js` for 400 fixed-input solo possessions per scenario across all 20 ordered crew pairings. Each crew’s first player handles the ball. Compare with e056813 using the same script. These drills measure pressure, not win rates or human difficulty.

| Scenario | Measure | Before | After |
| --- | --- | ---: | ---: |
| Backcourt hold, 3 seconds | Held frames with a defender within 1.35 m | 96% | 0% |
| Perimeter hold, 3 seconds | Held frames within 1.35 m | 96% | 31% |
| Perimeter hold | Successful shoves / steals | 59 / 83 | 5 / 22 |
| Straight turbo drive, 1 second | Held frames within 1.35 m | 95% | 92% |
| Pull-up after 0.8 seconds | Releases / blocks | 357 / 60 | 400 / 44 |
| Wing pass after 0.8 seconds | Steals including before the pass | 62 | 23 |

Opponent spacing tightens over 2.2 seconds after crossing half court. Passing does not restart the window. Backcourt pressure returns after five seconds of possession. Shared movement, interception odds and human controls are unchanged. See `test/defense.test.js` for timing and mode coverage.

### Visual pass handoff

The selector previews one home player at a time with a live routine: planted feet, shifting weight, a dribble the hand stays on, crossovers, between-the-legs and behind-the-back moves, a signature gesture for the free hand, looks, blinks and changing faces. src/routine.js decides what happens when, and src/showcase.js solves the limbs. Step through it with `/tools/lineup.html?crew=0&only=0&show=2&step=0.15&n=8`. Click roster names or use the featured row with left/right. Previewing a player keeps the entire crew in the game. The camera adjusts to the center lane on tablets and a stacked layout on phones. Signature gestures reuse the celebrations in src/poses.js.

Checked all five crew leads, desktop and narrow layouts, face close-ups, bridge gameplay, `/#replay-hold` and `/#replay-shot-hold`. Compared against RIMLIGHT’s Pick-Up player focus, warm/cool separation and dark reflective court. The bridge is the first court with retuned lamps and bloom. Skin shadow detail applies to every player. RIMLIGHT still uses deeper body twists and more varied clothing silhouettes.

### Player model handoff

All 15 players share the body code in `src/body.js`, so fix a fault at its shared cause and then look at everyone. Compare front, side, back and raised arms (`&arms=-2.95,0.14,0,-0.1`) in `/tools/lineup.html`.

- Shoulders use two extra bones, `lSd` and `rSd`, which turn half as far as the arm. `halfway()` in `src/players.js` picks that half. A plain quaternion half flips the shoulder over mid-game, though never on team select, so test arm changes over whole CPU games as `test/handling.test.js` does.
- After a move the ball glides back to the hand. That glide is stored relative to the body, otherwise the ball lurches coming out of a spin.
- The outline fades out where the legs meet (`crotchInk`), or it shows as a dark sliver.

### Performance handoff

| Team select | Before | After |
| --- | ---: | ---: |
| Memory after browsing crews and courts | 930 MB | about 260 MB |
| Memory in a 6K window | 1,310 MB | about 350 MB |
| Time to draw a frame, 5K window | 33 ms | about 17 ms |
| Time to draw a frame, 6K window | 47 ms | about 14 ms |

Memory is the total `/tools/perf.html` counts, not what the browser reports. If the browser pane is hidden it runs at about one frame a second, so time work with `perf.gpu()` or step the game by hand.

- `canvasTex` in `src/toon.js` empties its canvas once uploaded. Pass `{ keep: true }` for any texture that is redrawn or cloned.
- `keepParts` frees every player outside the current game. On team select `stage.ballers` holds nulls for players not yet shown.
- `sharpness()` in `src/stage.js` caps drawing at 3.6 million pixels.
- After 60 seconds without input, menus draw every other frame. Matches and replays don't.
- If the browser drops the graphics context the page reloads, which loses a match in progress.
- Still open: switching courts can hitch for 0.1 to 0.3 seconds, mostly while shaders compile.

## P1 · Presentation and control

- [x] Build a clearer shot meter that makes timing easier. A ring closes on a band around the ball; let go when they meet. The band is drawn as wide as the real perfect window. The ring freezes outside the band for early and inside for late, with a word beside it, and it shrinks for far-side shooters. The perfect window went from 45 ms either way for everyone to 50 ms plus 3 ms per shooting point for people (59 to 77 ms across the roster), and anywhere inside it now counts the same. The best possible make chance is unchanged. `TIMING` in `src/sim.js` holds the numbers. The CPU keeps the old ones, and 18 seeded games played out identically. `test/meter.test.js` guards it.
- [x] Pull the match camera back so player positions read. It sits 8.6 m up and 17 m back, leans toward your own player and keeps all six in view about 80% of the time on a wide window, up from 33%. `VIEW` in `src/stage.js` holds the numbers and `test/camera.test.js` guards them. Players are drawn smaller, so size labels and meters for that.
- [x] Hang real chain nets on every court, with the chain sound on every make, so Chain Link's “Hear that? Chains.” is true anywhere. `chainNet()` in `src/kit.js` builds the links. `assets/sfx/swish.mp3` is no longer used.
- [x] Focus crew selection. RIMLIGHT separates portraits, a huge nickname and stats around one lit player against halftone and a glowing arc. Our six players compete with bright windows, ads and opaque stat boxes. Keep the subway selector, dim the scenery, frame the selected player head to toe and move stats clear of legs.
- [x] Test a lighting pass under the bridge. The reference uses dark wet pavement, warm pools of light and a narrow contrasting edge on saturated kits. Reduce broad purple fill and background glare in src/stage.js and post.js. Check ball and skin readability during play before extending to other courts.
- [x] Review remaining venues separately for glare and player contrast. Preserve each court’s own palette. Near-white scenery fell from 8.6% to 4.1% on the rooftop, 17.2% to 10.5% on the Intrepid, 6.9% to 4.7% at the piers and 4.1% to 3.0% in the pool. The rooftop sign no longer mirrors across the floor, and the pool lamps sit low so they can’t pass for the ball. West 4th needed nothing. The bridge now loses the most player outline to its background (14%, others 3–6%). Compare courts with `/tools/venues.html`.
- [x] Audit all 15 player models for shared faults. Closed collars cover the neck, chains lie on the chest, sleeves are one cloth from the shoulder and keep their shape overhead, and pants close cleanly at the seat. Check with `/tools/lineup.html?crew=0,1,2,3,4&only=0,1,2,3,4&show=0&view=front`; `test/body.test.js` guards the collar, head size and mesh.
- [x] Cut memory and drawing cost on team select. Only the players on screen stay loaded, picture canvases are emptied once uploaded, and big windows are drawn at about a laptop's pixel count. Measure with `/tools/perf.html` and `perf.now()` in the console.
- [x] Map direction and turbo to deliberate trick choices in src/sim.js and guide.js. CPU handlers still pick at random. Retain turbo lobs, shoves and dunks. Test crossover into lob and spin into finish.
- [x] Turn Block Party into a recognizable special attempt. Tricks, steals and blocks already charge it. A 12-second boost rewards the next make with an extra point and takes one away down to zero. Give the attempt a distinct gather, finish and scoreboard reaction, and specify consumption on miss or block. The first attempt spends the whole meter, make or miss, and its own finish adds nothing toward the next one. How it feels to play still belongs in the playtest above.

## P2 · Reasons to come back

- [ ] Build one saved tour loop from the current exhibition mode. Win, recruit one defeated player, set a trio, reload and face the next crew. Then add cities beyond the six NYC venues and a creator with earned upgrades.
- [ ] Give the five fictional crews signature rivals and unlockable original legends. There is no NBA roster. Treat real pro appearances as a separate content decision.
- [ ] Add an original voiced MC for steals, streaks, lead changes and game point with cooldowns and music ducking. Keep player trash talk, reactive crowds and the four music loops.
