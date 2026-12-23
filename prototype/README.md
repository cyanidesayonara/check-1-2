# The prototype

The first playable sketch, from 23 December 2026, now in its by-ear version (the original is the commit "Import the prototype as it was"). Kept because it answers questions the game will ask again. It is not the game's code: nothing in `src/` imports it, and the rules in `tools/check.mjs` skip it.

- `node prototype/serve.mjs` serves it on http://localhost:5180.
- `node prototype/build.mjs` packs it into one file, `out/by-ear.html`, that opens with a double click and works with a controller.

What was learned from playing it is in `docs/PROTOTYPE.md`.

Checks, each about a minute, with a pretend controller in a real browser:

- `checks/ears.mjs 0.9 3 3`: plays shows with ears of a given quality.
- `checks/faults.mjs`: each fault changes only its own track.
- `checks/live.mjs`: the first half minute with real sound, served or packed.
- `checks/look.mjs desktop` or `phone`: pictures into `out/`.
- `checks/cast.mjs`: everybody on the roster, every band, every joke.
- `checks/watch.mjs`: just watching, with real sound.

The song in `song/` is made by `music/`: see `music/README.md`.
