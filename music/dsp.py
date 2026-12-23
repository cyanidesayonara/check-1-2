"""Small audio tools for the renderer. Everything is float64 at SR, mono (n,) or stereo (n, 2)."""
import functools
import numpy as np
import soundfile as sf
from scipy import signal

SR = 44100
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
db = lambda d: 10 ** (d / 20)


@functools.lru_cache(maxsize=None)
def load(path, stereo=False, cut=0.02):
    """A recording from its first sound on, so that a hit lands on the beat and not a breath later."""
    x, rate = sf.read(path, always_2d=True)
    if rate != SR: x = signal.resample_poly(x, SR, rate, axis=0)
    peak = np.abs(x).max(1); start = max(0, int(np.argmax(peak > peak.max() * cut)) - 44)
    x = x[start:]
    return x if stereo else x.mean(1)


def repitch(x, semis, n, to=None, at=0.25, over=0.12):
    """Plays x at another pitch for n samples. With `to`, bends to that shift, starting `at` seconds in."""
    if to is None or to == semis: speed = np.full(n, 2 ** (semis / 12))
    else:
        t = np.arange(n) / SR; k = np.clip((t - at) / over, 0, 1); k = k * k * (3 - 2 * k); speed = 2 ** ((semis + (to - semis) * k) / 12)
    pos = np.concatenate([[0], np.cumsum(speed)[:-1]]); pos = pos[pos < len(x) - 1]
    i = pos.astype(int); f = pos - i
    return x[i] * (1 - f) + x[i + 1] * f if x.ndim == 1 else x[i] * (1 - f)[:, None] + x[i + 1] * f[:, None]


def gate(x, secs, release=0.03, attack=0.0):
    """Lets go of the note after secs."""
    n = min(len(x), int((secs + release) * SR)); x = x[:n].copy(); hold = min(n, int(secs * SR)); env = np.ones(n)
    env[hold:] = np.cos(np.linspace(0, np.pi / 2, n - hold)) ** 2
    if attack: a = min(n, int(attack * SR)); env[:a] *= np.linspace(0, 1, a)
    return x * (env if x.ndim == 1 else env[:, None])


def put(out, x, t, gain=1.0):
    n0 = int(round(t * SR))
    if n0 < 0: x, n0 = x[-n0:], 0
    n = min(len(x), len(out) - n0)
    if n > 0: out[n0:n0 + n] += (x[:n] if x.ndim == out.ndim else x[:n, None]) * gain


def band(x, kind, f, order=2): return signal.sosfilt(signal.butter(order, np.array(f) / (SR / 2), kind, output='sos'), x, axis=0)


def peak(x, f, gain, q=1.0):
    A = 10 ** (gain / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
    b = np.array([1 + al * A, -2 * c, 1 - al * A]); a = np.array([1 + al / A, -2 * c, 1 - al / A])
    return signal.lfilter(b / a[0], a / a[0], x, axis=0)


def drive(x, gain, bias=0.1):
    """Soft clipping at four times the rate, so that it growls and does not fizz."""
    y = signal.resample_poly(x, 4, 1, axis=0); y = np.tanh(y * gain + bias) - np.tanh(bias)
    return band(signal.resample_poly(y, 1, 4, axis=0)[:len(x)], 'high', 20, 1)


def squeeze(x, over=-18, ratio=4, attack=0.004, release=0.12):
    """A compressor. Stereo sides move together."""
    level = np.abs(x) if x.ndim == 1 else np.abs(x).max(1); hop = 32; blocks = np.maximum.reduceat(level, np.arange(0, len(level), hop)); env = np.empty(len(blocks)); e = 0.0
    up, down = np.exp(-hop / SR / attack), np.exp(-hop / SR / release)
    for i, v in enumerate(blocks): k = up if v > e else down; e = k * e + (1 - k) * v; env[i] = e
    cut = np.minimum(0, (over - 20 * np.log10(env + 1e-9)) * (1 - 1 / ratio)); g = db(np.interp(np.arange(len(level)), np.arange(len(blocks)) * hop, cut))
    return x * (g if x.ndim == 1 else g[:, None])


def cabinet(lo=85, hi=4800):
    """The speaker of a guitar amp, as a curve: no deep bass, a scoop, a bark at 2.5 kHz and nothing above."""
    f = [0, lo * 0.5, lo, 120, 400, 900, 1600, 2500, 3600, hi, hi * 1.35, hi * 2, SR / 2]; d = [-60, -26, -4, 1, -5, -2, 1, 5, 3, -5, -24, -50, -80]
    return signal.minimum_phase(signal.firwin2(2047, f, [db(v) for v in d], fs=SR), half=False)


def room(x, secs=0.5, wet=0.12, bright=5000, seed=3):
    """A small club: a noise tail that dies fast. Returns stereo."""
    r = np.random.default_rng(seed); n = int(secs * SR); t = np.arange(n) / SR
    tail = band(r.standard_normal((n, 2)) * np.exp(-t * 6.9 / secs)[:, None], 'low', bright, 1); tail[:int(0.008 * SR)] = 0; tail /= np.sqrt((tail ** 2).sum(0))
    two = x if x.ndim == 2 else np.repeat(x[:, None], 2, 1)
    return two + signal.fftconvolve(two, tail, axes=0)[:len(two)] * wet


def pan(x, p): a = (p + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1)


def loudness(x):
    """How loud it is while it plays: the loudest half of 0.4 s windows, weighted roughly as ears are."""
    m = band(x if x.ndim == 1 else x.mean(1), 'high', 100, 1); m = m + 0.6 * band(m, 'high', 1500, 1); w = int(0.4 * SR); n = len(m) // w
    e = 10 * np.log10((m[:n * w].reshape(n, w) ** 2).mean(1) + 1e-12); e = e[e > e.max() - 25]
    return 10 * np.log10((10 ** (np.sort(e)[len(e) // 2:] / 10)).mean())


def off(x, midi, span=1.5):
    """How far the note in x is from midi, in cents, by the harmonics it should have."""
    n = 1 << 17; S = np.abs(np.fft.rfft(x * np.hanning(len(x)), n)); tries = np.arange(-span * 100, span * 100 + 1, 4); f = hz(midi) * 2 ** (tries / 1200)
    score = sum(S[np.round(f * h * n / SR).astype(int)] / np.sqrt(h) for h in range(1, 9) if f[-1] * h < 6000); return tries[np.argmax(score)]
