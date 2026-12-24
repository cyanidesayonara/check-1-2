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
5. **Fake brands only.**

## Open

- **The name.** Looked up on 2026-12-23 in the US trademark register and on the web. The EU register could not be reached, so check it before committing to any of these.
  - *Check 1, 2*: no game found. US filings for the phrase are dead, apart from one live CHECK ONE, TWO for health education events. Very hard to search for, since every sound engineer on the internet says it.
  - *Who Unplugged Gary?*: nothing found anywhere. The easiest to own and to search for. Somebody has to be Gary.
  - *The Show Must Go Wrong*: taken by a card game on itch.io.
  - *It Worked in Soundcheck*: nothing found.
- **The songs.** Who plays on the ones we ship.
- **Where it is sold or given away**, if it is.
