# What the prototype taught us

Played on 2026-12-23 through its real controls by scripted players, with pictures of 13 moments. No person had played it and nobody had listened to it, so what follows is about how it works, not how it feels.

## Keep

- Crouch and stand still, and you become a flight case.
- The singer's flummoxed routine at a dead mic, and the bow when you fix it.
- OTHER, solemn, with a case.
- The newspaper review and the pay slip that ends with "You owe the band".
- Lights go down just before each big section. That is when you run.
- The cutaway view: wings and stage in one picture.
- The singer turning round, the wind machine, the strips that take only so much load.

## Change

- **You do not need ears.** Scripted players with the song switched off finished 4 shows of 4, with a full ego. The desk, red lights, signs and prompts name every fault. This is the first thing to fix, because it is the heart of the game.
- **Setup barely matters.** It is the same three actions seven times with nothing at stake, and players that skipped it still finished 3 shows of 4.
- **Every fix is the same held button**, and every fault is the same silence.
- **Too much writing over the picture.** The band is small, the crowd is hard to see and the camera is far away.
- **Made by a machine to the ear too**: the song, the singing and the effects are all synthesized.
- The guitar's plug belongs in the strip on the far side of the stage.
- No small talk yet.

## Can you hear what is missing?

For each track, the share of the time it plays that taking it away would be noticeable. "Noticeable" means the mix drops by 6 dB or more in at least two of 24 bands. A rough model, not a listening test.

| Track | On headphones | On a phone's speaker |
|---|---|---|
| Vocals | 75% | 69% |
| Bass | 62% | 14% |
| Drums | 59% | 40% |
| Guitar | 34% | 32% |
| Keys | 25% | 1% |
| OTHER (accordion) | 16% | 16% |

So the keys and OTHER were buried, and the game needs headphones or real speakers.

## The by-ear version

`prototype/js/ears.js` holds its rules. The desk is hidden during the show (a button brings it back). Tracks go silent, crackle or go dull, the band mimes on, and the singer always blames somebody innocent. You hold the button at the amp you suspect. A line check before the song lets you hear each player alone. Walk up to an amp and you hear more of it.

Checked by machine on 2026-12-23:

- All 14 faults change their own track and no other (`checks/faults.mjs`).
- The listening is what wins (`checks/ears.mjs`), three shows each:

| Scripted player | Finished | Ego at the end |
|---|---|---|
| Right first time 9 times in 10, listens 3 s | 3 of 3 | 73 to 77 |
| Right 6 times in 10, listens 5 s | 2 of 3 | 16 and 55 |
| Guesses at random | 0 of 3 | none left |

- With a new mix the keys went from 25% to 59% and OTHER's accordion from 16% to about 34% on the measure above. The bass still needs headphones.

Not checked: whether any of it is fun, how it sounds to a person, a real controller, a real phone, or songs from Stemma with real leakage between tracks.

## Played by Santtu, 2026-12-23

"Very fun, difficult also." The instruments could not be told apart, because they were all synthesized. The checks above had missed that: they ask whether a track is loud enough to be missed, not whether anyone could name it.

## The song on recorded instruments

`music/render.py` plays the same notes on recordings. `music/hear.py` adds the missing question: it plays each track alone to YAMNet, a model that names sounds. Its best guess before and after:

| Track | Synthesized | Recorded |
|---|---|---|
| Drums | Drum machine | Percussion, drum kit |
| Bass | Synthesizer | Bass guitar |
| Guitar | Synthesizer | Plucked string, guitar, distortion |
| Keys | Keyboard, organ | Keyboard, piano (unsure) |
| Vocals | Synthesizer | Grunt, groan, speech |
| Accordion | Ringtone | Accordion |
| Harmonica | Violin | Harmonica |
| Theremin | Theremin | Theremin, more surely |
| Keytar | Air horn | Trumpet (it is a synthesizer) |

How often a track would be missed, on the same measure as above:

| Track | On headphones | On a phone's speaker |
|---|---|---|
| Vocals | 60% | 55% |
| OTHER (accordion) | 54% | 54% |
| Bass | 48% | 8% |
| Drums | 47% | 21% |
| Guitar | 31% | 27% |
| Keys | 29% | 11% |

The theremin scores 4%, because it is close to one pure tone and the measure wants two bands. Whether a person misses it is not known.

`music/tune.py` compares the notes with the score. It found the lowest bass notes two thirds of a semitone sharp in the recordings, which is corrected.

## Just watching

The band plays, nothing breaks, the camera comes closer, every player has a lamp as bright as they are loud, and you can pull anybody's plug. `checks/watch.mjs` holds that a pulled plug silences that player only. It is there to find out whether Stemma wants a visualizer, and it works with a player's own tracks.

## A different band every night

`js/roster.js` holds who they are, `js/cast.js` dresses them and `js/logo.js` draws the banner and the drumhead. Nobody comes back the very next night. `checks/cast.mjs` dresses all of them, fills every joke for 200 bands, rolls 5,000 bands to see that nobody plays two instruments, and takes pictures into `out/`. The voice in the recording is the same for every singer.

## Played by Santtu again, 2026-12-23

Recorded instruments sound much better, difficulty feels fine now, and the random bands look good. It is primarily a game, and could also live as an Easter egg inside Stemma. Time to build it properly in `src/`.

## The songs of the ballroom and the festival

Measured on 2026-12-31 with `music/hear.py`, the same rough model as above. How often a track would be missed, with the accordion as OTHER:

| Track | Ballroom | Festival |
|---|---|---|
| Vocals | 68% | 46% |
| Drums | 37% | 48% |
| Bass | 79% | 48% |
| Guitar | 43% | 32% |
| Keys | 49% | 28% |
| OTHER | 60% | 33% |

The theremin scores low again, 19% and 1%, for the reason above. On a phone's own speaker the bass almost disappears, 6% and 10%, so "headphones" stays the first thing the game says.
