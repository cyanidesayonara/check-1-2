"""I Am the Weather. The fast one: everybody plays at once and nobody leaves room, so one voice has to be picked out of six."""
from scorekit import Score

FORM = [('Intro', 8), ('Verse', 8), ('Build', 4), ('Chorus', 8), ('Verse', 8), ('Build', 4), ('Chorus', 8), ('Solo', 8), ('Break', 4), ('Chorus', 16), ('End', 2)]
S = Score('I Am the Weather', 168, FORM, {
    'Intro': 'Em Em G D', 'Verse': 'Em Em G D Em Em C D', 'Build': 'C D C B', 'Chorus': 'G D Em C', 'Solo': 'Em C G D', 'Break': 'Em Em C D', 'End': 'G G',
})
L = lambda text, *w: (text, list(w))
VERSE = [
    [(0, *L('I told the clouds to gather round', (2, 2, 67, 'I'), (4, 2, 67, 'told'), (6, 2, 67, 'the'), (8, 4, 71, 'clouds'), (12, 2, 67, 'to'), (14, 2, 67, 'ga'), (16, 2, 66, 'ther'), (18, 6, 64, 'round'))),
     (2, *L('I told the wind to blow', (2, 2, 67, 'I'), (4, 2, 67, 'told'), (6, 2, 67, 'the'), (8, 4, 71, 'wind'), (12, 2, 69, 'to'), (14, 8, 66, 'blow'))),
     (4, *L('I put the water in the ground', (2, 2, 67, 'I'), (4, 2, 67, 'put'), (6, 2, 67, 'the'), (8, 2, 71, 'wa'), (10, 2, 71, 'ter'), (12, 2, 67, 'in'), (14, 2, 67, 'the'), (16, 7, 64, 'ground'))),
     (6, *L('I made the turnips grow', (2, 2, 67, 'I'), (4, 2, 67, 'made'), (6, 2, 67, 'the'), (8, 2, 71, 'tur'), (10, 4, 69, 'nips'), (14, 8, 66, 'grow')))],
    [(0, *L('I shook the sun, I dimmed the moon', (2, 2, 67, 'I'), (4, 2, 67, 'shook'), (6, 2, 67, 'the'), (8, 4, 71, 'sun'), (12, 2, 67, 'I'), (14, 2, 67, 'dimmed'), (16, 2, 66, 'the'), (18, 6, 64, 'moon'))),
     (2, *L('I switched the lightning on', (2, 2, 67, 'I'), (4, 2, 67, 'switched'), (6, 2, 67, 'the'), (8, 2, 71, 'light'), (10, 4, 69, 'ning'), (14, 8, 66, 'on'))),
     (4, *L('There’s something crawling through the mud', (2, 2, 67, 'there’s'), (4, 2, 67, 'some'), (6, 2, 67, 'thing'), (8, 2, 71, 'craw'), (10, 2, 71, 'ling'), (12, 2, 67, 'through'), (14, 2, 67, 'the'), (16, 7, 64, 'mud'))),
     (6, *L('Look again, it’s gone', (2, 4, 67, 'look'), (6, 2, 67, 'a'), (8, 5, 71, 'gain'), (14, 2, 69, 'it’s'), (16, 8, 66, 'gone')))],
]
BUILD = [(0, *L('If your socks are wet, you’re welcome', (0, 2, 72, 'If'), (2, 2, 72, 'your'), (4, 4, 72, 'socks'), (8, 2, 72, 'are'), (10, 4, 72, 'wet'), (16, 2, 74, 'you’re'), (18, 4, 74, 'wel'), (22, 7, 74, 'come'))),
         (2, *L('The thunder works for me', (0, 2, 76, 'The'), (2, 4, 76, 'thun'), (6, 2, 76, 'der'), (8, 5, 76, 'works'), (14, 2, 75, 'for'), (16, 13, 75, 'me')))]
HOOK = [(0, *L('I am the weather', (0, 3, 74, 'I'), (3, 3, 74, 'am'), (6, 2, 74, 'the'), (8, 6, 78, 'wea'), (14, 12, 76, 'ther'))),
        (2, *L('I am the weather', (0, 3, 74, 'I'), (3, 3, 74, 'am'), (6, 2, 74, 'the'), (8, 6, 78, 'wea'), (14, 12, 72, 'ther'))),
        (4, *L('Nobody else could do it better', (0, 2, 74, 'No'), (2, 2, 74, 'bo'), (4, 2, 74, 'dy'), (6, 4, 78, 'else'), (10, 2, 76, 'could'), (12, 2, 76, 'do'), (14, 2, 76, 'it'), (16, 4, 79, 'bet'), (20, 9, 76, 'ter'))),
        (6, *L('I am the weather', (0, 3, 74, 'I'), (3, 3, 74, 'am'), (6, 2, 74, 'the'), (8, 6, 78, 'wea'), (14, 14, 79, 'ther')))]
ASK = [('Who made it rain? I did!', 'made', 'it', 'rain'), ('Who made it pour? I did!', 'made', 'it', 'pour'), ('Who brought a coat? Not me!', 'brought', 'a', 'coat')]
for s in S.sections:
    name, nth = s['name'], s['nth']
    for i in range(s['bars']):
        bar, (r, shape), last = s['bar'] + i, S.chord(s, i), i == s['bars'] - 1; low = r - 12 if r - 12 >= 28 else r; mid = r + 12
        stabs = lambda steps, a, up=0: [S.add('keys', bar, k, 1.7, midi=mid + n + up, a=a * (1 if k % 8 == 0 else 0.82)) for k in steps for n in shape]
        run = lambda a=1: [S.add('bass', bar, k, 1.8, midi=low + (12 if k in (6, 14) else 7 if k == 12 else 0), a=a * (1 if k % 4 == 0 else 0.85)) for k in range(0, 16, 2)]
        chug = lambda a=1: [S.add('guitar', bar, k, 1.6, midi=r, mute=0 if k in (0, 6, 12) else 1, a=a * (1 if k in (0, 6, 12) else 0.75)) for k in range(0, 16, 2)]
        def gallop(a, ride):
            for k in (0, 6, 8, 10): S.hit(bar, k, 'kk', a)
            for k in (4, 12): S.hit(bar, k, 'sn', a)
            for k in range(0, 16, 2 if ride == 'hh' else 4): S.hit(bar, k, ride, a * (0.9 if k % 4 == 0 else 0.6))
        # OTHER never stops, and never asks.
        reel = lambda a, notes: [S.add('other', bar, k, 1.9, midi=m, a=a) for k, m in zip((0, 2, 4, 6, 8, 12), notes)]
        REEL = {40: (76, 79, 83, 79, 76, 83), 43: (79, 83, 86, 83, 79, 86), 38: (78, 81, 86, 81, 78, 81), 48: (76, 79, 84, 79, 76, 84), 47: (75, 78, 83, 78, 75, 83)}[r]
        if name == 'Intro': gallop(0.85, 'hh'); run(); chug(); (stabs((2, 6, 10, 14), 0.75, 12) if i > 1 else None); (reel(1, REEL) if i > 3 else None); (S.hit(bar, 0, 'cr') if i in (0, 4) else None)
        elif name == 'Verse': gallop(0.88, 'hh'); run(); chug(0.95); stabs((2, 6, 10, 14), 0.8, 12); (reel(0.75, REEL) if i % 2 or nth else None)
        elif name == 'Build':
            run(); stabs(range(0, 16, 4), 0.7 + i * 0.06, 12); S.add('guitar', bar, 0, 15.5, midi=r, mute=0); [S.hit(bar, k, 'kk', 0.8) for k in range(0, 16, 4)]; [S.hit(bar, k, 'sn', 0.4 + (i * 16 + k) / 64 * 0.6) for k in range(0, 16, 4 if i < 2 else 2)]
            S.add('other', bar, 0, 15.6, midi=(84, 86, 88, 87)[i], a=0.9)
        elif name in ('Chorus', 'Solo'):
            solo = name == 'Solo'; gallop(1, 'rd' if solo else 'oh'); run()
            for k, l in ((0, 5.8), (6, 5.8), (12, 3.8)) if not solo else ((0, 15.5),): S.add('guitar', bar, k, l, midi=r, mute=0, a=0.6 if solo else 1)
            if i % 4 == 0: S.hit(bar, 0, 'cr')
            [S.add('keys', bar, 0, 15.6, midi=mid + n, a=0.7 if solo else 0.9) for n in (*shape, 12)]
            if solo and i > 3 or not solo and i % 2: reel(1, [m + (0 if m > 80 else 12) for m in REEL])
        elif name == 'Break':
            [S.hit(bar, k, 'kk') for k in (0, 8)]; [S.hit(bar, k, 'cl') for k in (4, 12)]; run(0.9); stabs((0, 6, 12), 0.7); (S.add('guitar', bar, 8, 8, midi=r, mute=0) if last else None)
        elif i == 0:
            S.hit(bar, 0, 'kk'); S.hit(bar, 0, 'cr', 1.2); [S.hit(bar, k, 't2' if k % 2 else 'sn', 0.4 + k * 0.025) for k in range(4, 24)]; S.hit(bar, 24, 'kk'); S.hit(bar, 24, 'cr', 1.2); S.hit(bar, 24, 'sn')
            S.add('guitar', bar, 0, 30, midi=r, mute=0); S.add('bass', bar, 0, 30, midi=low); S.add('other', bar, 0, 30, midi=86); [S.add('keys', bar, 0, 29, midi=mid + n, a=0.85) for n in (*shape, 12, 16)]
        if last and name not in ('Break', 'End', 'Intro'): S.fill(bar, name != 'Verse')
    lines = VERSE[nth] if name == 'Verse' else BUILD if name == 'Build' else HOOK + ([(b + 8, t, w) for b, t, w in HOOK] if s['bars'] > 8 else []) if name == 'Chorus' else []
    for b, text, words in lines: S.sing(s, b, words, text)
    if name == 'Break':
        for b, (text, v, o, w) in enumerate(ASK): S.sing(s, b, [(0, 2, 71, 'Who'), (2, 2, 71, v), (4, 2, 71, o), (6, 3, 74, w)], text); [S.add('crowd', s['bar'] + b, k, 3, midi=76, text=t, sec=name) for k, t in ((10, 'I' if b < 2 else 'not'), (13, 'did!' if b < 2 else 'me!'))]
        S.sing(s, 3, [(0, 3, 76, 'Me!'), (8, 6, 78, 'Me!')], 'Me! Me!')
# The solo is quick because the guitarist wants to get out of the rain.
b = next(s['bar'] for s in S.sections if s['name'] == 'Solo') * 16
RUN = [(0, 4, 76, 78), (4, 2, 79), (6, 2, 83), (8, 4, 86, 88), (12, 2, 83), (14, 2, 79), (16, 6, 84), (22, 2, 83), (24, 4, 79), (28, 4, 76), (32, 2, 79), (34, 2, 83), (36, 2, 86), (38, 2, 83), (40, 6, 86, 88), (46, 2, 86), (48, 4, 81), (52, 4, 78), (56, 8, 74, 76)]
RUN += [(64 + k * 2, 2, (76, 79, 83, 79)[k % 4]) for k in range(8)] + [(80 + k * 2, 2, (76, 79, 84, 79)[k % 4]) for k in range(8)] + [(96 + k * 2, 2, (79, 83, 86, 83)[k % 4]) for k in range(6)] + [(108, 4, 88), (112, 14, 86, 88)]
for k, l, m, *to in RUN: S.parts['lead'].append({'t': (b + k) * S.step, 'len': l * S.step, 'midi': m, 'to': to[0] if to else m})
SCORE = S.done()
