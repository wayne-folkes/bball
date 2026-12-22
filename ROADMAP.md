# Got Next · streetball audit and handoff

Original baseline d96aa9d. The comparisons below describe that baseline. Run `npm test` and `npm start`. Compare the opening matchup with `/tools/lineup.html?crew=0&pose=idle`, then try crews 1–4, view=side, back and face. Use the same viewport before and after.

## P0 · Players and rules

[RIMLIGHT](https://claude.ai/artifact/3xUWGCyoGdUb1vcoyVJ4Qv) observations cover its main menu and Pick-Up selector. Its low dribble silhouette and isolated, ball-in-hand player make the clothes and gesture readable. A long, loose jersey overlaps wide folded shorts. The narrow calves and chunky shoes accentuate the flare. Got Next has expressive hair, accessories and custom kits, but a round exposed hip piece, nearly straight legs and stiff waists make even different builds look assembled.

- [x] Reshape shorts and pants in src/body.js. Blend the seat into fuller folded legs, flare basketball hems and bind long pants through the knee. Check a bent stance and the short and long cuts.
- [x] Give uncropped jerseys a loose, folded lower edge that overlaps the waistband. Preserve cropped kits.
- [x] Push signature poses and faces. Give each crew a ball handler in a low asymmetric stance, vary gaze and mouth expression, and check neck, shoulder and hand contact in close-up and replay.
- [x] Enforce win by two in score events, game end and instructions. Cover deuce and a Block Party swing.
- [x] Permit blocks on descending shots until rim resolution. Test early, late and out-of-reach contests.
- [ ] Teach AI defenders to time jumps for descending shots at the basket.

Full court, six players, untimed play, ones and twos, and foul-free shoving already work. At baseline src/sim.js ends at 21 even with a one-point lead and blocks only during the first 0.34 seconds.

- [x] Redesign Sixth Ave’s face. A fuller jaw, relaxed lids, rounder irises and a closed-mouth half-smile replace the wide grin. Compare her at `/tools/lineup.html?crew=3&only=0&view=face` and in the opening menu.
- [ ] Inspect the seat seam and knee clipping on deep cuts. The shorts still show a join from some angles.

### Visual pass handoff

The selector previews one home player at a time with a live wrist-driven dribble. Click roster names or use the featured row with left/right. Previewing a player keeps the entire crew in the game. The camera adjusts to the center lane on tablets and a stacked layout on phones. Guard gestures use the existing celebration keys in src/poses.js.

Checked all five crew leads, desktop and narrow layouts, face close-ups, bridge gameplay, `/#replay-hold` and `/#replay-shot-hold`. Compared against RIMLIGHT’s Pick-Up player focus, warm/cool separation and dark reflective court. The bridge is the first court with retuned lamps and bloom. Skin shadow detail applies to every player. RIMLIGHT still uses deeper body twists and more varied clothing silhouettes.

## P1 · Presentation and control

- [x] Focus crew selection. RIMLIGHT separates portraits, a huge nickname and stats around one lit player against halftone and a glowing arc. Our six players compete with bright windows, ads and opaque stat boxes. Keep the subway selector, dim the scenery, frame the selected player head to toe and move stats clear of legs.
- [x] Test a lighting pass under the bridge. The reference uses dark wet pavement, warm pools of light and a narrow contrasting edge on saturated kits. Reduce broad purple fill and background glare in src/stage.js and post.js. Check ball and skin readability during play before extending to other courts.
- [ ] Review remaining venues separately for glare and player contrast. Preserve each court’s own palette.
- [ ] Map direction and turbo to deliberate trick choices in src/sim.js and guide.js. Currently tricks are randomized. Retain turbo lobs, shoves and dunks. Test crossover into lob and spin into finish.
- [ ] Turn Block Party into a recognizable special attempt. Tricks, steals and blocks already charge it. A 12-second boost rewards the next make with an extra point and takes one away down to zero. Give the attempt a distinct gather, finish and scoreboard reaction, and specify consumption on miss or block.

## P2 · Reasons to come back

- [ ] Build one saved tour loop from the current exhibition mode. Win, recruit one defeated player, set a trio, reload and face the next crew. Then add cities beyond the six NYC venues and a creator with earned upgrades.
- [ ] Give the five fictional crews signature rivals and unlockable original legends. There is no NBA roster. Treat real pro appearances as a separate content decision.
- [ ] Add an original voiced MC for steals, streaks, lead changes and game point with cooldowns and music ducking. Keep player trash talk, reactive crowds and the four music loops.
