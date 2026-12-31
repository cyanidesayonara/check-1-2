"""Plays the songs on recorded instruments, one file per track.

    python3 music/samples.py && python3 music/render.py [cellar|ballroom|festival] [track ...]

The notes come from the scores (scorekit.py), so there is one copy of each song. The output is what the game loads.
"""
import pathlib, subprocess, sys
import numpy as np
import soundfile as sf
from dsp import *
from scorekit import score

HERE = pathlib.Path(__file__).parent; CACHE = HERE / 'cache'; VENUE = next((a for a in sys.argv[1:] if a in ('cellar', 'ballroom', 'festival')), 'cellar')
# The first song keeps the place it has always had.
OUT = HERE / '../assets/song' / ('' if VENUE == 'cellar' else VENUE); WORK = HERE / 'cache/stems' / VENUE
SONG = score(VENUE)
P, STEP, N = SONG['PARTS'], SONG['STEP'], int(SONG['SONG_LEN'] * SR)
where = lambda t: next((s['name'] for s in reversed(SONG['SECTIONS']) if t >= s['t'] - 0.02), 'Intro')
new = lambda stereo=False: np.zeros((N, 2) if stereo else N)
NOTE = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']


class Takes:
    """Never the same take twice in a row, which is what gives a sampler away."""
    def __init__(self, seed): self.r = np.random.default_rng(seed); self.last = {}
    def pick(self, key, options):
        o = [x for x in options if x != self.last.get(key)] or list(options); self.last[key] = o[self.r.integers(len(o))]; return self.last[key]
    def late(self, secs=0.004): return float(np.clip(self.r.normal(0, secs), -2 * secs, 2 * secs))


def drums():
    T, out = Takes(1), new(True); D = CACHE / 'drums/Samples'
    kit = {  # folder, file stem, layers from soft to loud, takes, close mics with their level and pan, overhead level, seconds
        'kk': ('kick_24/kick', 'k', (9, 11, 13, 14), 4, {'kick': (1.0, 0)}, 0.35, 0.7), 'sn': ('snare_14/center', 'sn_center', (3, 5, 7, 9, 10), 4, {'top': (1.0, 0), 'btm': (0.3, 0)}, 0.8, 0.9),
        'rim': ('snare_14/rimshot', 'sn_rims', (5, 6), 4, {'top': (0.8, 0), 'btm': (0.25, 0)}, 0.8, 0.9), 'hh': ('hihat_14/tc', 'ht_tc', (4, 6, 8), 4, {'cl': (0.5, -0.4)}, 0.5, 0.5),
        'oh': ('hihat_14/ho', 'ht_ho', (3, 4), 4, {'cl': (0.45, -0.4)}, 0.5, 0.6), 'cr': ('crash_17/cr', 'cr', (4, 5), 4, {'cl': (0.4, 0.45)}, 0.8, 3.2), 'rd': ('ride_22/rd', 'rd', (7, 9), 3, {'cl': (0.6, 0.4)}, 0.5, 1.2),
        't1': ('tom_14/center', 't14', (3, 5, 6), 4, {'cl': (1.3, -0.25)}, 0.6, 1.0), 't2': ('tom_15/center', 't15', (4, 6, 7), 4, {'cl': (1.4, 0.1)}, 0.6, 1.1), 't3': ('tom_18/center', 't18', (5, 7, 8), 4, {'cl': (1.4, 0.4)}, 0.6, 1.3)}
    for h in P['drums']:
        t, a = h['t'] + T.late(0.003), h['a']
        if h['d'] == 'cl':
            put(out, load(CACHE / f"vcsl/Idiophones/Struck Idiophones/Claps/Clap_rr{T.pick('cl', range(1, 7))}.wav", True), t, 0.45 * a); continue
        d = 'rim' if h['d'] == 'sn' and a >= 1.05 else h['d']; folder, stem, layers, takes, close, over, secs = kit[d]
        layer = layers[min(len(layers) - 1, int(np.clip((a - 0.3) / 0.7, 0, 0.999) * len(layers)))]; rr = T.pick(d, range(1, takes + 1)); level = (0.55 + 0.45 * a) * (1 + T.late(0.03))
        for mic, (g, p) in close.items(): put(out, pan(gate(load(D / folder / mic / f'{stem}_vl{layer}_rr{rr}.flac'), secs, 0.2), p), t, g * level)
        put(out, gate(load(D / folder / 'oh' / f'{stem}_vl{layer}_rr{rr}.flac', True), secs, 0.2), t, over * level)
    out = room(squeeze(peak(peak(out, 520, -7, 0.7), 4000, 2, 0.7), -14, 3, 0.012, 0.09), 0.45, 0.16)
    return np.tanh(out * 1.1)


def bass():
    T, out, sharp = Takes(2), new(), {}; have = {25: 'db2', 28: 'e2', 30: 'gb2', 33: 'a2', 36: 'c3', 39: 'eb3', 42: 'gb3', 45: 'a3', 48: 'c4'}
    for n in P['bass']:
        root = min(have, key=lambda m: abs(m - n['midi'])); loud = 'ff' if n['a'] > 0.9 else 'f'
        take = CACHE / f"bass/sustain/{have[root]}_{loud}_rr{T.pick(root, range(1, 5))}.wav"
        if take not in sharp: sharp[take] = off(load(take)[int(0.05 * SR):int(0.45 * SR)], root) / 100  # hit this hard, a low string starts sharp
        x = repitch(load(take), n['midi'] - root - sharp[take], int((n['len'] + 0.06) * SR))
        put(out, gate(x, n['len'] * 0.94, 0.05), n['t'] + T.late(), 0.85 + 0.15 * n['a'])
    out = squeeze(band(out, 'high', 38), -16, 4, 0.008, 0.15); growl = band(band(drive(band(out, 'high', 250), 3), 'low', 3000), 'high', 300)
    return peak(peak(band(out, 'low', 2600) + 0.3 * growl, 90, 2, 0.8), 800, 3, 0.8)


def strings(T, midi, secs, short=False, to=None):
    base = max(40, min(midi, 59) if short else midi)  # short notes were only recorded in the low half
    if short: name = f"stac/staccato_{NOTE[base % 12]}{base // 12}_rr{T.pick(('s', base), range(1, 5))}.wav"
    else:
        top = 83; base = min(base, top); options = [r for r in range(1, 5) if (CACHE / f"guitar/Samples/green/ord/twang_{NOTE[base % 12]}{base // 12}_f_rr{r}.wav").exists()]
        name = f"ord/twang_{NOTE[base % 12]}{base // 12}_f_rr{T.pick(base, options)}.wav"
    x = load(CACHE / 'guitar/Samples/green' / name); x = x / (np.abs(x[:8000]).max() + 1e-9)
    return repitch(x, midi - base, int((secs + 0.05) * SR), None if to is None else to - base)


def guitar(gain=0.7):
    cab = cabinet(hi=4200); amp = lambda x, g: signal.fftconvolve(drive(peak(band(x, 'high', 110), 750, 4, 0.7), g * gain, 0.12), cab)[:len(x)]
    sides = []
    for side in (0, 1):  # played twice, once for each ear
        T, dry = Takes(10 + side), new()
        for n in P['guitar']:
            t = n['t'] + T.late(0.005)
            for iv, a in ((0, 1), (7, 0.85), (12, 0.6)):
                x = strings(T, n['midi'] + iv, n['len'], bool(n['mute'])); put(dry, gate(x, n['len'] * (0.8 if n['mute'] else 0.97), 0.025), t + iv * 0.0007, 0.33 * a * (0.6 + 0.4 * n['a']))
        sides.append(amp(dry, 4.5 if side else 5.5))
    T, dry = Takes(12), new()
    for n in P['lead']:
        x = strings(T, n['midi'], n['len'] * 1.04, to=n['to'] if n['to'] != n['midi'] else None); t = np.arange(len(x)) / SR
        if n['len'] > 0.4: d = np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.25) * 4, 0, 1) * 9; x = np.interp(np.clip(np.arange(len(x)) + d, 0, len(x) - 1), np.arange(len(x)), x)
        put(dry, gate(x, n['len'] * 1.02, 0.03), n['t'] + T.late(0.004), 0.8)
    lead = amp(dry, 9); echo = np.zeros(N); d = int(STEP * 3 * SR); echo[d:] += lead[:-d] * 0.25; echo[2 * d:] += lead[:-2 * d] * 0.1
    T, dry = Takes(13), new()
    for n in P.get('pick', ()):  # one string at a time, with the amp turned down
        put(dry, gate(strings(T, n['midi'], n['len']), n['len'], 0.08), n['t'] + T.late(0.006), 0.6 * n['a'])
    lead = lead + peak(amp(dry, 1.6), 520, -3, 0.7) * 2
    sides = [peak(x, 520, 5, 0.7) for x in sides]; return room(pan(sides[0], -0.7) + pan(sides[1], 0.7) + pan((peak(lead, 520, -5, 0.7) + band(echo, 'low', 2500)) * 1.25, 0), 0.4, 0.08)


def keys(up=0, hard=0.55):
    """A grand piano close to the strings, hit hard. Long chords become eighth notes: a held chord hides behind the guitar."""
    T, out = Takes(4), new(True); D = CACHE / 'vcsl/Chordophones/Zithers/Grand Piano, Steinway B/NoSus'; hits = []
    have = {12 * (int(f.stem.split('_')[3][-1]) + 2) + ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].index(f.stem.split('_')[3][:-1]): f.stem.split('_')[3] for f in D.glob('*_vl3_rr1.wav')}
    for n in P['keys']:
        s, t, m, a = where(n['t']), n['t'], n['midi'] + up, n['a']; low = (m - 45) % 12 == 0 or m < 52 + up
        if n['len'] < STEP * 8: hits += [(t, n['len'] * 1.4, m, a + 0.2), (t, n['len'] * 1.4, m + 12, a + 0.1)]
        elif s in ('Chorus', 'Solo'): hits += [(t + k * STEP, STEP * (2.6 if k % 4 == 0 else 1.7), m + 12, a * (1.1 if k % 4 == 0 else 0.8)) for k in range(0, 16, 2)] + [(t + k * STEP, STEP * 3.5, m, a * 0.8) for k in (0, 6, 12)]
        elif s == 'Build': hits += [(t + k * STEP, STEP * 3.4, m + 12, a * (0.9 + k * 0.02)) for k in range(0, 16, 4)]
        else: hits += [(t, n['len'], m, a), (t, n['len'], m + 12, a)]
    late = {}
    for t, secs, midi, a in hits:
        root = min(have, key=lambda m: (abs(m - midi), m)); x = repitch(load(D / f'JHPiano_NoSus_Close_{have[root]}_vl{4 if a > hard + 0.25 else 3}_rr1.wav', True), midi - root, int((secs + 0.12) * SR))
        put(out, gate(x, secs, 0.09), t + late.setdefault(round(t, 3), T.late(0.005)) + (midi % 5) * 0.0015, 0.5 * min(1.1, a + 0.15))
    return room(peak(peak(squeeze(band(out, 'high', 220), -16, 2.5, 0.015, 0.15), 3000, 4, 0.7), 520, -3, 0.8), 0.35, 0.07)


# ---------- The singer ----------
CON = {'k': 'c_from_cat', 'th': 'th_from_that', 'TH': 'th_from_think', 's': 's_from_send', 'j': 'j_from_jump', 'ng': 'ng_from_ring', 'b': 'b_from_bit', 'd': 'd_from_door', 'f': 'f_from_fan', 'g': 'g_from_get', 'h': 'h_from_hat', 'l': 'l_from_leg', 'm': 'm_from_man', 'n': 'n_from_nice', 'p': 'p_from_pit', 'r': 'r_from_rat', 't': 't_from_time', 'S': 'sh_from_shop', 'C': 'ch_from_chop', 'v': 'v_from_van', 'w': 'w_from_wet', 'y': 'y_from_yet', 'z': 'z_from_zip'}
VOW = {'ah': 'vowels/a_from_car', 'a': 'vowels/a_from_pat', 'e': 'vowels/e_from_pet', 'ee': 'vowels/ea_from_meat', 'er': 'vowels/i_from_girl', 'i': 'vowels/i_from_pit', 'uh': 'vowels/o_from_ago', 'o': 'vowels/o_from_pot', 'aw': 'vowels/oo_from_door', 'oo': 'vowels/oo_from_too', 'u': 'vowels/u_from_luck', 'ay': 'dipthongs/ay_from_day', 'air': 'dipthongs/ea_from_bear', 'eer': 'dipthongs/ee_from_beer', 'oh': 'dipthongs/o_from_go', 'eye': 'dipthongs/y_from_sky', 'ow': 'dipthongs/ow_from_cow', 'oor': 'vowels/oo_from_good'}
SAY = dict(x.split('=') for x in """I=/eye/ car=k/a/ ried=r/ee/d ev=/e/v ery=r/ee/ am=/a/m pli=p l/i/ fi=f/eye/ er=/er/ drove=d r/oh/v the=th/u/ van=v/a/n all=/aw/l night=n/eye/t rigged=r/i/g_d lights=l/eye/t_s with=w/i/TH just=j/u/s_t my=m/eye/ teeth=t/ee/TH
got=g/o/t wi=w/eye/ ring=r/i/ng right=r/eye/t sol=s/o/ dered=d/er/d sin=s/i/ng gle=g/uh/l ca=k/ay/ ble=b/uh/l swept=s_w/e/p_t floor=f_l/aw/ a=/u/ lone=l/oh/n there's=th/air/z no=n/oh/ man=m/a/n dressed=d_r/e/s_t in=/i/n black=b_l/a/k be=b/ee/ hind=h/eye/n_d me=m/ee/ i'm=/eye/m up=/u/p here=h/eer/
on=/o/n own=/oh/n if=/i/f you=y/oo/ see=s/ee/ some=s/u/m bo=b/o/ dy=d/ee/ craw=k_r/aw/ ling=l/i/ng that's=th/a/t_s ta=t/a/ lent=l/e/n_t pas=p/a/s sing=s/i/ng through=TH_r/oo/ who=h/oo/ did=d/i/d built=b/i/l_t lit=l/i/t it=/i/t who's=h/oo/z one=w/u/n self=s/e/l_f se-=s/e/ e-=/e/ elf=/e/l_f helped=h/e/l_p_t""".replace('p l/', 'p_l/').replace('d r/', 'd_r/').replace('\n', ' ').split(' '))
SAY.update(x.split('=') for x in """and=/a/n_d bags=b/a/g_z came=k/ay/m cup=k/u/p down=d/ow/n drums=d_r/u/m_z gain=g/e/n hand=h/a/n_d held=h/e/l_d is=/i/z made=m/ay/d put=p/oor/t sand=s/a/n_d shape=S/ay/p shoes=S/oo/z stairs=s_t/air/z
tea=t/ee/ there=th/air/ tied=t/eye/d town=t/ow/n walked=w/aw/k_t was=w/o/z waved=w/ay/v_d were=w/er/ when=w/e/n wich=w/i/C woke=w/oh/k are=/ah/ bet=b/e/ blow=b_l/oh/ brought=b_r/aw/t clouds=k_l/ow/d_z coat=k/oh/t come=k/u/m
could=k/oor/d der=d/er/ dimmed=d/i/m_d do=d/oo/ else=/e/l_s for=f/aw/ ga=g/a/ gone=g/o/n ground=g_r/ow/n_d grow=g_r/oh/ it's=/i/t_s light=l/eye/t look=l/oor/k moon=m/oo/n mud=m/u/d ning=n/i/ng nips=n/i/p_s not=n/o/t pour=p/aw/ rain=r/ay/n
round=r/ow/n_d shook=S/oor/k socks=s/o/k_s sun=s/u/n switched=s_w/i/C_t ter=t/er/ ther=th/er/ thing=TH/i/ng thun=TH/u/n to=t/oo/ told=t/oh/l_d tur=t/er/ wa=w/aw/ wea=w/e/ wel=w/e/l wet=w/e/t wind=w/i/n_d works=w/er/k_s you're=y/aw/ your=y/aw/""".split())
SAY['i'] = SAY['I']


def growl(notes, seed, shift=-3.0, late=0.004, follow=0.35):
    """A real voice in pieces, put together one syllable at a time. The tune only bends it a little: a growl has no note."""
    T, out = Takes(seed), new(); V = CACHE / 'voice/samples'
    def mouth(c, secs):
        x = load(V / f"consonants/{CON[c]}_rr{T.pick(c, range(1, 5))}.wav", cut=0.12); return gate(repitch(x, shift, int(secs * SR)), secs * 0.8, secs * 0.2, 0.004)
    for i, n in enumerate(notes):
        key = n['text'].lower().replace('’', "'").strip('!?.,'); on, vowel, off = [p for p in SAY[key].split('/')]; on, off = [c for c in on.split('_') if c], [c for c in off.split('_') if c]
        t = n['t'] + T.late(late); semis = shift + (n['midi'] - 72) * follow; room_after = notes[i + 1]['t'] - n['t'] if i + 1 < len(notes) else 9; secs = min(n['len'], room_after); tail = 0.055 * len(off) if secs < 0.5 else 0.08 * len(off)
        x = load(V / f"{VOW[vowel]}_rr{T.pick(vowel, range(1, 4))}.wav"); hold = max(0.09, secs - tail); need = int((hold + 0.06) * SR * 2 ** (semis / 12)) + 8
        while len(x) < need:  # hold it longer than she did: go over the middle again
            a, b, f = int(len(x) * 0.3), int(len(x) * 0.62), 3000; fade = np.linspace(0, 1, f); x = np.concatenate([x[:b - f], x[b - f:b] * (1 - fade) + x[a - f:a] * fade, x[a:]])
        put(out, gate(repitch(x, semis, int((hold + 0.06) * SR)), hold, 0.05, 0.006), t, 1.0)
        at = t
        for c in reversed(on): d = 0.075 if c in 'bdgptk' else 0.1; at -= d * 0.72; put(out, mouth(c, d), at, 4.2)
        for j, c in enumerate(off): put(out, mouth(c, 0.085), t + hold - 0.015 + j * 0.055, 3.4)
    return out


def tidy(x): return peak(peak(drive(squeeze(band(x, 'high', 130), -22, 5, 0.004, 0.1), 1.6, 0.05), 2800, 4, 0.8), 480, -5, 0.8)


def vocals():
    vox, crowd = P['vocals'], P['crowd']; chorus = [n for n in vox if n['sec'] == 'Chorus']
    main = tidy(growl(vox, 20)); double = tidy(growl(chorus, 21, -4.5, 0.012)), tidy(growl(chorus, 22, -1.0, 0.012)); out = pan(main, 0) + pan(double[0], -0.6) * 0.45 + pan(double[1], 0.6) * 0.4
    for k, s in enumerate((-7, -5, -2, 0, 2)): out += pan(tidy(growl(crowd, 30 + k, s, 0.02)), (-0.8, 0.5, -0.2, 0.8, 0.2)[k]) * 0.5
    slap = int(0.105 * SR); out[slap:] += band(out[:-slap], 'low', 2800) * 0.16; return room(out, 0.6, 0.1)


# ---------- Whatever came out of the case ----------
def reed(T, midi, secs, way):
    D = CACHE / 'vcsl/Aerophones/Free Aerophones/Harmonica-Hohner-Super64/Sustains' / way; have = [12 * (o + 2) + k for o in range(2, 7) for k in (0, 4, 7)]; root = min((m for m in have if m <= 96), key=lambda m: abs(m - midi)); note = f"{ {0: 'C', 4: 'E', 7: 'G'}[root % 12] }{root // 12 - 2}"
    x = load(next(D.glob(f'*{note}.wav')), cut=0.25); x = x / np.abs(x[2000:20000]).max(); return repitch(x, midi - root, int((secs + 0.1) * SR))


def other(kind):
    T, out = Takes(5), new(); part = P['other']
    if kind == 'theremin':  # the one instrument that is a machine to begin with
        t = np.arange(N) / SR; f, a = np.full(N, hz(part[0]['midi'])), np.zeros(N)
        for n in part: i, j = int(n['t'] * SR), int((n['t'] + n['len']) * SR); f[max(0, i - 2500):] = hz(n['midi']); a[i:j] = 0.6 + 0.4 * n['a']
        slide = lambda x, s: signal.lfilter([1 - np.exp(-1 / SR / s)], [1, -np.exp(-1 / SR / s)], x); f = slide(slide(f - f[0], 0.045), 0.02) + f[0]; a = slide(slide(a, 0.05), 0.03); f *= 1 + 0.017 * np.sin(2 * np.pi * 6.1 * t) * a
        ph = 2 * np.pi * np.cumsum(f) / SR; out = drive((np.sin(ph) + 0.12 * np.sin(2 * ph + 0.4) + 0.04 * np.sin(3 * ph)) * a * 0.6, 0.7, 0.1)
        return room(out, 1.1, 0.25)
    for n in part:
        t = n['t'] + T.late()
        if kind == 'harmonica': x = reed(T, n['midi'], n['len'], 'Vib' if n['len'] > 0.6 else 'Accented' if n['a'] > 0.9 else 'Normal'); k = np.arange(len(x)) / SR; x = x * (1 - 0.35 * np.exp(-k * 9)); put(out, gate(x, n['len'], 0.05, 0.012), t, 0.5 + 0.5 * n['a'])
        elif kind == 'accordion':  # free reeds too, three to a note and never quite agreeing
            for cents, down, g in ((0, 0, 1), (15, 0, 0.8), (-13, 0, 0.8), (3, 12, 0.7)): x = reed(T, n['midi'] - down + cents / 100, n['len'], 'Normal'); k = np.arange(len(x)) / SR; put(out, gate(x * (0.82 + 0.18 * np.sin(np.pi * np.clip(k / n['len'], 0, 1))), n['len'] * 0.96, 0.03, 0.01), t, g * (0.5 + 0.5 * n['a']))
        else:
            m = n['midi']; o = 4 if m >= 78 else 3; root = 12 * (o + 2); x = load(CACHE / f'vcsl/Electrophones/TX81Z/Clavisynth/Clavisynth_C{o}_vl3.wav'); x = x / np.abs(x).max(); need = int((n['len'] + 0.1) * SR * 2.2)
            if len(x) < need: x = np.concatenate([x, np.zeros(need - len(x))])
            y = repitch(x, m - root - 2, int((n['len'] + 0.1) * SR), m - root, 0.0, 0.07); k = np.arange(len(y)) / SR; put(out, gate(y * np.exp(k * 1.6).clip(0, 6), n['len'], 0.05), t, 0.6 + 0.4 * n['a'])
    if kind == 'keytar': d = 0.004 * SR * (1 + 0.5 * np.sin(np.arange(N) / SR * 2 * np.pi * 0.8)); wide = np.interp(np.arange(N) - d, np.arange(N), out); return room(drive(np.stack([out + 0.7 * wide, out - 0.7 * wide], 1), 2.2), 0.7, 0.18)
    out = squeeze(band(out, 'high', 180), -20, 3); return room(peak(out, 2200, 3, 0.8) if kind == 'harmonica' else peak(out, 1500, 2, 0.8), 0.6, 0.15)


def one_two():
    """The only words the crew is allowed to say into the microphone."""
    V = CACHE / 'voice/samples/misc'; out = np.zeros(int(2.1 * SR)); put(out, load(V / 'numbers_one.wav'), 0.05); put(out, load(V / 'numbers_two.wav'), 0.95); return room(tidy(out), 0.6, 0.12)


MAKE = {'drums': drums, 'bass': bass, 'guitar': guitar, 'keys': keys, 'vocals': vocals, **{f'other-{k}': (lambda k=k: other(k)) for k in ('accordion', 'harmonica', 'theremin', 'keytar')}, 'one-two': one_two}
# Each one also has a place of its own: the guitar keeps 520 Hz and the others step back there.
# How loud each track sits, by loudness(), tuned with music/hear.py so that every one of them can be missed.
LEVEL = {'drums': -21, 'bass': -20.5, 'guitar': -17.7, 'keys': -18.9, 'vocals': -18.1, 'other-accordion': -22, 'other-harmonica': -22, 'other-theremin': -19.5, 'other-keytar': -20.5, 'one-two': -19}
LEVEL.update({'ballroom': {'drums': -21.6, 'bass': -21.8, 'guitar': -16.8, 'keys': -19.7, 'vocals': -18.6}, 'festival': {'drums': -21.4, 'guitar': -16.9, 'vocals': -17.4, 'other-accordion': -21.2, 'other-harmonica': -21.2}}.get(VENUE, {}))
# Two channels only where the width is worth the memory: a phone holds every track unpacked.
WIDE = {'drums': '144k', 'guitar': '128k'}

if __name__ == '__main__':
    WORK.mkdir(parents=True, exist_ok=True); OUT.mkdir(parents=True, exist_ok=True)
    for name in [a for a in sys.argv[1:] if a in MAKE] or [k for k in MAKE if k != 'one-two' or VENUE == 'cellar']:
        x = MAKE[name](); x = x *  db(LEVEL[name] - loudness(x)); top = np.abs(x).max()
        if top > 0.98: x = np.tanh(x / 0.98 * 1.0) * 0.98 if top < 1.6 else np.clip(squeeze(x, -6, 10, 0.001, 0.05), -0.98, 0.98)
        if name not in WIDE and x.ndim == 2: x = x.mean(1)
        sf.write(WORK / f'{name}.wav', x, SR, 'FLOAT'); mp3 = OUT / f'{name}.mp3'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', WORK / f'{name}.wav', '-map_metadata', '-1', '-b:a', WIDE.get(name, '80k'), mp3], check=True)
        print(f'{name}: {len(x) / SR:.1f} s, peak {top:.2f}, loudness {loudness(x):.1f}, {mp3.stat().st_size // 1024} KB', flush=True)
