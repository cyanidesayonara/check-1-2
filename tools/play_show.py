"""What has to hold while the band plays. Run by verify_play.py."""


def check_stage(g):
    for venue, loads in (('cellar', [6, 6]), ('ballroom', [9, 3]), ('festival', [9, 3])):
        g.title(venue)
        g.js("clubDebug.launch('show')")
        g.expect(f'{venue} strips at soundcheck', g.js('clubDebug.state.strips.map((s) => s.load)'), loads)

    g.show()
    g.js("Object.assign(clubDebug.state, { stormedOff: true, booLevel: 1 }); clubDebug.state.gear.vocals.micTilt = 0.6; clubDebug.returnToTitle()")
    g.expect('the title is tidy after quitting', g.js('[clubDebug.state.stormedOff, clubDebug.state.booLevel, clubDebug.state.gear.vocals.micTilt]'), [False, 0, 0])

    g.title()
    g.js("clubDebug.launch('watch'); clubDebug.state.songTime = clubDebug.state.song.len - 0.2;")
    g.js('for (let i = 0; i < 60 * 5; i++) { clubDebug.view.render = () => {}; clubDebug.step(1 / 60); } delete clubDebug.view.render;')
    g.expect('just watch ends on the title, in silence', g.js('[clubDebug.state.mode, clubDebug.mixer.playing]'), ['title', False])

    g.show()
    g.frames()
    g.page.wait_for_timeout(700)
    g.js('clubDebug.returnToTitle()')
    g.page.wait_for_timeout(400)
    g.expect('a show left in the wings does not muffle the next one', g.js('clubDebug.mixer.muffleFilter.frequency.value > 19000'), True)


def check_tutorial(g):
    g.title()
    g.js("clubDebug.launch('tutorial'); clubDebug.state.songTime = clubDebug.state.song.len;")
    g.frames()
    g.expect('the band plays again when a lesson outlasts the song', g.js('[clubDebug.state.mode, clubDebug.state.songTime < 1, clubDebug.mixer.playing]'), ['show', True, True])
    for how, press in (('Enter', lambda: g.hold('Enter')), ('E', lambda: g.hold('KeyE')), ('waiting', lambda: g.js('clubDebug.state.tutorialHoldT = 60; clubDebug.step(1 / 60)'))):
        g.js("if (!clubDebug.state.tutorial) { clubDebug.returnToTitle(); clubDebug.launch('tutorial'); } clubDebug.state.tutorialStep = 4;")
        g.frames()
        press()
        g.expect(f'{how} after the tutorial starts the show', g.js('[clubDebug.state.mode, clubDebug.state.tutorial]') + [g.paused], ['setup', False, False])


WAV = """(name, secs, hz) => {
  const rate = 8000, n = rate * secs, v = new DataView(new ArrayBuffer(44 + n * 2));
  const put = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  put(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); put(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i / rate * hz * 6.283) * 12000, true);
  return new File([v], name);
}"""


def check_own_song(g):
    present = 'clubDebug.players.filter((k) => clubDebug.state.gear[k].has)'
    load = f"""async () => {{
      const wav = {WAV};
      await clubDebug.ownSong.read([wav('Tune_vocals.wav', 24, 440), wav('Tune_bass.wav', 24, 110)]);
    }}"""
    g.show()
    before = g.js(present)
    g.js(load)
    g.expect('files picked during a show wait for the next one', g.js(present), before)
    g.js('clubDebug.returnToTitle()')
    g.expect('and are on stage on the title', g.js(present), ['vocals', 'bass'])
    g.js("clubDebug.launch('tutorial')")
    g.frames()
    g.expect('the tutorial has its drums', g.js(present), before)
    g.js("clubDebug.returnToTitle(); clubDebug.launch('show')")
    g.expect('the next show is the own song', g.js(f'[clubDebug.state.song.custom, {present}.length]'), [True, 2])
    g.js('clubDebug.skipSetup(); clubDebug.view.renderer.render = () => {}; for (let i = 0; i < 1800 && clubDebug.state.songTime < 13; i++) clubDebug.step(1 / 60);')
    g.expect('and something in it breaks', g.js('clubDebug.state.pastFaults.length > 0'), True)
    g.js("clubDebug.returnToTitle(); document.getElementById('ownResetBtn').click()")
    g.expect('back to the house song', g.js(present), before)
    g.js("async () => clubDebug.ownSong.read([new File(['no'], 'a_drums.wav'), new File(['no'], 'a_bass.wav')])")
    note = g.js("document.getElementById('ownNote').textContent")
    g.expect(f'a broken file is named ("{note}")', 'a_drums.wav' in note, True)


def check_loading(g):
    """A venue's song that comes late, or never, spoils nothing but that venue."""
    house = '[clubDebug.mixer.library.venue, clubDebug.state.venue, clubDebug.state.song.custom, clubDebug.mixer.custom]'
    g.title()
    g.js("clubDebug.setVenue('ballroom')")
    g.page.wait_for_function('clubDebug.mixer.ready', timeout=30000)
    g.js(f"async () => {{ const wav = {WAV}; await clubDebug.ownSong.read([wav('Tune_vocals.wav', 24, 440), wav('Tune_bass.wav', 24, 110)]); }}")
    g.js("document.getElementById('tutorialBtn').click()")
    g.page.wait_for_function('clubDebug.state.tutorial', timeout=30000)
    g.expect('the lessons have the cellar song, whatever was on before', g.js(house), ['cellar', 'cellar', False, False])
    g.js("document.getElementById('restartBtn').click()")
    g.expect('starting the lessons over is not a show', g.js('[clubDebug.state.mode, clubDebug.state.tutorial]'), ['show', True])
    g.js("clubDebug.returnToTitle(); document.getElementById('ownResetBtn').click(); document.getElementById('watchBtn').click(); document.getElementById('restartBtn').click()")
    g.expect('nor is watching again', g.js('[clubDebug.state.mode, clubDebug.state.watch]'), ['show', True])

    held, slow = [], [True]
    g.page.route('**/*.mp3', lambda route: held.append(route) if slow else route.continue_())
    g.js("clubDebug.returnToTitle(); clubDebug.setVenue('festival'); document.getElementById('startBtn').click(); document.getElementById('loadInBtn').click()")
    g.js("document.querySelector('#posterSheet .backBtn').click()")
    slow.clear()
    for route in held:
        route.continue_()
    g.page.wait_for_function('clubDebug.mixer.ready', timeout=30000)
    g.frames(3)
    g.expect('whoever went back a page is not pulled into a show', g.mode, 'title')

    g.page.route('**/*.mp3', lambda route: route.abort())
    g.js("clubDebug.setVenue('ballroom')")
    label = "document.getElementById('loadInBtn').textContent"
    g.page.wait_for_function(f"{label}.includes('Reload')", timeout=30000)
    g.page.unroute('**/*.mp3')
    g.js("clubDebug.setVenue('cellar')")
    g.page.wait_for_function('clubDebug.mixer.ready', timeout=30000)
    g.frames(3)
    g.expect('the next venue is as good as new', g.js(f"[{label}, document.getElementById('startBtn').textContent]"), ['Load in', 'Start the show'])
    g.js("document.getElementById('startBtn').click(); document.getElementById('loadInBtn').click()")
    g.frames(3)
    g.expect('and its show starts', g.mode, 'setup')


def check_other(g):
    sound = '[clubDebug.state.otherActive === clubDebug.mixer.library.other, Boolean(clubDebug.mixer.chains.other)]'
    g.title()
    for _ in range(2):
        before = g.js('clubDebug.state.otherActive')
        g.js("clubDebug.launch('watch'); clubDebug.step(1 / 60);")
        g.expect('OTHER sounds like what is on stage', g.js(sound), [True, True])
        g.js('clubDebug.returnToTitle()')
        g.page.wait_for_function('clubDebug.state.otherActive === clubDebug.mixer.library.other', timeout=15000)
        g.expect('and brings something else next time', g.js('clubDebug.state.otherActive') != before, True)
    g.page.route('**/other-*', lambda route: route.abort())
    g.js("clubDebug.launch('watch'); clubDebug.returnToTitle(); clubDebug.launch('watch'); clubDebug.step(1 / 60);")
    g.expect('with the network gone, OTHER plays what is here', g.js(sound), [True, True])


def check_hiding(g):
    """The gaze is on the picture whenever it counts, and what the gauge says is what the rules do."""
    g.show()
    look = """([x, z, a, crouch]) => {
      const d = clubDebug, s = d.state, wedge = () => d.view.gaze.wedge;
      s.dueFaultT = s.lookT = 1e9;
      Object.assign(s, { lookActiveT: 3, warnedLook: false, seen: 0, blackout: false, pools: s.pools.map((p) => ({ ...p, x: 9, z: 9 })) });
      Object.assign(s.band.vocals, { x: 0, z: 0.9 });
      Object.assign(s.gaze, { a, dir: 1, t: 1, stareT: 0 });
      Object.assign(s.roadie, { x, z, vx: 0, vz: 0, stillT: crouch ? 9 : 0 });
      d.input.down.crouch = Boolean(crouch);
      const poll = d.input.poll;
      d.input.poll = () => {};
      for (let i = 0; i < (crouch ? 40 : 8); i++) { s.gaze.a = a; d.step(1 / 60); }
      d.input.poll = poll;
      d.input.down.crouch = false;
      const eye = document.getElementById('eyeRow').dataset.eye, said = document.getElementById('seenLabel').textContent;
      return [wedge().visible, eye, said, s.gaze.sees];
    }"""
    for what, at, want in (('in the open', (2.4, -0.6, 2.13, 0), [True, 'sees', 'Spotted!', True]),
                           ('behind the boiler', (-2.75, -3.6, 3.66, 0), [True, 'looks', 'Behind the boiler', False]),
                           ('behind the drums', (0, -4.4, 3.14, 0), [True, 'looks', 'Behind the drums', False]),
                           ('beside the gaze', (4, 1.8, 3.6, 0), [True, 'looks', None, False]),
                           ('as a box', (2.4, -0.6, 2.13, 1), [True, 'looks', 'A flight case', False])):
        got = g.js(look, at)
        if want[2] is None:
            want[2] = got[2]
        g.expect(what, got, want)
    g.js('Object.assign(clubDebug.state, { lookActiveT: 0 }); for (let i = 0; i < 60; i++) clubDebug.step(1 / 60);')
    g.expect('and nothing is lit once they sing again', g.js("[clubDebug.view.gaze.wedge.visible, document.getElementById('eyeRow').dataset.eye]"), [False, 'away'])


def check_venues(g):
    """Every venue plays its own song, and everything that waits there works."""
    songs = []
    for venue in ('cellar', 'ballroom', 'festival'):
        g.show(venue)
        songs.append(g.js('clubDebug.state.song.title'))
        g.expect(f'{venue}: the sound is that song', g.js('Math.abs(clubDebug.mixer.library.tracks.drums.duration - clubDebug.state.song.len) < 1.5'), True)
    g.expect('three songs', len(set(songs)), 3)
    g.show()
    g.js("""() => {
      const d = clubDebug, s = d.state;
      Object.assign(s.roadie, { x: -8.5, z: -2.9 });
      const poll = d.input.poll;
      d.input.poll = () => {};
      d.input.down.use = true;
      for (let i = 0; i < 240 && !s.blackout; i++) d.step(1 / 60);
      d.input.poll = poll;
      d.input.down.use = false;
    }""")
    g.expect('the fuse makes it dark', g.js('[clubDebug.state.fuses, clubDebug.state.blackout]'), [1, True])


def check_boos(g):
    """A crowd that shouts at once can still be read. Shouts are aged by game time: the page removes them by the clock."""
    g.show()
    over = g.js("""() => {
      const d = clubDebug, s = d.state;
      const box = (e) => [e.offsetLeft - e.offsetWidth / 2, e.offsetTop - e.offsetHeight, e.offsetLeft + e.offsetWidth / 2, e.offsetTop];
      const hit = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 4 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 4;
      let shouts = 0, over = 0;
      d.view.renderer.render = () => {};
      for (let i = 0; i < 2400; i++) {
        Object.assign(s, { ego: 90, deadStreakT: 9, songTime: Math.min(s.songTime, 40) });
        s.roadie.x = [-7, 0, 6][Math.floor(i / 800)];
        d.step(1 / 60);
        const all = [...document.querySelectorAll('.toast')];
        for (const t of all) { t.born ??= i; if (i - t.born > 93) t.remove(); }
        const t = all.at(-1);
        if (!t?.classList.contains('boo') || t.seen) continue;
        t.seen = true;
        shouts++;
        if (all.some((o) => o !== t && o.isConnected && hit(box(o), box(t)))) over++;
      }
      return [shouts > 20, over / shouts < 0.05];
    }""")
    g.expect('shouts are heard and do not cover each other', over, [True, True])
    for width, height in ((800, 450), (667, 375), (360, 640)):
        g.page.set_viewport_size({'width': width, 'height': height})
        g.show()
        clear = g.js("""() => {
          const s = clubDebug.state, use = clubDebug.input.down;
          Object.assign(s.roadie, { x: -3.2, z: 0.5 });
          s.dueFaultT = s.lookT = 1e9;
          clubDebug.step(1 / 60);
          use.use = true;
          const poll = clubDebug.input.poll;
          clubDebug.input.poll = () => {};
          for (let i = 0; i < 200 && !s.wrongTotal; i++) clubDebug.step(1 / 60);
          clubDebug.input.poll = poll;
          use.use = false;
          clubDebug.step(1 / 60);
          const t = document.querySelector('#floats .toast'), p = document.getElementById('prompt').getBoundingClientRect();
          return Boolean(t) && p.width > 0 && t.offsetTop - t.offsetHeight >= p.bottom - 1;
        }""")
        g.expect(f'the answer to a check is not behind the question at {width}x{height}', clear, True)
