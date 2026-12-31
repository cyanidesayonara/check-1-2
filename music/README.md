# The songs, played

One song per venue. The cellar's notes and words are in `prototype/js/song.js`, the other two in `score_ballroom.py` and `score_festival.py`, written with the helpers in `scorekit.py`. This folder plays them on recorded instruments and writes `assets/song/`, the cellar at the top and the others in a folder each.

    pip install numpy scipy soundfile ai-edge-litert   # and ffmpeg
    python3 music/samples.py             # fetches the recordings into music/cache, about 1.2 GB, not in git
    python3 music/render.py ballroom     # every track of a venue, or name some: render.py festival bass keys
    python3 music/levels.py              # after any render: tells the game when each track plays, in src/sim/scores.ts
    python3 music/sfx.py                 # club sound effects into assets/sfx/, or name some: sfx.py turn thunder
    python3 music/hear.py ballroom       # can each track be named, and would it be missed
    python3 music/tune.py ballroom       # is each track in tune with the score

Without a venue they mean the cellar. `lists/` holds which files each library has. Licenses are in `docs/ASSETS.md`.
