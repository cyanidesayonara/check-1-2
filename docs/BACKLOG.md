# Backlog

One ordered list. Take the top item you can.

Difficulty, from play: on 2026-12-24 Santtu got through the first song and said the game is getting a little bit easier. Not settled yet: whether that is the right amount.

1. **One minute that looks and sounds right.** Built in `src/` on `small-club`: The Damp Cellar with the recorded song, recorded CC0 sound effects, haze, beams, a foreground crowd filling the bottom of the frame and a closer camera where faces read clearly, measured for smoothness on phone and desktop viewports. Waiting for Santtu's feel check.
2. **Faults worth finding.** Built in `src/` on `faults-worth-finding`: four distinct repairs (chasing a pulled plug to a bargain strip, wiggling a crackling jack three times, thumping a muffled amp twice, and bracing a drooping vocal mic stand while the singer hunches over it). Waiting for Santtu's feel check.
3. **Your own song.** Pick a Stemma folder in `src/`, get that band. The reader (`src/audio/stems.ts`) is wired into the club; the three silence limits (`LEAK_DB`, `FLOOR_DB`, `BOOKED_SHARE`) still need real exports in several styles.
4. **The setup.** Built in `src/` on `pre-show-setup`: 22-second soundcheck with a limited roll of silver gaffer tape (untaped gear fails first and taped gear resists pulled plugs), real soundcheck clips on check, overloaded power strips to rebalance on Ballroom/Mudfest, awkward backstage small talk, and an instant Open doors shortcut. Waiting for Santtu's feel check.
5. **Three venues and tour progression.** Built in `src/` on `venues-and-tour`: The Damp Cellar, The Civic Ballroom, and Mudfest Main Stage with distinct 3D stages, 3/4/5 moving beams, room acoustics, venue fees/deductions, and local star-based tour progression. Waiting for Santtu's feel check.
6. **Mic-check intro.** Built in `src/` on `mic-check-intro`: live 3D dark-stage mic close-up, double tap, placeholder roadie "Check... one, two." line (`assets/sfx/roadie-check.mp3`), tiny PA squeak, lights-up zoom-out to the title screen, 1-in-2 replay droop gag, and Replay intro button. Ready to swap `assets/sfx/roadie-check.mp3` once a recorded voice take is chosen.
7. **Graphics, models, menus and HUD.** Live since 2026-12-24, after Santtu called them really rough: people with shoulders, hands and faces, drawn guitars and kit, a proper crowd, planks and brick with relief, calmer light, our own fonts, and menus made of tape, flyers and tickets. Santtu, 2026-12-25: "looks promising so far". Not measured: a real phone's frame rate.
8. **A round of bug hunting.** On `claude/elegant-dirac-f9mbql`. `tests/longrun.test.ts` plays random shows and `tools/verify_play.py` plays the built page with keys, a controller and thumbs. Two changes a player feels wait for Santtu: overloaded strips on the Ballroom and Mudfest now really trip (good ears still get their stars, by the scripted player), and the camera follows the roadie into the wings.
9. **The songs we ship**, with their papers in `docs/ASSETS.md`.
10. **The name**, with the EU register checked.
