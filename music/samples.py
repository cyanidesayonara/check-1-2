"""Fetches the recordings the songs are played on. Every library is CC0, pinned to one commit.

    python3 music/samples.py

They land in music/cache/, which git ignores: the repo ships finished songs, not 300 MB of samples.
"""
import concurrent.futures as cf, itertools, os, pathlib, re, urllib.parse, urllib.request

HERE = pathlib.Path(__file__).parent
CACHE = HERE / 'cache'
LIBS = {
    'drums': ('sfzinstruments/karoryfer.big-rusty-drums', 'f07ce00df34a46b6b08375be56fe116cf15782bc'),
    'guitar': ('sfzinstruments/karoryfer.black-and-green-guitars', 'b3b3249d37dc977a1a297bd2dc053e6d9b6b805c'),
    'bass': ('sfzinstruments/karoryfer.growlybass', '4f483268fc66b5a6d5781d421c0d11b8d08d3fc6'),
    'voice': ('sfzinstruments/karoryfer.272-merry-orks', 'a437e2c02014e02710a104a6692193eab8672d0a'),
    'vcsl': ('sgossner/VCSL', 'c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e'),
}
RR = range(1, 5)


def wanted():
    d = lambda path, layers, mics, rrs=RR: [('drums', f'Samples/{path.format(mic=m, vl=v, rr=r)}.flac') for m in mics for v in layers for r in rrs]
    yield from d('kick_24/kick/{mic}/k_vl{vl}_rr{rr}', (9, 11, 13, 14), ('kick', 'oh'))
    yield from d('snare_14/center/{mic}/sn_center_vl{vl}_rr{rr}', (3, 5, 7, 9, 10), ('top', 'btm', 'oh'))
    yield from d('snare_14/rimshot/{mic}/sn_rims_vl{vl}_rr{rr}', (5, 6), ('top', 'btm', 'oh'))
    yield from d('hihat_14/tc/{mic}/ht_tc_vl{vl}_rr{rr}', (4, 6, 8), ('cl', 'oh'))
    yield from d('hihat_14/ho/{mic}/ht_ho_vl{vl}_rr{rr}', (3, 4), ('cl', 'oh'))
    yield from d('crash_17/cr/{mic}/cr_vl{vl}_rr{rr}', (4, 5), ('cl', 'oh'))
    yield from d('ride_22/rd/{mic}/rd_vl{vl}_rr{rr}', (7, 9), ('cl', 'oh'), range(1, 4))
    for size, layers in ((14, (3, 5, 6)), (15, (4, 6, 7)), (18, (5, 7, 8))):
        yield from d(f'tom_{size}/center/{{mic}}/t{size}_vl{{vl}}_rr{{rr}}', layers, ('cl', 'oh'))
    notes = ('e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b', 'c', 'db', 'd', 'eb')
    for n, o in itertools.product(notes, (3, 4, 5, 6)):
        for r in RR:
            yield 'guitar', f'Samples/green/ord/twang_{n}{o}_f_rr{r}.wav'
            if o < 5: yield 'guitar', f'Samples/green/stac/staccato_{n}{o}_rr{r}.wav'
    for n in ('db2', 'e2', 'gb2', 'a2', 'c3', 'eb3', 'gb3', 'a3', 'c4'):
        for v, r in itertools.product(('f', 'ff'), RR): yield 'bass', f'sustain/{n}_{v}_rr{r}.wav'
    for lib, keep in (('voice', r'^samples/(consonants|vowels|dipthongs|misc)/'), ('vcsl', r'Harmonica-Hohner-Super64/Sustains/(Normal|Vib|Accented)/|Steinway B/NoSus/.*_vl[34]_|Clavisynth/.*_vl3|Struck Idiophones/Claps/')):
        for path in (HERE / 'lists' / f'{lib}.txt').read_text().splitlines():
            if re.search(keep, path) and path.endswith('.wav'): yield lib, path


def fetch(job):
    lib, path = job; to = CACHE / lib / path
    if to.exists(): return None
    repo, commit = LIBS[lib]; url = f'https://raw.githubusercontent.com/{repo}/{commit}/{urllib.parse.quote(path)}'
    for attempt in range(3):
        try:
            data = urllib.request.urlopen(url, timeout=60).read(); break
        except urllib.error.HTTPError as e:
            if e.code == 404: return path
        except OSError:
            if attempt == 2: raise
    to.parent.mkdir(parents=True, exist_ok=True); tmp = to.with_suffix('.part'); tmp.write_bytes(data); os.replace(tmp, to)
    return None


if __name__ == '__main__':
    jobs = list(wanted())
    with cf.ThreadPoolExecutor(16) as pool: missing = [m for m in pool.map(fetch, jobs) if m]
    size = sum(f.stat().st_size for f in CACHE.rglob('*') if f.is_file())
    print(f'{len(jobs) - len(missing)} recordings, {size / 1e6:.0f} MB; not in the libraries: {len(missing)}', missing[:12])
