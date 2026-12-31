# Decisions

What is settled, with the reason. To change one, propose it. Do not argue it again in code.

## Settled

1. **three.js, TypeScript and Vite, with Web Audio used directly.** 2026-12-23. Santtu asked for the engine that suits this game.
   - The song is the game. Web Audio plays the tracks in step from one clock, with a gain, a filter and a position for each, and reads a player's WAV and MP3 files on the device.
   - Light beams, haze and a crowd of copies are ordinary work in WebGL, and the prototype already does a plain version of all three.
   - A playtest is a link that opens anywhere in seconds.
   - Godot, which PoLR 1 and 2 use, was the other candidate. Its web builds are a bigger download, use its simplest renderer and by default play sound in a way that skips its own audio effects, which this game lives on.
   - The price: no editor, our own cable physics, and a store version would need a wrapper later.
2. **The engine room is pure.** The show runs from a seed with no clock and no browser, so a scripted player can play hundreds of shows and a bug can be replayed.
3. **The player's songs never leave the device.**
4. **OTHER is called OTHER.** The solemnity is the joke.
5. **Fake brands only.** Bands and people too.

6. **Shipped songs are played on recorded instruments.** 2026-12-23, after Santtu played the by-ear version: "It's hard to tell which instrument falls out because they all sound like MIDI crap." `music/` arranges the song on free recordings. Synthesis stays only where the real thing is electronic: the theremin.

7. **Another night, another band.** 2026-12-23, Santtu's idea: a band name picked at random, and members picked from a roster of funny-looking characters with odd names. Six singers, sixteen players who can each end up on any instrument, and OTHER, who is always OTHER. They live in `src/sim/roster.ts` (and `prototype/js/roster.js`). Every joke takes its names and pronouns from there.

8. **Primarily a game, self-contained enough to also live as an Easter egg in Stemma.** 2026-12-23, after Santtu played `random-bands`: recorded instruments sound much better, difficulty feels fine, random bands look good, and it is primarily a game that could also ship as an Easter egg inside Stemma.
   - Build the game properly in `src/` with pure seeded `sim/`, strict layer checks and pull requests.
   - Keep "Start the show" first and keep "Just watch the band" sharing the same stage, band and stems.
   - Keep it compact and free of outside calls so it can sit inside Stemma or ship standalone on itch.io, CrazyGames or Steam.

9. **Keep "Sponge Doorknobs" in the band roster.** 2026-12-24, Santtu's call: keep it as a personal Easter egg in the random band pool.

10. **The name is Check One Two.** 2026-12-31, Santtu: keep the name, spelled out instead of in numbers, so that it is easier to find. The repository, the address and what the browser has saved keep `check-1-2`, or every player would lose their tour.

11. **Built out into a complete game, still small.** 2026-12-31, Santtu asked for more features, more fun and more of a challenge, "in a way that makes sense". What was added and why:
    - One song per venue. Three venues with one song was one venue in three coats.
    - Each venue adds faults and has one trick: a fuse box in the Damp Cellar, a follow-spot with a bored operator on the Ballroom, rain on Mudfest.
    - Each singer has a habit that changes the sneaking, and the poster says which.
    - Three crew passes. Being thrown out costs one, and without one the night is over.
    - Three stickers a venue, something for the pocket, a reunion tour and an ending, for playing it again.

12. **Hiding follows one rule: if something solid stands between you and the eyes, they do not see you.** 2026-12-31, Santtu: you have to know when the singer looks at you and when not, there should be many ways to hide, and it should be logical and challenging but not too hard.
    - The singer always gives a sign first: a grunt, a turned head and a question mark. Then the body turns and a wedge of light on the floor shows exactly where the eyes are. It stops at whatever is in the way.
    - Pillars, amps, drums, band members, the odd things on each stage and your own flight case all count. So does the dark. The crowd is the same: it sees only what is lit and not behind something.
    - Good ears that never hide lose clearly more shows on the Ballroom and Mudfest than good ears that hide (`tests/stealth.test.ts`).

13. **The camera may cut, but never while the player has something to do.** 2026-12-31, Santtu asked for cutscenes, camera angles and zooms so that a show feels like a live event. Between the first note and the last there is only a slow lean in, for a chorus and for the look. Whoever asked their device for less motion gets no cuts and no drive.

## Open

- **The name's papers.** The EU trademark register could not be reached, so check it before selling anything as Check One Two. In the US register the phrase is dead, apart from one live CHECK ONE, TWO for health education events (looked up on 2026-12-23). No game by the name was found on 2026-12-31, on a quick look.
- **The songs.** Whether anybody records a part by hand. The recorded instruments may make that unnecessary.
- **Where it is sold or given away**, if it is.
