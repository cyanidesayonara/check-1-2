"""Checks every melodic track against the score, in cents. python3 music/tune.py [venue] [track ...]"""
import sys
import numpy as np
import render as R
from hear import mono
from dsp import SR, off


if __name__ == '__main__':
    P = R.P; one = {'bass': [(n['t'], n['len'], n['midi']) for n in P['bass']], 'keys': None, 'lead': None}
    for kind in ('accordion', 'harmonica', 'theremin', 'keytar'): one[f'other-{kind}'] = [(n['t'], n['len'], n['midi']) for n in P['other']]
    one['guitar'] = [(n['t'], n['len'], n['midi']) for n in P['guitar'] if not n['mute'] and n['len'] > 0.4]; one['keys'] = [(n['t'], n['len'], n['midi']) for n in P['keys'] if R.where(n['t']) == 'Build']
    for name in [a for a in sys.argv[1:] if a != R.VENUE] or [k for k, v in one.items() if v]:
        x = mono(R.WORK / f'{name}.wav'); c = []
        for t, secs, midi in one[name]:
            if secs < 0.16: continue
            a = int((t + 0.05) * SR); c.append((off(x[a:a + int(min(secs - 0.05, 0.6) * SR)], midi), midi))
        v = np.array([q[0] for q in c]); by = {m: int(np.median([q for q, k in c if k == m])) for m in sorted({k for _, k in c})}; print(f'{name}: {len(v)} notes, median {np.median(v):+.0f} cents, {np.mean(np.abs(v) < 25):.0%} within 25;', by, flush=True)
