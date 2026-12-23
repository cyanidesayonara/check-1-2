# Your own songs

What the game takes from Stemma, read from its source at v3.7 (`src/song_files.py`,
`src/batch_export.py`, `src/separation_state.py`) on 2026-12-23. The code is
`src/audio/stems.ts`, the tests `tests/stems.test.ts`.

## What Stemma writes

- **Export, "separate files"**: one folder a song, named for the song, holding
  `vocals`, `drums`, `bass`, `other`, `guitar` and `piano`, each `.wav`
  (16-bit) or `.mp3` (320 kbps by default). This is what a player should use.
- **Its library folder**: `<12 hex digits>/vocals.wav` and so on, 16-bit or
  32-bit float, next to `original.<ext>`, `recording_take*.wav` and hidden
  marker files. It works, but the folder has no title in it. The original and
  the takes are ignored.

| Model in Stemma | Tracks |
|---|---|
| 6-stem (HTDemucs 6s) | vocals, drums, bass, guitar, piano, other |
| 4-stem (HTDemucs, SCNet) | vocals, drums, bass, other |
| 2-stem (MDX, RoFormer) | vocals, other |

So with the 4-stem model the guitar and the piano are inside `other`, and with
a 2-stem model the whole band is. Then OTHER plays all of it, alone and
solemnly. That is a joke worth keeping, but the import screen should say that
the 6-stem model gives a bigger band.

## Who is in the band

Stemma always writes every track its model knows. A song with no piano still
has a `piano.wav`, with a little of everything else leaking into it, so "not
silent" has to mean "clearly playing": see `LEAK_DB`, `FLOOR_DB` and
`BOOKED_SHARE`. Those three are guesses until they have met real songs.

## Privacy

The files are read in the browser and played from memory. They are never sent
anywhere, never kept without asking, and `tools/check.mjs` (`local`) fails on
a network call. Ideas that need a song to travel are not for this game.
