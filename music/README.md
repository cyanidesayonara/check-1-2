# The song, played

The notes and words are in `prototype/js/song.js`. This folder plays them on recorded instruments and writes `prototype/song/*.mp3`.

    pip install numpy scipy soundfile ai-edge-litert   # and ffmpeg
    python3 music/samples.py    # fetches the recordings into music/cache, about 1.2 GB, not in git
    python3 music/render.py     # every track, or name some: render.py bass keys
    python3 music/sfx.py        # recorded club sound effects into assets/sfx/
    python3 music/hear.py       # can each track be named, and would it be missed
    python3 music/tune.py       # is each track in tune with the score

`lists/` holds which files each library has. Licenses are in `docs/ASSETS.md`.
