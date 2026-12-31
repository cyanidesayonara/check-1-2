"""Writes src/sim/scores.ts: the words, the parts of each song and how loud every track is when, for the rules of the game.

    python3 music/levels.py        after music/render.py, from the finished tracks

The first song keeps its words and parts in src/sim/song.ts, from before there were others. Its levels are measured here too.
"""
import json, pathlib
import numpy as np
from hear import mono
from dsp import SR
from scorekit import score

HERE = pathlib.Path(__file__).parent; SONGS = HERE / '../assets/song'; HZ = 4  # ACTIVITY_HZ in song.ts
FILES = {'drums': 'drums', 'bass': 'bass', 'guitar': 'guitar', 'piano': 'keys', 'vocals': 'vocals', 'other': 'other-accordion'}


def steps(x):
    """Loudness against the loudest moment, one letter for each quarter second: 0 is silence, z is the loudest."""
    n = SR // HZ; r = np.sqrt([(x[i:i + n] ** 2).mean() for i in range(0, len(x), n)]); return ''.join(np.base_repr(int(round(v * 35)), 36).lower() for v in r / r.max())


if __name__ == '__main__':
    out = ["// Written by music/levels.py from the finished tracks. Change the scores in music/ and run it again.", '',
           "import type { PlayerKind } from './roster.ts';", '', 'export interface Score {', '  title: string;', '  bpm: number;', '  len: number;',
           '  sections: readonly (readonly [name: string, t: number, end: number])[];', '  lyrics: readonly (readonly [t: number, end: number, text: string])[];', '  level: Record<PlayerKind, string>;', '}', '', "export const SCORES: Record<'ballroom' | 'festival', Score> = {"]
    for v in ('ballroom', 'festival'):
        s = score(v); r = lambda t: round(t, 2)
        out += [f'  {v}: {{', f"    title: {json.dumps(s['TITLE'])}, bpm: {s['BPM']}, len: {r(s['SONG_LEN'])},", '    sections: [']
        out += [f"      [{json.dumps(x['name'])}, {r(x['t'])}, {r(x['end'])}]," for x in s['SECTIONS']] + ['    ],', '    lyrics: [']
        out += [f"      [{r(x['t'])}, {r(x['end'])}, {json.dumps(x['text'], ensure_ascii=True)}]," for x in s['LYRICS']] + ['    ],', '    level: {']
        out += [f"      {k}: '{steps(mono(SONGS / v / f'{f}.mp3'))}'," for k, f in FILES.items()] + ['    },', '  },']
    out += ['};', '', 'export const CELLAR_LEVEL: Record<PlayerKind, string> = {'] + [f"  {k}: '{steps(mono(SONGS / f'{f}.mp3'))}'," for k, f in FILES.items()]
    (HERE / '../src/sim/scores.ts').write_text('\n'.join(out + ['};', '']))
