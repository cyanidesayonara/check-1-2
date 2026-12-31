"""What the scores share. A score is words and notes; music/render.py plays it on recorded instruments."""
import json, pathlib, subprocess

ROOT = pathlib.Path(__file__).parent.parent
A = {'A': 45, 'B': 47, 'C': 48, 'D': 38, 'E': 40, 'F': 41, 'G': 43, 'Bb': 46}  # roots for a low guitar string
SHAPE = {'': (0, 4, 7), 'm': (0, 3, 7)}


class Score:
    """Bars of sixteen steps. Every part is a list of notes in seconds, as prototype/js/song.js has them."""
    def __init__(self, title, bpm, form, chords, up=None):
        self.title, self.bpm, self.step = title, bpm, 60 / bpm / 4; self.bar = self.step * 16
        self.parts = {k: [] for k in ('drums', 'bass', 'guitar', 'pick', 'lead', 'keys', 'other', 'vocals', 'crowd')}
        self.sections, self.lyrics, b = [], [], 0
        for i, (name, bars) in enumerate(form):
            self.sections.append({'name': name, 'bar': b, 'bars': bars, 't': b * self.bar, 'end': (b + bars) * self.bar, 'nth': sum(n == name for n, _ in form[:i]), 'up': (up or {}).get(i, 0)}); b += bars
        self.bars, self.chords = b, chords

    def chord(self, s, i):
        row = self.chords.get(f"{s['name']}{s['nth']}") or self.chords[s['name']]; c = row.split()[i % len(row.split())]; minor = c.endswith('m')
        root = A[c[:-1] if minor else c] + s['up']; return root, SHAPE['m' if minor else '']

    def at(self, bar, step): return (bar * 16 + step) * self.step

    def add(self, part, bar, step, steps, **note): self.parts[part].append({'t': self.at(bar, step), 'len': steps * self.step, 'a': 1, **note})

    def hit(self, bar, step, drum, a=1.0): self.parts['drums'].append({'t': self.at(bar, step), 'd': drum, 'a': a})

    def fill(self, bar, busy=False):
        quiet = [('sn', 8), ('sn', 10), ('t1', 12), ('t1', 13), ('t2', 14), ('t3', 15)]; loud = [('sn', 0), ('sn', 2), ('t1', 4), ('t1', 6), ('t2', 8), ('t2', 9), ('t3', 10), ('t3', 11), ('sn', 12), ('sn', 13), ('sn', 14), ('sn', 15)]
        for d, k in loud if busy else quiet: self.hit(bar, k, d, 0.75 + k * 0.016)

    def sing(self, s, bar, words, text, up=0, part='vocals', long=1.0):
        """words: [(step, steps, note, syllable)]. text is the caption."""
        for k, l, m, w in words: self.add(part, s['bar'] + bar, k, l, midi=m + up + s['up'], text=w, sec=s['name'])
        a, z = words[0], words[-1]; self.lyrics.append({'t': self.at(s['bar'] + bar, a[0]), 'end': self.at(s['bar'] + bar, z[0] + z[1]) + 0.25, 'text': text})

    def done(self):
        return {'TITLE': self.title, 'BPM': self.bpm, 'STEP': self.step, 'SONG_LEN': self.bars * self.bar + 1.6, 'SECTIONS': self.sections, 'PARTS': self.parts, 'LYRICS': sorted(self.lyrics, key=lambda l: l['t'])}


def cellar():
    """The first song keeps its score in the sketch it was written for."""
    js = "import {PARTS,SECTIONS,SONG_LEN,STEP,BPM,LYRICS} from './prototype/js/song.js';console.log(JSON.stringify({PARTS,SECTIONS,SONG_LEN,STEP,BPM,LYRICS,TITLE:'I Did It All Myself'}))"
    return json.loads(subprocess.run(['node', '--input-type=module', '-e', js], cwd=ROOT, capture_output=True, text=True, check=True).stdout)


def score(venue):
    if venue == 'cellar': return cellar()
    return __import__(f'score_{venue}').SCORE
