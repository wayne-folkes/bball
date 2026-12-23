# Got Next · streetball audit and handoff

Run `npm test` and `npm start`. Compare the same viewport and pose before and after each model change. Use [RIMLIGHT](https://claude.ai/artifact/3xUWGCyoGdUb1vcoyVJ4Qv) for the silhouette, expression and lighting comparison.

## Checkpoint · 22 December 2026, evening

Everything below is on `main`. `npm test` covers it. Start with the open P0 items.

- **Clothing** is a small particle cloth (`src/fabric.js`, class `Drape`): shirt, two short legs and two sleeves per player, 12 points round by 4 down, stepped at about 120 Hz from `Baller.update()`, so it runs in matches, replays, celebrations and team select. Offsets travel in 60 spare bones at the end of the skeleton. Six players cost about 0.9 ms a frame in Node. Shorts can ride about 7 cm up the leg and no further, and the thigh carries on well up inside them, slimmer than the shape the cloth wraps round. Long trousers (Toll Booth, Riptide, Landlord) have modelled folds and a break over the shoe, and move from just above the knee down, within a few centimetres so the hem stays on the ankle. `split()` keeps the two legs' hems on their own sides.
- **Muscle** is sculpted by `armSwell` and `legSwell` in `src/anatomy.js` and inked by one shared texture, `inkMap()`.
- **Hands** have thick tapering fingers, a two-joint fold and a thumb bone (`lTh`, `rTh`) that follows the fist by itself. Check them at `/tools/hands.html?only=Dock`.
- **Stances**: `CARRY` in `src/routine.js` gives each player their own idle on team select. Keep every palm on the ball; `test/showcase.test.js` checks it.
- **Shot meter**: the ring is gone. A slim arc fills beside the shooter, on the side away from the hoop. `src/meter.js`.
- **Playtest, 22 December** (a child, one session): the pace was a little fast, shots went in from behind the backboard, and perfect timing wasn't worth enough. So `PACE = 0.9` in `src/main.js` slows a match without touching the rules. `noAngle()` in `src/sim.js` means nothing goes in from behind the board, and the meter shows no zone there. For people, a perfect release makes up 60% of the missing chance (open deep shot 64% to 80%), and `pressure()` shrinks the perfect window by 30% with a defender close and 50% with a hand up. CPU odds are unchanged. Crews still win 48–56% over 1,500 simulated games. Needs a second playtest.
- **Playtest, 23 December** (Wayne): tip-off timing is better. Some signature dunks were found without being told. Dribble tricks feel like mashing one button while random things happen. In `startTrick()` in `src/sim.js`, the move depends on the stick direction at the moment of the press (across: crossover, away: behind the back, toward the hoop: between the legs, turbo: spin), which nothing on screen explains. Whether it beats the defender is a dice roll, and from the third trick in a possession so is losing the ball.
- **Timed passes** (new): tap for an ordinary pass, or hold and let go at 0.3 s for a faster one that is hard to steal. Late passes are slower and riskier. Numbers are in `PASS` in `src/sim.js`. CPU passes are unchanged. Not yet playtested by people.
- **Inbounds**: after scoring on a human crew the CPU gets back over half court (`getBack` in `src/ai.js`). Over 60 scripted games, inbound passes stolen in the air fell from 16.5% to 1.4%.
- **Dunks** aim at the real hoop. `reachRim()` in `src/players.js` bends the arms (and moves the body when they can't reach) so the ball goes down through the ring, then both hands hold the front of it. The poses only need to be roughly right. Check every style at `/tools/dunk.html?only=Tugboat` and the grip in `test/dunk.test.js`. Odds are in `DUNK` in `src/sim.js`: 82–87% go in, up from 52–60%.
- **Signature dunks** (new): all 15 players have their own, as keyframes in `src/dunks.js`. Rules are in `SIGNATURE` in `src/sim.js`: keep Shoot held after take-off, or press it while a lob is in the air. It pays 18 style against 11 (26 against 20 on a lob), but flies 24% longer, and a defender near the top of their jump is 2.1 times as likely to block it. Check them at `/tools/dunk.html?crew=0`. Not yet playtested by people.
- **Reactions** (new): `SORES`, `TRIPS` and `FALLS` in `src/poses.js` say how each player takes being scored on, blocked or robbed, crossed over and knocked down. Blockers do their own celebration. `gesture()` in `src/players.js` decides when; never with the ball or on the run. Check them at `/tools/moods.html?crew=0`.
- **Heads** stay apart in tight defense: `apart()` in `src/players.js` leans whoever hasn't got the ball back from the hips. Overlaps fell from 5.5% to about 2% of close frames, and what is left is players brushing past at a run.
- **Tricks** each have a job. Numbers are in `TRICKS` in `src/sim.js`. Crossover: quick and cheap, but easier to steal. Spin: goes through a body, costs a third of the turbo bar. Behind the back: can't be stolen, leaves them flat-footed for 0.3 s and opens about 2.1 m of room, seldom drops anyone. Between the legs: weak alone, makes the next move 2.3 times likelier to drop a defender if it comes within 1.5 s and before the ball changes hands. CPU handlers choose in `pickMove` in `src/ai.js`. Not yet playtested by people.
- **Feet** are planted by `Baller.plant()`, and `src/ground.js` draws a soft dark patch under each shoe, body and ball in one call.
- **Camera**: `Stage.keepIn()` slides, then pulls back, to hold the ball and its handler or receiver in the picture in every corner. `test/camera.test.js` covers all corners at three screen shapes.
- **Liberty Island** (new): the statue is a distance-field sculpture baked by `tools/liberty.py` (its first lines say how to run it) into `assets/liberty.bin`, which `src/courts/liberty.js` fetches after the court is built. `harbour()` there runs the boats and the helicopter.
- **Game-winning shot** (new): `forTheWin()` in `src/finale.js` spots an attempt that would end the game, and the ball trails a contrail whether or not it goes in. The bucket then sets off `game.finale`: volcano, lightning, freeze, fireworks or splash, in turn. The sim knocks down or freezes each loser (`p.hit` is the seconds since it reached them), so the tape has it and the replay matches. The ice shatters `THAW` seconds after it forms, which falls just after the replay, and the end screen waits for the last block to go. `src/spectacle.js` draws it all from the game state. The splash also reaches the camera `LENS` seconds in: `Post.wet()` runs water down the lens in the final pass. To add another, put its name in `FINALES`, its timing in `hitTimes`, its tint in `LOOK`, a method of the same name on `Spectacle`, and a sound in `FINALE_SOUND`. See one at `/#winner-volcano`, `/#winner-lightning`, `/#winner-freeze`, `/#winner-fireworks` or `/#winner-splash`, with `-dunk` to win it that way. Global flashes stay at three a second or fewer, and reduced motion turns off the shake and flashes. Not yet playtested.
- **Lost graphics context** no longer reloads the page. After 10 seconds without it, a Reload button appears. Browsing courts builds the next one behind the old one.

## Current priorities · 22 December 2026

### P0 · Character quality

- [x] Frame all 15 postgame portraits around the posed player. Check Tugboat’s raised fist and opposite forearm at `/tools/portraits.html?only=Tugboat`, then compare the roster at `/tools/portraits.html`.
- [x] Curl fingertips into the palm for fists while keeping the pointing index independent.
- [x] Reshape eyes and expressions in close-up. Correct stretched pupils, add lid shadow and vary the jaw and smile during celebrations.
- [x] Vary fit and folds across jerseys, hoodies, mesh shorts, board shorts and cargo cuffs.
- [x] Shift weight onto the outside leg and rotate shoulders against the hips in the team selector.
- [x] Add delayed jersey, sleeve and shorts movement on team select. Narrow the openings and tilt short hems toward gravity when a knee lifts. Check Sixth Ave at `/tools/lineup.html?crew=3&only=0&show=6,6.2,6.4`.
- [x] Extend the fabric response to matches and replays. Shorts hang from a raised thigh instead of flaring, and cloth recovers from spins and cuts.
- [x] Rebuild the hands: thicker fingers, a fist that closes and a thumb that wraps.
- [x] Give long trousers folds and a break at the shoe.
- [x] Put hands on the rim in every dunk, plant feet on the floor and ground players with contact shadows.
- [x] Give long trousers some movement of their own.
- [x] Refine Sixth Ave's neck and head proportions, and model ears with some shape on everyone.
- [x] Keep players' heads apart when one guards another tightly.
- [x] Look at every player's shorts and shirt hems on narrow stances, where two legs' hems can overlap.
- [x] Tidy close-ups. Straps and glasses go over the tops of the ears, and full beards run back along the jaw and thin out instead of stopping dead. Check with `/tools/heads.html?only=Padlock,Carpool,Tugboat`.
- [x] Improve contrast under the Manhattan Bridge. Average outline loss fell from about 17.4% to 9.9% across eight default frames at `/tools/venues.html?court=bridge`, using rounded frame captions. This sample differs from the earlier venue comparison below.
- [x] Tell every build apart in motion. The recordings played the same on everybody, so `src/manner.js` now gives each player their own run, guard and follow-through. Check in flat black with `/tools/shapes.html`. The bridge's asphalt is a step lighter: with the two darkest crews (`/tools/venues.html?court=bridge&crews=2-3&t=8,12,16,20,24,28`) outline loss fell from 18.6% to 12.6%.
- [x] Give each player distinctive celebrations and reactions to getting crossed, blocked or scored on.

### P0 · Match accuracy, performance and feel

- [x] Replace the opening loose ball with a timed center jump, tap-back and first possession call. First fresh Shoot tap on JUMP wins. Either teammate can tap in co-op. The camera pulls back for players far from the ball.
- [x] Smooth poses on 120 Hz screens. Clocks, speed and facing are blended between steps like positions, for drawing only (`src/between.js`), and replays use the same code.
- [ ] Playtest tip timing on physical controllers and in local multiplayer (solo timing feels better, 23 December). Check countdown overlap with player labels and make missed timing easier to understand.

- [x] Explain Block Party scoring in the recap. Preserve individual points and show team deductions in the box score. `test/recap.test.js` covers the 19–20 to 21–19 finish, deductions on both sides and the zero floor.
- [ ] Confirm Safari survives a long idle on team select and repeated crew and court changes at large window sizes. The earlier memory results were measured in Chromium.
- [x] Reduce the court-switch hitch. The old court stays up while the next is built, uploaded and compiled. The longest single task is now 18–62 ms, down from a 55–152 ms freeze, measured by driving frames by hand in Chromium. Peak memory while switching rose from 424 to 555 MB.
- [x] Split court painting and geometry in `src/courts/*.js` over several frames. Driving all nine switches by hand in headless Chrome, the longest build slice per court fell from 18.3–59.0 ms to 3.9–6.7 ms. Peak tracked memory in the same run fell from 495.6 to 481.2 MB.
- [x] Recover from WebGL context loss without losing the match. Checked in Chromium with `WEBGL_lose_context` on team select, mid-match, in replays and on the recap.
- [ ] Check that recovery in Safari and Firefox, and after a real graphics driver reset.
- [ ] Play full solo and co-op games with new and experienced players. Record crews, scores, steals, blocks and shot timing under pressure. Check early pull-ups, crowded drives, five seconds of backcourt space, meter readability, timed passes and Block Party use before retuning.

### P1 · Saved tour

- [x] Save a local solo tour. City tour visits every rival crew at home. The winning basket saves the recruitment choice as pending, signing adds one player to the bench, and lineup swaps persist before the next stop. A loss retries the same opponent. Reopening an unfinished game restarts that stop.
- [ ] Create a player with appearance, clothing, attributes, skills and earned upgrades that persist across games.
- [x] Add three courts: Liberty Island, the Botanical Garden and Yankee Stadium. Each now has a home crew and its own City tour stop.
- [x] Give the newer venues rival crews of their own: Shore Leave (the Intrepid), Huddled Masses (Liberty Island), Late Bloomers (Botanical Gardens) and Extra Innings (Yankee Stadium). A new tour now has eight stops. A tour saved earlier keeps the stops it started with.
- [ ] Add unlockable original legends.

### P2 · On-court choices

- [x] Give the four directional tricks distinct costs and benefits: a quick low-cost crossover, a spin through pressure, a protected behind-the-back escape and a between-the-legs combo setup. In simulated games no single habit wins outright, and repeating crossovers, behind the back or between the legs all possession loses (43–44% of games).
- [ ] Rework dribble tricks so the player chooses the move and earns the result: see the 23 December playtest above. Reward timing and reading the defender over dice rolls, make mashing clearly worse, and show why a move worked or failed.
- [ ] Playtest the tricks with people. CPU crews win about as often without tricks as with them, before and after this change, so check that a well-timed move feels worth it.
- [x] Add signature dunks, signature finishes on alley-oops, and a timed jump that stops them.
- [ ] Playtest signatures (some were found unaided, 23 December): are they worth the risk, and can a person read one in time to block it?
- [ ] Use playtest results to set selectable difficulty levels. Repeat the defense drills below and compare human results for each level.

### P3 · Sound and atmosphere

- [x] Add an original voiced MC for steals, streaks, lead changes and game point. Who gets called, and when, is in `RULES` in `src/mc.js`; `test/mc.test.js` covers it. Players and crews are called by name. The music drops to 30% under a line and the crowd to 55%. `tools/mc.py` records the lines, so run it after changing any words.
- [ ] Playtest the MC and the crowd with people: does either get tiresome over a whole City tour, and is the balance with the music right? The levels were set by measurement, not by ear.
- [x] Replace the generated tunes with real recordings. Hip-hop tracks by Alex-Productions (CC BY 3.0), and since then five from ccMixter, are cut into seamless loops by `tools/loops.py`; tempo and length are in `TRACKS` in `src/audio.js`. The license needs the credit in `assets/CREDITS.md` and on the help screen to stay. For more tracks, use CC BY or CC0, not NC, ND or SA.
- [x] Expand the music and vary crowd responses by game situation. The four loops already held nearly everything in their originals, so five more CC BY tracks were added instead and every court has its own. `src/stands.js` decides what the crowd does: the locals back the home crew, groan at the visitors, stamp at game point and hold their breath on a shot that could win it. Trash talk and the MC wait for each other. New noises come from `tools/stands.py`.

## Historical notes

The original audit started at `d96aa9d`. The handoffs below record earlier measurements and decisions. Use the priority list above for remaining work. For model checks start at `/tools/lineup.html?crew=0&pose=idle`, then try crews 1–4 and side, back and face views.

## Earlier handoffs · Players and rules

[RIMLIGHT](https://claude.ai/artifact/3xUWGCyoGdUb1vcoyVJ4Qv) observations cover its main menu and Pick-Up selector. Its low dribble silhouette and isolated, ball-in-hand player make the clothes and gesture readable. A long, loose jersey overlaps wide folded shorts. The narrow calves and chunky shoes accentuate the flare. Got Next has expressive hair, accessories and custom kits, but a round exposed hip piece, nearly straight legs and stiff waists make even different builds look assembled.

- [x] Reshape shorts and pants in src/body.js. Blend the seat into fuller folded legs, flare basketball hems and bind long pants through the knee. Check a bent stance and the short and long cuts.
- [x] Give uncropped jerseys a loose, folded lower edge that overlaps the waistband. Preserve cropped kits.
- [x] Push signature poses and faces. Give each crew a ball handler in a low asymmetric stance, vary gaze and mouth expression, and check neck, shoulder and hand contact in close-up and replay.
- [x] Enforce win by two in score events, game end and instructions. Cover deuce and a Block Party swing.
- [x] Permit blocks on descending shots until rim resolution. Test early, late and out-of-reach contests.
- [x] Balance CPU defense in solo and co-op. Allow time to set up, reduce swipe and shove frequency, and keep drives contested. Sprinting no longer converts a normal CPU reach into a shove. Downed and stumbling players no longer contest jumpers.
- [x] Teach AI defenders to time jumps for descending shots at the basket. Only one nearby defender can commit per shot. CPU opponents attempt this less often against human teams.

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

The selector previews one home player at a time. They come up standing in their own idle, toss the ball three times, let the last one bounce and sink into their dribble (`entrance()` and `stand()`, about 4 s). Then a live routine takes over: planted feet, shifting weight, a dribble the hand stays on, crossovers, between-the-legs and behind-the-back moves, a signature gesture for the free hand, looks, blinks and changing faces. src/routine.js decides what happens when, and src/showcase.js solves the limbs. Step through it with `/tools/lineup.html?crew=0&only=0&show=2&step=0.15&n=8`; times count from the first toss, so the dribbling starts at about 4. Click roster names or use the featured row with left/right. Previewing a player keeps the entire crew in the game. The camera adjusts to the center lane on tablets and a stacked layout on phones. Signature gestures reuse the celebrations in src/poses.js.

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
- `keepParts` frees every player outside the current game. Team select shows all three of your crew, with the two you haven't picked standing dimmed at the back. They are built just after the star, so `stage.ballers` can hold nulls for a moment. This costs about 29 MB at boot and nothing extra after browsing.
- `sharpness()` in `src/stage.js` caps drawing at 3.6 million pixels.
- After 60 seconds without input, menus draw every other frame. Matches and replays don't.

## Earlier handoffs · Presentation and control

- [x] (Replaced on 22 December by the slim arc described at the top.) Build a clearer shot meter that makes timing easier. A ring closes on a band around the ball; let go when they meet. The band is drawn as wide as the real perfect window. The ring freezes outside the band for early and inside for late, with a word beside it, and it shrinks for far-side shooters. The perfect window went from 45 ms either way for everyone to 50 ms plus 3 ms per shooting point for people (59 to 77 ms across the roster), and anywhere inside it now counts the same. The best possible make chance is unchanged. `TIMING` in `src/sim.js` holds the numbers. The CPU keeps the old ones, and 18 seeded games played out identically. `test/meter.test.js` guards it.
- [x] Pull the match camera back so player positions read. It sits 8.6 m up and 17 m back, leans toward your own player and keeps all six in view about 80% of the time on a wide window, up from 33%. `VIEW` in `src/stage.js` holds the numbers and `test/camera.test.js` guards them. Players are drawn smaller, so size labels and meters for that.
- [x] Hang real chain nets on every court, with the chain sound on every make, so Chain Link's “Hear that? Chains.” is true anywhere. `chainNet()` in `src/kit.js` builds the links. `assets/sfx/swish.mp3` is no longer used.
- [x] Focus crew selection. RIMLIGHT separates portraits, a huge nickname and stats around one lit player against halftone and a glowing arc. Our six players compete with bright windows, ads and opaque stat boxes. Keep the subway selector, dim the scenery, frame the selected player head to toe and move stats clear of legs.
- [x] Test a lighting pass under the bridge. The reference uses dark wet pavement, warm pools of light and a narrow contrasting edge on saturated kits. Reduce broad purple fill and background glare in src/stage.js and post.js. Check ball and skin readability during play before extending to other courts.
- [x] Review remaining venues separately for glare and player contrast. Preserve each court’s own palette. Near-white scenery fell from 8.6% to 4.1% on the rooftop, 17.2% to 10.5% on the Intrepid, 6.9% to 4.7% at the piers and 4.1% to 3.0% in the pool. The rooftop sign no longer mirrors across the floor, and the pool lamps sit low so they can’t pass for the ball. West 4th needed nothing. In that earlier sample the bridge lost the most player outline to its background (14%, others 3–6%). Compare courts with `/tools/venues.html`.
- [x] Audit all 15 player models for shared faults. Closed collars cover the neck, chains lie on the chest, sleeves are one cloth from the shoulder and keep their shape overhead, and pants close cleanly at the seat. Check with `/tools/lineup.html?crew=0,1,2,3,4&only=0,1,2,3,4&show=0&view=front`; `test/body.test.js` guards the collar, head size and mesh.
- [x] Cut memory and drawing cost on team select. Only the players on screen stay loaded, picture canvases are emptied once uploaded, and big windows are drawn at about a laptop's pixel count. Measure with `/tools/perf.html` and `perf.now()` in the console.
- [x] Map direction and turbo to deliberate trick choices in src/sim.js and guide.js. CPU handlers picked at random until `pickMove`. Retain turbo lobs, shoves and dunks. Test crossover into lob and spin into finish.
- [x] Turn Block Party into a recognizable special attempt. Tricks, steals and blocks already charge it. A 12-second boost rewards the next make with an extra point and takes one away down to zero. Give the attempt a distinct gather, finish and scoreboard reaction, and specify consumption on miss or block. The first attempt spends the whole meter, make or miss, and its own finish adds nothing toward the next one. How it feels to play still belongs in the playtest above.
