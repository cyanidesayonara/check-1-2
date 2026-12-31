"""Listens to the rendered tracks, as far as a machine can.

    python3 music/hear.py [ballroom|festival] [folder of older tracks as .f32]

1. What YAMNet, a model that names sounds, hears in each track alone.
2. How often a track would be missed: taking it out drops the mix by 6 dB in at least two of 24 bands.
Neither one says it sounds good. Only a person can.
"""
import pathlib, sys, urllib.request, zipfile
import numpy as np
from scipy import signal
from dsp import SR
import soundfile as sf

HERE = pathlib.Path(__file__).parent; VENUE = next((a for a in sys.argv[1:] if a in ('ballroom', 'festival')), 'cellar'); WORK = HERE / 'cache/stems' / VENUE; MODEL = HERE / 'cache/yamnet.tflite'
OTHERS = ('accordion', 'harmonica', 'theremin', 'keytar')


def namer():
    if not MODEL.exists(): urllib.request.urlretrieve('https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite', MODEL)
    from ai_edge_litert.interpreter import Interpreter
    z = zipfile.ZipFile(MODEL); names = z.read(z.namelist()[0]).decode().splitlines(); it = Interpreter(str(MODEL)); it.allocate_tensors(); i, o = it.get_input_details()[0], it.get_output_details()[0]
    def name(x):
        y = signal.resample_poly(x, 160, 441); y = y / (np.abs(y).max() + 1e-9) * 0.7; W = 15600; total = []
        for k in range(0, len(y) - W, W):
            b = y[k:k + W].astype(np.float32)
            if np.sqrt((b ** 2).mean()) < 0.02: continue
            it.set_tensor(i['index'], b.reshape(i['shape'])); it.invoke(); total.append(it.get_tensor(o['index']).reshape(-1))
        s = np.mean(total, 0); return [(names[j], float(s[j])) for j in np.argsort(-s) if names[j] not in ('Music', 'Musical instrument')][:5]
    return name


def mono(p): x, _ = sf.read(p); return x if x.ndim == 1 else x.mean(1)


def missed(stems):
    w = np.hanning(2048); fr = np.fft.rfftfreq(2048, 1 / SR); edges = np.geomspace(50, 10000, 25); B = np.stack([(fr >= a) & (fr < b) for a, b in zip(edges, edges[1:])]); B = B[B.sum(1) > 0].astype(float); mid = np.array([fr[b > 0].mean() for b in B])
    n = min(map(len, stems.values())); spec = lambda x: (np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(x[:n], 2048)[::2048] * w, axis=1)) ** 2) @ B.T
    S = {k: spec(x) for k, x in stems.items()}; mix = sum(S.values()); out = {}
    for k, p in S.items():
        level = 10 * np.log10(p.sum(1) + 1e-9); on = level > level.max() - 30; gone = 10 * np.log10((mix + 1e-9) / (mix - p + 1e-9)) > 6; loud = mix > mix.max(1, keepdims=True) * 10 ** -3.5
        out[k] = [float((((gone & loud & band).sum(1) >= 2)[on]).mean()) for band in (mid > 0, mid > 400)]
    return out


if __name__ == '__main__':
    base = {k: mono(WORK / f'{k}.wav') for k in ('vocals', 'drums', 'bass', 'guitar', 'keys')}; case = {k: mono(WORK / f'other-{k}.wav') for k in OTHERS}; name = namer()
    if pathlib.Path(sys.argv[-1]).is_dir():
        for f in sorted(pathlib.Path(sys.argv[-1]).glob('*.f32')): print('old', f.stem, ', '.join(f'{a} {b:.2f}' for a, b in name(np.fromfile(f, np.float32).astype(float))))
    for k, x in {**base, **{f'other {k}': x for k, x in case.items()}}.items(): print('now', k, ', '.join(f'{a} {b:.2f}' for a, b in name(x)))
    for k in OTHERS: r = missed({**base, 'other': case[k]}); print(f'missed with {k}:', ', '.join(f'{a} {b[0]:.0%} (phone {b[1]:.0%})' for a, b in r.items()))
    print('peak of the mix', *(f'{np.abs(sum(base.values()) + x[:len(base["bass"])]).max() * 0.72 * 0.8:.2f}' for x in case.values()))
