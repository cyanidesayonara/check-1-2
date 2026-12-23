# The prototype

The first playable sketch, from 23 December 2026, kept because it answers questions the game will ask again. It is not the game's code: nothing in `src/` imports it, and the rules in `tools/check.mjs` skip it.

- `node prototype/serve.mjs` serves it on http://localhost:5180.
- `node prototype/build.mjs` packs it into one file, `out/by-ear.html`, that opens with a double click and works with a controller.

What was learned from playing it is in `docs/PROTOTYPE.md`.
