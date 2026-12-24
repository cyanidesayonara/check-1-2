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
