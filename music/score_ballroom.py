"""Nobody Carried Me. The slow one: players come in, sit out and come back, so silence is not always a fault."""
from scorekit import Score

FORM = [('Intro', 2), ('Verse', 4), ('Verse', 4), ('Chorus', 4), ('Verse', 4), ('Chorus', 4), ('Solo', 4), ('Break', 2), ('Chorus', 8), ('End', 2)]
S = Score('Nobody Carried Me', 74, FORM, {
    'Intro': 'C G', 'Verse': 'C G Am F', 'Verse1': 'C G Am G', 'Verse2': 'Am F C G', 'Chorus': 'F G C Am', 'Chorus2': 'F G C Am F G C G', 'Solo': 'Am F C G', 'Break': 'F G', 'End': 'C C',
}, up={8: 2, 9: 2})  # the last chorus goes up a tone, as these songs must

LINE = lambda *w: list(w)
V = [
    [(0, LINE((2, 2, 60, 'I'), (4, 4, 64, 'walked'), (8, 2, 64, 'a'), (10, 5, 67, 'lone'), (16, 2, 64, 'through'), (18, 2, 62, 'ev'), (20, 2, 62, 'ery'), (22, 7, 62, 'town')), 'I walked alone through every town'),
     (2, LINE((2, 2, 60, 'My'), (4, 2, 64, 'bags'), (6, 2, 64, 'came'), (8, 4, 64, 'up'), (12, 2, 62, 'the'), (14, 2, 62, 'stairs'), (16, 2, 60, 'a'), (18, 9, 57, 'lone')), 'My bags came up the stairs alone')],
    [(0, LINE((2, 2, 60, 'Some'), (4, 2, 64, 'bo'), (6, 2, 64, 'dy'), (8, 3, 67, 'put'), (11, 2, 67, 'my'), (13, 3, 64, 'tea'), (16, 2, 64, 'cup'), (18, 9, 62, 'down')), 'Somebody put my teacup down'),
     (2, LINE((2, 2, 60, 'And'), (4, 2, 64, 'I'), (6, 2, 64, 'was'), (8, 4, 64, 'there'), (12, 4, 62, 'all'), (16, 2, 59, 'on'), (18, 2, 59, 'my'), (20, 8, 62, 'own')), 'And I was there all on my own')],
    [(0, LINE((2, 2, 69, 'My'), (4, 4, 69, 'shoes'), (8, 2, 67, 'were'), (10, 4, 67, 'tied'), (16, 2, 65, 'when'), (18, 2, 65, 'I'), (20, 2, 64, 'a'), (22, 7, 65, 'woke')), 'My shoes were tied when I awoke'),
     (2, LINE((2, 2, 64, 'The'), (4, 2, 64, 'sand'), (6, 2, 64, 'wich'), (8, 4, 67, 'made'), (12, 2, 67, 'it'), (14, 4, 64, 'self'), (18, 2, 62, 'a'), (20, 8, 62, 'gain')), 'The sandwich made itself again')],
]
HOOK = [
    (0, LINE((0, 3, 69, 'No'), (3, 2, 69, 'bo'), (5, 3, 69, 'dy'), (8, 4, 72, 'car'), (12, 4, 72, 'ried'), (16, 12, 71, 'me')), 'Nobody carried me'),
    (2, LINE((0, 3, 72, 'No'), (3, 2, 72, 'bo'), (5, 3, 72, 'dy'), (8, 3, 76, 'held'), (11, 3, 74, 'my'), (14, 12, 72, 'hand')), 'Nobody held my hand'),
]
LAST = [
    (4, LINE((0, 3, 69, 'No'), (3, 2, 69, 'bo'), (5, 3, 69, 'dy'), (8, 4, 72, 'car'), (12, 4, 72, 'ried'), (16, 12, 74, 'me')), 'Nobody carried me'),
    (6, LINE((0, 3, 76, 'Who'), (4, 3, 76, 'put'), (8, 3, 74, 'me'), (12, 14, 72, 'here')), 'Who put me here?'),
]
for s in S.sections:
    name, nth, u = s['name'], s['nth'], s['up']
    for i in range(s['bars']):
        bar, (r, shape), last = s['bar'] + i, S.chord(s, i), i == s['bars'] - 1; low = r - 12 if r - 12 >= 28 else r; mid = r + 12
        roll = lambda a: [S.add('keys', bar, k, 2.4, midi=mid + n, a=a * (1 if k % 8 == 0 else 0.8)) for k, n in zip(range(0, 16, 2), (shape[0], shape[2], 12, shape[2], shape[1] + 12, 12, shape[2], shape[1]))]
        block = lambda a: [S.add('keys', bar, 0, 15.5, midi=mid + n, a=a) for n in (*shape, 12)]
        pick = lambda a: [S.add('pick', bar, k, 5, midi=r + n, a=a) for k, n in zip(range(0, 16, 2), (0, 7, 12, shape[1] + 12, 19, shape[1] + 12, 12, 7))]
        hold = lambda a=1: (S.add('bass', bar, 0, 9.5, midi=low, a=a), S.add('bass', bar, 10, 2, midi=low, a=0.8 * a), S.add('bass', bar, 12, 3.8, midi=low + 7, a=0.85 * a))
        def slow(a, ride):
            S.hit(bar, 0, 'kk', a); S.hit(bar, 10, 'kk', a * 0.8); S.hit(bar, 4, 'sn', a); S.hit(bar, 12, 'sn', a)
            for k in range(0, 16, 2): S.hit(bar, k, ride, a * (0.85 if k % 4 == 0 else 0.6))
        if name == 'Intro': roll(0.75); S.add('other', bar, 0, 7.6, midi=76 if i == 0 else 74, a=0.8); S.add('other', bar, 8, 7.6, midi=79 if i == 0 else 71, a=0.8); hold(0.85)
        elif name == 'Verse':  # each verse leaves somebody out
            hold(0.95)
            if nth in (0, 1): roll(0.72)
            if nth in (1, 2): pick(0.9); slow(0.62, 'hh')
            if nth == 2: S.add('other', bar, 4, 11, midi=(76, 77, 79, 74)[i], a=0.7)
            if last: S.fill(bar, nth == 2)
        elif name == 'Chorus':
            block(0.9); hold(1); slow(1.0, 'oh')
            for k, l in ((0, 7.6), (8, 5.6), (14, 1.9)): S.add('guitar', bar, k, l, midi=r, mute=0, a=1)
            if i % 4 == 0: S.hit(bar, 0, 'cr')
            for k, l, m in ((4, 3.8, 84), (8, 3.8, 83), (12, 3.8, 79)) if i % 2 == 1 else (): S.add('other', bar, k, l, midi=m + u, a=1)
            if last: S.fill(bar, True)
        elif name == 'Solo':  # OTHER has waited all evening for this
            roll(0.6); hold(0.95); slow(0.8, 'rd')
            for k, l, m in (((0, 6, 76), (6, 2, 74), (8, 7.6, 72)), ((0, 4, 72), (4, 4, 77), (8, 7.6, 76)), ((0, 2, 79), (2, 2, 81), (4, 4, 84), (8, 7.6, 79)), ((0, 4, 81), (4, 4, 79), (8, 4, 74), (12, 3.8, 79)))[i]: S.add('other', bar, k, l, midi=m, a=1)
        elif name == 'Break': roll(0.7); (S.fill(bar, True) if last else None)
        elif name == 'End' and i == 0:
            S.hit(bar, 0, 'kk'); S.hit(bar, 0, 'cr', 1.1); S.hit(bar, 16, 'kk'); S.hit(bar, 16, 'cr', 1.2); [S.hit(bar, k, 't3' if k % 2 else 't2', 0.4 + k * 0.04) for k in range(8, 16)]
            S.add('guitar', bar, 0, 30, midi=r, mute=0); S.add('bass', bar, 0, 30, midi=low); S.add('other', bar, 0, 30, midi=79 + u)
            for n in (*shape, 12, 16): S.add('keys', bar, 0, 29, midi=mid + n, a=0.85)
    if name == 'Verse': [S.sing(s, *x) for x in V[nth]]
    if name == 'Chorus': [S.sing(s, *x) for x in HOOK + (LAST if nth == 2 else [])]; [S.add('crowd', s['bar'] + b, 0 + k, l, midi=69 + u, text=w, sec=name) for b in range(0, s['bars'], 4) for k, l, w in ((16, 8, 'no'), (24, 4, 'no'))]
    if name == 'Break': S.sing(s, 0, LINE((0, 2, 64, 'There'), (2, 2, 64, 'is'), (4, 2, 65, 'a'), (6, 4, 67, 'shape'), (10, 2, 65, 'be'), (12, 2, 65, 'hind'), (14, 2, 64, 'the'), (16, 6, 62, 'drums')), 'There is a shape behind the drums'); S.sing(s, 1, LINE((8, 2, 64, 'It'), (10, 5, 67, 'waved')), 'It waved')
SCORE = S.done()
