# Check 1, 2

You are the roadie, not the star. A song plays as separate tracks, things break in the middle of it, and you find the fault by ear, fix it and get off before anyone notices you. Then the singer takes the credit.

The name is a working title. The game itself is not built yet: `prototype/` is a playable sketch and `src/` holds the first tested piece, the reader for songs split into tracks by Stemma.

```
npm ci
npm run proto        # the prototype on http://localhost:5180
npm run proto:build  # the prototype as one file, out/by-ear.html
npm run check        # types, house rules, tests
```

- `docs/VISION.md`: what the game is
- `docs/DECISIONS.md`: what is settled and why, and what is still open
- `docs/BACKLOG.md`: what comes next, in order
- `docs/PROTOTYPE.md`: what the prototype taught us
- `AGENTS.md`: how to work here

Private and all rights reserved. Third-party material is listed in `docs/ASSETS.md`.
