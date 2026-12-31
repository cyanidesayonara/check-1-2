# AGENTS.md: Check One Two

Read this first. It stays under 120 lines, and `npm run rules` counts them. What does not fit belongs in `docs/`, a test or a check.

## House rules

They live in one place: `RULES.md` in `cyanidesayonara/polr-series` (private). Read it at the start of a session and never copy it here. This game is not one of the four in that series, so `SERIES.md` and its look do not apply. If you cannot reach that repo, these are the ones that hurt most when broken:

- Santtu decides. Ask before publishing, releasing, spending, contacting anyone, making something public or deleting something Santtu made.
- Commits are Santtu Nykänen's alone: no co-author lines, no tool credits, not in pull requests, code or docs either.
- Never push to the default branch. One branch and one pull request per change. Leave other agents' branches alone.
- Santtu plays for feel, about 15 minutes a day for every game together, and never to find bugs. A bug Santtu finds starts with the check that would have caught it.
- Nothing may identify Santtu's home. No keys, tokens or private links. No real brands.
- American English, no emoji, no invented facts.

For now nothing merges without Santtu's word, and a feel, choice or look change only after Santtu has played it.

## What this repo does differently

- **A playtest is a link.** It opens in a browser within seconds, on a phone or a computer, and starts at the thing to judge. No download.
- **Toy first, spec second.** Try an idea as the smallest thing that can be played. Write its spec in `docs/specs/` after a feel card says it is fun.
- **Small on purpose.** A few good venues, three in the plan. A new thing replaces a weaker one. If it does not make the ear, the sneaking or the singer funnier, it waits.
- **Sound is measured.** Nobody who builds here can be trusted to have listened. See "Sound" below.

## Where things are

| Path | What |
|---|---|
| `src/sim/` | The show: faults, ego, who sees you. Seeded, no clock, no browser |
| `src/audio/` | Tracks, mixing, faults you can hear, reading a player's song |
| `src/view/` | three.js: stage, light, haze, crowd, band |
| `src/ui/` | What is drawn over the picture, as little as possible |
| `src/app/` | Starts it all, reads the controller |
| `music/` | Makes the songs in `assets/song/` and `src/sim/scores.ts`. Run by hand, see its README |
| `people/` | Makes the head file in `assets/people/`. Run by hand, needs Glorious Intersection beside it |
| `prototype/` | The sketch. Nothing in `src/` imports it |

`src/sim` imports nothing. `audio`, `view` and `ui` may import `sim` and not each other. `app` may import all of them. Only `view` and `app` may import three. `tools/check.mjs` holds this.

## Working

- `npm run check` before every push. It takes seconds: types, rules, tests.
- CI is one job on a pull request that is ready. Do not poll it.
- Files stay under 400 lines. Tuning numbers are named constants with the reason beside them.
- A change a player notices adds `changelog.d/<name>.md`, one plain line.
- Update `docs/BACKLOG.md` in the change that finishes or finds work.

## Sound

The game is only fair if a missing track can be missed. So, by machine, before Santtu hears it:

- Each fault changes its own track and no other.
- Each track of a shipped song stands out for a good share of the time it plays. `docs/PROTOTYPE.md` has the measure and the first numbers. It is a rough model, so say so when quoting it.
- A fault only strikes while its track is playing and will go on playing for some seconds.
- A scripted player with good ears finishes the show and one that guesses does not.
- Whatever tells the player by eye (the desk, captions, the pointing singer) must have a setting, because some players cannot hear it.

## A player's songs

They stay on the player's device: no upload, no analytics, no copy kept without asking. `npm run rules` fails on network calls in `src/`. The format is in `docs/specs/stems.md`.

## Traps

- Browsers play no sound until the player presses something.
- A page opened from disk refuses module workers. Use plain ones.
- Phone speakers lose the bass and most of the keys. Say "headphones" before the first show.
- Some viewers block controllers inside a frame. The packed file does not have that problem.
