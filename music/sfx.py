"""Builds recorded sound effects for the club from the pinned CC0 sample libraries.

    python3 music/sfx.py [name ...]

Fetches only the handful of CC0 takes it needs into music/cache/ and writes assets/sfx/*.mp3.
"""
import pathlib, subprocess, sys
import numpy as np
import soundfile as sf
from dsp import SR, band, cabinet, db, drive, gate, load, loudness, pan, peak, put, repitch, room, squeeze
from samples import CACHE, fetch

HERE = pathlib.Path(__file__).parent
OUT = HERE.parent / 'assets/sfx'
WORK = CACHE / 'sfx'

NEEDED = [
    ('drums', 'Samples/kick_24/kick/kick/k_vl9_rr1.flac'),
    ('drums', 'Samples/kick_24/kick/kick/k_vl11_rr1.flac'),
    ('drums', 'Samples/kick_24/kick/kick/k_vl11_rr2.flac'),
    ('drums', 'Samples/kick_24/kick/kick/k_vl13_rr1.flac'),
    ('drums', 'Samples/kick_24/kick/kick/k_vl14_rr1.flac'),
    ('drums', 'Samples/kick_24/kick/kick/k_vl14_rr2.flac'),
    ('drums', 'Samples/snare_14/rimshot/top/sn_rims_vl5_rr1.flac'),
    ('drums', 'Samples/snare_14/rimshot/top/sn_rims_vl5_rr3.flac'),
    ('drums', 'Samples/snare_14/rimshot/top/sn_rims_vl6_rr1.flac'),
    ('drums', 'Samples/snare_14/rimshot/top/sn_rims_vl6_rr2.flac'),
    ('drums', 'Samples/hihat_14/tc/cl/ht_tc_vl8_rr1.flac'),
    ('drums', 'Samples/tom_15/center/cl/t15_vl6_rr1.flac'),
    ('drums', 'Samples/tom_18/center/cl/t18_vl7_rr1.flac'),
    ('drums', 'Samples/tom_18/center/cl/t18_vl8_rr1.flac'),
    ('guitar', 'Samples/green/stac/staccato_e3_rr1.wav'),
    ('voice', 'samples/consonants/b_from_bit_rr1.wav'),
    ('voice', 'samples/consonants/p_from_pit_rr1.wav'),
    ('voice', 'samples/consonants/sh_from_shop_rr1.wav'),
    ('voice', 'samples/vowels/oo_from_door_rr1.wav'),
    ('voice', 'samples/vowels/oo_from_door_rr2.wav'),
    ('voice', 'samples/vowels/oo_from_door_rr3.wav'),
    ('voice', 'samples/misc/ugh_rr1.wav'),
    ('voice', 'samples/misc/ugh_rr2.wav'),
    ('voice', 'samples/misc/ugh_rr3.wav'),
    ('voice', 'samples/misc/oh_rr1.wav'),
    ('voice', 'samples/misc/oh_rr2.wav'),
    ('voice', 'samples/misc/argh_rr1.wav'),
    ('voice', 'samples/misc/hey_rr1.wav'),
    ('voice', 'samples/misc/hey_rr2.wav'),
    ('voice', 'samples/misc/hey_rr3.wav'),
    ('voice', 'samples/misc/ay_rr1.wav'),
    ('voice', 'samples/misc/ay_rr2.wav'),
    ('voice', 'samples/misc/oi_rr1.wav'),
    ('voice', 'samples/misc/oi_rr2.wav'),
    ('voice', 'samples/misc/ey_rr3.wav'),
    ('voice', 'samples/consonants/c_from_cat_rr1.wav'),
    ('voice', 'samples/consonants/ch_from_chop_rr1.wav'),
    ('voice', 'samples/vowels/e_from_pet_rr1.wav'),
    ('voice', 'samples/misc/numbers_one.wav'),
    ('voice', 'samples/misc/numbers_two.wav'),
    ('vcsl', 'Idiophones/Struck Idiophones/Claps/Clap_rr1.wav'),
    ('vcsl', 'Idiophones/Struck Idiophones/Claps/Clap_rr2.wav'),
    ('vcsl', 'Idiophones/Struck Idiophones/Claps/Clap_rr3.wav'),
    ('vcsl', 'Idiophones/Struck Idiophones/Claps/Clap_rr4.wav'),
    ('vcsl', 'Idiophones/Struck Idiophones/Claps/Clap_rr5.wav'),
    ('vcsl', 'Idiophones/Struck Idiophones/Claps/Clap_rr6.wav'),
    ('vcsl', 'Idiophones/Struck Idiophones/Claps/SoloClap_vl3.wav'),
    ('vcsl', 'Idiophones/Struck Idiophones/Claps/SoloClap_vl4.wav'),
]


def take(lib, rel, stereo=False, cut=0.02):
    return load(CACHE / lib / rel, stereo=stereo, cut=cut)


def step():
    """Boot on hollow stage planks."""
    out = np.zeros(int(0.14 * SR))
    k = band(gate(repitch(take('drums', 'Samples/kick_24/kick/kick/k_vl9_rr1.flac'), 2, int(0.12 * SR)), 0.07, 0.04), 'low', 420)
    r = band(gate(repitch(take('drums', 'Samples/snare_14/rimshot/top/sn_rims_vl5_rr1.flac'), -7, int(0.06 * SR)), 0.025, 0.02), 'low', 1100)
    put(out, k, 0.0, 0.85)
    put(out, r, 0.004, 0.35)
    return room(out, 0.25, 0.08)


def case():
    """Flight case landing over a crouching roadie."""
    out = np.zeros(int(0.32 * SR))
    k = gate(repitch(take('drums', 'Samples/kick_24/kick/kick/k_vl13_rr1.flac'), -2, int(0.24 * SR)), 0.16, 0.07)
    t = band(gate(repitch(take('drums', 'Samples/tom_18/center/cl/t18_vl7_rr1.flac'), -5, int(0.26 * SR)), 0.18, 0.07), 'low', 520)
    latch = gate(repitch(take('drums', 'Samples/snare_14/rimshot/top/sn_rims_vl6_rr2.flac'), 5, int(0.05 * SR)), 0.02, 0.02)
    put(out, k, 0.0, 0.9)
    put(out, t, 0.012, 0.7)
    put(out, latch, 0.025, 0.45)
    return room(drive(out, 1.3), 0.35, 0.12)


def plug():
    """Heavy jack or mains plug seating home."""
    out = np.zeros(int(0.22 * SR))
    snap = gate(repitch(take('drums', 'Samples/snare_14/rimshot/top/sn_rims_vl6_rr1.flac'), 4, int(0.07 * SR)), 0.028, 0.02)
    thud = band(gate(take('drums', 'Samples/kick_24/kick/kick/k_vl11_rr2.flac'), 0.09, 0.04), 'low', 600)
    put(out, snap, 0.0, 0.75)
    put(out, thud, 0.022, 0.95)
    return room(drive(out, 1.4), 0.25, 0.09)


def pop():
    """Live cable yanked out of an amp under load."""
    out = np.zeros(int(0.28 * SR))
    buzz = drive(gate(repitch(take('guitar', 'Samples/green/stac/staccato_e3_rr1.wav'), -7, int(0.18 * SR)), 0.07, 0.05), 6.0, 0.2)
    cab = cabinet(lo=75, hi=3800)
    amp = np.convolve(buzz, cab)[:len(buzz)]
    kick = gate(repitch(take('drums', 'Samples/kick_24/kick/kick/k_vl14_rr1.flac'), 3, int(0.14 * SR)), 0.08, 0.04)
    put(out, amp, 0.0, 0.85)
    put(out, kick, 0.006, 0.9)
    return room(out, 0.35, 0.12)


def thump():
    """Open-palm wallop on the side of a muffled cabinet."""
    out = np.zeros(int(0.3 * SR))
    tom = band(gate(repitch(take('drums', 'Samples/tom_18/center/cl/t18_vl8_rr1.flac'), -4, int(0.26 * SR)), 0.16, 0.08), 'low', 780)
    kick = gate(take('drums', 'Samples/kick_24/kick/kick/k_vl14_rr2.flac'), 0.13, 0.06)
    put(out, kick, 0.0, 0.85)
    put(out, tom, 0.008, 0.95)
    return room(drive(out, 1.5), 0.4, 0.14)


def tap():
    """Singer tapping a dead microphone twice."""
    out = np.zeros(int(0.28 * SR))
    for i, gain in enumerate((0.95, 0.78)):
        k = band(gate(repitch(take('drums', 'Samples/kick_24/kick/kick/k_vl11_rr1.flac'), 4, int(0.1 * SR)), 0.045, 0.03), 'low', 480)
        p = band(gate(take('voice', 'samples/consonants/p_from_pit_rr1.wav', cut=0.08), 0.04, 0.02), 'low', 1800)
        put(out, k, i * 0.12, gain)
        put(out, p, i * 0.12 + 0.003, gain * 0.7)
    return room(out, 0.35, 0.1)


def sticks():
    """Drumstick click on the count-in."""
    out = np.zeros(int(0.16 * SR))
    rim = band(gate(repitch(take('drums', 'Samples/snare_14/rimshot/top/sn_rims_vl5_rr3.flac'), 7, int(0.09 * SR)), 0.04, 0.03), 'high', 420)
    hat = gate(take('drums', 'Samples/hihat_14/tc/cl/ht_tc_vl8_rr1.flac'), 0.04, 0.02)
    put(out, rim, 0.0, 0.9)
    put(out, hat, 0.002, 0.35)
    return room(out, 0.3, 0.1)


def splat():
    """A tomato meeting the frontperson."""
    out = np.zeros(int(0.26 * SR))
    thud = band(gate(repitch(take('drums', 'Samples/tom_15/center/cl/t15_vl6_rr1.flac'), -6, int(0.18 * SR)), 0.09, 0.06), 'low', 500)
    b = gate(repitch(take('voice', 'samples/consonants/b_from_bit_rr1.wav', cut=0.08), -3, int(0.09 * SR)), 0.05, 0.03)
    wet = band(gate(repitch(take('voice', 'samples/consonants/sh_from_shop_rr1.wav', cut=0.06), -5, int(0.18 * SR)), 0.11, 0.06), 'low', 3200)
    put(out, thud, 0.0, 0.85)
    put(out, b, 0.004, 1.1)
    put(out, wet, 0.014, 0.85)
    return room(out, 0.3, 0.1)


def boo():
    """A small cellar crowd expressing its honest opinion."""
    out = np.zeros((int(1.25 * SR), 2))
    voices = [
        ('samples/vowels/oo_from_door_rr1.wav', -4, 0.0, -0.65, 0.85),
        ('samples/vowels/oo_from_door_rr2.wav', -7, 0.06, 0.55, 0.9),
        ('samples/vowels/oo_from_door_rr3.wav', -2, 0.11, -0.25, 0.8),
        ('samples/misc/ugh_rr1.wav', -3, 0.04, 0.75, 0.65),
        ('samples/misc/oh_rr1.wav', -5, 0.15, -0.8, 0.75),
        ('samples/misc/oh_rr2.wav', -1, 0.19, 0.2, 0.7),
        ('samples/misc/ugh_rr2.wav', -6, 0.24, -0.4, 0.6),
        ('samples/misc/argh_rr1.wav', -4, 0.12, 0.4, 0.5),
    ]
    for rel, semis, t0, p, g in voices:
        x = take('voice', rel, cut=0.05)
        y = gate(repitch(x, semis, int(0.95 * SR)), 0.72, 0.18, 0.04)
        put(out, pan(band(y, 'low', 3400), p), t0, g)
    return room(squeeze(out, -16, 3, 0.01, 0.12), 0.75, 0.28)


def cheer():
    """Claps and shouts when the track comes back."""
    out = np.zeros((int(1.35 * SR), 2))
    rng = np.random.default_rng(17)
    for i in range(14):
        rr = (i % 6) + 1
        c = take('vcsl', f'Idiophones/Struck Idiophones/Claps/Clap_rr{rr}.wav', stereo=True)
        put(out, gate(repitch(c, float(rng.uniform(-1.5, 2.0)), int(0.32 * SR)), 0.22, 0.08), 0.02 + i * 0.068 + float(rng.uniform(0, 0.025)), 0.42)
    for i, vl in enumerate((3, 4, 3, 4)):
        s = take('vcsl', f'Idiophones/Struck Idiophones/Claps/SoloClap_vl{vl}.wav', stereo=False)
        put(out, pan(gate(s, 0.18, 0.05), (-0.6, 0.65, -0.3, 0.4)[i]), 0.05 + i * 0.21, 0.35)
    shouts = [
        ('samples/misc/hey_rr1.wav', 1, 0.03, -0.55, 0.65),
        ('samples/misc/ay_rr1.wav', 3, 0.11, 0.6, 0.6),
        ('samples/misc/oi_rr1.wav', -1, 0.18, -0.2, 0.55),
        ('samples/misc/hey_rr2.wav', -2, 0.26, 0.45, 0.6),
        ('samples/misc/ay_rr2.wav', 2, 0.34, -0.7, 0.55),
        ('samples/misc/oi_rr2.wav', 0, 0.42, 0.25, 0.5),
        ('samples/misc/hey_rr3.wav', 4, 0.22, 0.0, 0.5),
    ]
    for rel, semis, t0, p, g in shouts:
        y = gate(repitch(take('voice', rel, cut=0.05), semis, int(0.65 * SR)), 0.45, 0.14, 0.02)
        put(out, pan(band(y, 'low', 4200), p), t0, g)
    return room(squeeze(out, -15, 3, 0.008, 0.12), 0.8, 0.26)


def roadie_check():
    """Gruff roadie placeholder saying 'Check... one, two.' through a boxy stage PA."""
    out = np.zeros(int(1.95 * SR))
    ch = gate(repitch(take('voice', 'samples/consonants/ch_from_chop_rr1.wav', cut=0.04), -5.0, int(0.14 * SR)), 0.09, 0.04)
    eh = gate(repitch(take('voice', 'samples/vowels/e_from_pet_rr1.wav', cut=0.04), -5.5, int(0.2 * SR)), 0.12, 0.05)
    ck = gate(repitch(take('voice', 'samples/consonants/c_from_cat_rr1.wav', cut=0.04), -4.5, int(0.12 * SR)), 0.06, 0.04)
    one = gate(repitch(take('voice', 'samples/misc/numbers_one.wav', cut=0.02), -5.2, int(0.56 * SR)), 0.44, 0.09)
    two = gate(repitch(take('voice', 'samples/misc/numbers_two.wav', cut=0.02), -6.2, int(0.62 * SR)), 0.48, 0.1)
    put(out, ch, 0.04, 1.35)
    put(out, eh, 0.1, 0.95)
    put(out, ck, 0.21, 1.2)
    put(out, one, 0.56, 1.05)
    put(out, two, 1.12, 1.08)
    pa = peak(band(band(drive(squeeze(out, -18, 4.5, 0.005, 0.1), 2.1, 0.08), 'high', 140), 'low', 3600), 1750, 5.5, 0.9)
    slap = int(0.095 * SR)
    pa[slap:] += band(pa[:-slap], 'low', 2400) * 0.22
    return room(pa, 0.65, 0.2)


def squeak():
    """Brief live-PA microphone feedback ring that makes the roadie flinch."""
    n = int(0.24 * SR)
    t = np.arange(n) / SR
    env = np.sin(np.pi * np.clip(t / 0.22, 0, 1)) ** 1.4
    freq = 2480.0 + 45.0 * np.sin(2 * np.pi * 14.0 * t)
    tone = np.sin(2 * np.pi * np.cumsum(freq) / SR) * env * 0.55
    tone += np.sin(2 * np.pi * np.cumsum(freq * 1.997) / SR) * env * 0.12
    return room(band(tone, 'low', 5500), 0.35, 0.18)


def turn():
    """The singer has noticed something: a short 'ey?' and a boot heel. High and dry, to be heard over a chorus."""
    out = np.zeros(int(0.8 * SR))
    ey = gate(repitch(take('voice', 'samples/misc/ey_rr3.wav', cut=0.04), 2.0, int(0.55 * SR)), 0.34, 0.12)
    put(out, peak(band(drive(ey, 1.6, 0.05), 'high', 220), 2300, 4.5, 0.9), 0.0, 1.1)
    put(out, take('drums', 'Samples/snare_14/rimshot/top/sn_rims_vl5_rr1.flac', cut=0.03)[:int(0.12 * SR)], 0.36, 0.3)
    return room(out, 0.35, 0.12)


def thunder():
    """A crack, and then a cloud rolling over the field."""
    n = int(3.2 * SR); t = np.arange(n) / SR; rng = np.random.default_rng(7)
    noise = rng.standard_normal((n, 2))
    roll = np.interp(t, [0, 0.05, 0.4, 0.9, 1.5, 2.2, 3.2], [0, 1, 0.45, 0.8, 0.4, 0.35, 0]) * (0.75 + 0.25 * np.sin(2 * np.pi * 3.1 * t + np.sin(t * 5)))
    crack = np.exp(-t * 16) * (t > 0.01)
    return np.stack([band(noise[:, c], 'low', 210) * roll * 3.2 + band(noise[:, c], 'low', 2600) * crack * 0.5 for c in (0, 1)], axis=1)


MAKE = {
    'step': (step, 0.45, False),
    'case': (case, 0.82, False),
    'plug': (plug, 0.88, False),
    'pop': (pop, 0.9, False),
    'thump': (thump, 0.9, False),
    'tap': (tap, 0.78, False),
    'sticks': (sticks, 0.82, False),
    'splat': (splat, 0.85, False),
    'boo': (boo, 0.82, True),
    'cheer': (cheer, 0.85, True),
    'roadie-check': (roadie_check, 0.88, False),
    'squeak': (squeak, 0.42, False),
    'turn': (turn, 0.9, False),
    'thunder': (thunder, 0.8, True),
}

if __name__ == '__main__':
    missing = [m for m in (fetch(job) for job in NEEDED) if m]
    if missing:
        raise SystemExit(f'Missing samples: {missing}')
    WORK.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    only = sys.argv[1:]
    for name, (fn, peak_target, stereo) in MAKE.items():
        if only and name not in only:
            continue
        x = fn()
        if not stereo and x.ndim == 2:
            x = x.mean(1)
        top = float(np.abs(x).max()) or 1.0
        x = np.tanh(x / top * 1.15) * peak_target
        wav = WORK / f'{name}.wav'
        mp3 = OUT / f'{name}.mp3'
        sf.write(wav, x, SR, 'FLOAT')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-b:a', '96k' if stereo else '64k', mp3], check=True)
        print(f'{name}: {len(x) / SR:.2f} s, {mp3.stat().st_size // 1024} KB')
