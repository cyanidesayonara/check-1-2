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

7. **Another night, another band.** 2026-12-23, Santtu's idea: a band name picked at random, and members picked from a roster of funny-looking characters with odd names. Six singers, sixteen players who can each end up on any instrument, and OTHER, who is always OTHER. They live in `prototype/js/roster.js`. Every joke takes its names and pronouns from there.

## Open

- **Sponge Doorknobs.** Santtu's idea, and in the prototype. It is not free of a real band: Santtu remembers the Meat Puppets using it as a made-up name once, and a fan's list of recordings has it beside a show at Slim's in San Francisco on 1993-04-18 (seen only in a search result, the page could not be opened). The US trademark register has nothing under the name, no band was found using it now, and the EU register could not be reached. That makes trouble unlikely, not impossible, and this is not legal advice. Before a public release, ask the band or drop the line from `roster.js`.

- **What this becomes.** Santtu, 2026-12-23: very fun, difficult, and not sure whether it is a full game, an Easter egg inside Stemma or almost a visualizer for it. A release on itch.io, CrazyGames or Steam stays possible. Until that is settled:
  - Both are kept playable from one page: "Start the show" is the game, "Just watch the band" is the visualizer.
  - They share the band, the stage, the sound and the song reader. Only the game knows about faults, ego and being seen.
  - Nothing goes in that would tie it to Stemma or keep it out of a store.

- **The name.** Looked up on 2026-12-23 in the US trademark register and on the web. The EU register could not be reached, so check it before committing to any of these.
  - *Check 1, 2*: no game found. US filings for the phrase are dead, apart from one live CHECK ONE, TWO for health education events. Very hard to search for, since every sound engineer on the internet says it.
  - *Who Unplugged Gary?*: nothing found anywhere. The easiest to own and to search for. Somebody has to be Gary.
  - *The Show Must Go Wrong*: taken by a card game on itch.io.
  - *It Worked in Soundcheck*: nothing found.
- **The songs.** Whether anybody records a part by hand. The recorded instruments may make that unnecessary.
- **Where it is sold or given away**, if it is.
