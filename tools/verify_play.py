"""Plays the built game with real keys, a pretend controller and fingers, and looks for what a player would trip over.

    npm run build && python3 tools/verify_play.py            everything, about two minutes
    python3 tools/verify_play.py keys pad                    only these
"""
import json, shutil, sys
from playwright.sync_api import sync_playwright
from verify import start_server

CHROME_ARGS = ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist',
               '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']

# A standard controller the page can be handed: set window.pad.axes or press buttons by number.
FAKE_PAD = """
  window.pad = null;
  navigator.getGamepads = () => [window.pad];
  window.plugPad = () => {
    window.pad = { connected: true, mapping: 'standard', index: 0, id: 'pretend', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  };
"""


class Game:
    def __init__(self, page):
        self.page, self.problems = page, []

    def js(self, code, arg=None):
        return self.page.evaluate(code, arg)

    def frames(self, n=3):
        self.js(f'for (let i = 0; i < {n}; i++) clubDebug.step(1 / 60);')

    def expect(self, what, got, want):
        if got != want:
            self.problems.append(f'{what}: expected {want}, got {got}')

    @property
    def mode(self):
        return self.js('clubDebug.state.mode')

    @property
    def paused(self):
        return self.js("!document.getElementById('pauseSheet').hidden")

    @property
    def focus(self):
        return self.js("document.activeElement.dataset.venue ?? document.activeElement.id")

    def title(self, venue='cellar'):
        self.js(f"clubDebug.returnToTitle(); clubDebug.setVenue('{venue}'); document.activeElement.blur();")
        self.frames()

    def show(self, venue='cellar'):
        """A show that has just begun, with the roadie safe in the wings."""
        self.title(venue)
        self.js("""() => {
          clubDebug.launch('show');
          clubDebug.skipSetup();
          clubDebug.state.roadie.x = -8.5;
          while (clubDebug.state.mode !== 'show') clubDebug.simStep(1 / 60);
          clubDebug.step(1 / 60);
        }""")

    def hold(self, key):
        self.page.keyboard.down(key)
        self.frames()
        self.page.keyboard.up(key)
        self.frames()

    def pad(self, button):
        self.js(f'pad.buttons[{button}].pressed = true')
        self.frames()
        self.js(f'pad.buttons[{button}].pressed = false')
        self.frames()

    def push(self, x, y):
        self.js(f'pad.axes[0] = {x}; pad.axes[1] = {y}')
        self.frames()
        self.js('pad.axes[0] = pad.axes[1] = 0')
        self.frames()


def check_keys(g):
    for key in ('Enter', 'Space'):
        g.title()
        g.js("document.getElementById('startBtn').focus()")
        g.hold(key)
        g.expect(f'{key} on Start', [g.mode, g.paused], ['setup', False])
        g.hold('Escape')
        g.expect('Escape in a show pauses', g.paused, True)
        g.hold(key)
        g.expect(f'{key} on Back to work', [g.mode, g.paused], ['setup', False])

    g.page.keyboard.press('Escape')  # Down and up before the next frame.
    g.frames()
    g.expect('a tap shorter than a frame', g.paused, True)

    g.show()
    before = g.js('[clubDebug.state.cast.band.name, clubDebug.state.venue]')
    for key in ('KeyR', 'Digit2'):
        g.hold(key)
    g.js('clubDebug.returnToTitle()')
    g.frames()
    g.expect('keys pressed in a show do nothing on the title', g.js('[clubDebug.state.cast.band.name, clubDebug.state.venue]'), before)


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


def check_pad(g):
    g.title()
    g.js('plugPad()')
    g.push(0, 1)
    g.expect('first push lands on the main button', g.focus, 'startBtn')
    g.push(1, 0)
    g.expect('push right', g.focus, 'tutorialBtn')
    g.pad(12)
    g.expect('D-pad up reaches the venues', g.js("document.activeElement.classList.contains('venueBtn')"), True)
    before = g.js('document.activeElement.dataset.venue')
    g.pad(0)
    g.expect('choosing a venue keeps the place', [g.mode, g.focus], ['title', before])
    g.js("document.activeElement.blur()")
    g.pad(0)
    g.expect('A starts the show', [g.mode, g.paused], ['setup', False])
    g.pad(9)
    g.expect('Start pauses', g.paused, True)
    for _ in range(9):
        g.push(0, 1)
    g.expect('the pause menu goes down to the title button', g.focus, 'quitBtn')
    g.pad(0)
    g.expect('A on it leaves the show', [g.mode, g.paused], ['title', False])
    g.js("clubDebug.launch('show')")
    g.frames()
    g.push(1, 0)
    g.js('pad = null')
    g.frames()
    g.expect('losing the controller pauses', g.paused, True)
    g.js("document.getElementById('resumeBtn').click()")
    g.page.keyboard.press('KeyW')
    g.frames()


def check_settings(g):
    g.title()
    g.js("document.querySelector('#extras [data-setting=desk]').click(); document.getElementById('muteBtn').click(); document.querySelector('[data-setting=naming]').click();")
    g.page.reload()
    ready(g.page)
    g.expect('also that hints may name it', g.js("[clubDebug.state.settings.naming, document.querySelector('[data-setting=naming]').textContent]"), [True, 'Hints: name it'])
    g.expect('settings are remembered', g.js("[clubDebug.state.settings.desk, clubDebug.mixer.muted, document.getElementById('muteBtn').textContent]"), [True, True, 'Sound: off'])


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


def check_menus(g):
    """Whatever the screen, the way on is on it without scrolling."""
    g.js("localStorage.clear()")
    for width, height in ((568, 320), (844, 390), (800, 450), (1024, 540), (1180, 600), (390, 844), (360, 640)):
        g.page.set_viewport_size({'width': width, 'height': height})
        for where, button, setup in (('title', 'startBtn', ''), ('review', 'nextVenueBtn', "clubDebug.launch('show'); clubDebug.skipSetup(); clubDebug.finish();"),
                                     ('review', 'againBtn', ''), ('pause', 'resumeBtn', "clubDebug.returnToTitle(); clubDebug.launch('show'); document.getElementById('pauseBtn').click();")):
            if where == 'title':
                g.title()
            g.js(setup or '0')
            g.frames(2)
            seen = g.js('''(id) => {
              const e = document.getElementById(id), r = e.getBoundingClientRect();
              return e.hidden || (r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth
                && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)));
            }''', button)
            g.expect(f'{button} in sight at {width}x{height}', seen, True)
        g.js("document.getElementById('resumeBtn').click()")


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


def check_offline(g):
    """The sound never arrives. The player is told, and is not left tapping a microphone that never wakes."""
    g.page.route('**/*.mp3', lambda route: route.abort())
    g.page.goto(g.page.url.split('#')[0])
    g.page.keyboard.press('Space')
    g.page.wait_for_function("document.getElementById('startBtn').textContent.includes('Reload')", timeout=30000)
    g.page.click('#replayIntroBtn', timeout=5000)
    with g.page.expect_navigation(timeout=5000):
        g.page.click('#startBtn', timeout=5000)


# Anything a thumb or an eye needs that has something else on top of it.
OVERLAPS = """() => {
  const ids = ['left', 'setupBar', 'openDoorsBtn', 'caption', 'pauseBtn', 'prompt', 'tip', 'tutorialBar', 'desk', 'knobBase'];
  const seen = [...ids.map((id) => document.getElementById(id)), ...document.querySelectorAll('#acts button')]
    .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && (e.id !== 'caption' || e.classList.contains('on')));
  const found = [];
  const name = (e) => e.id || e.textContent;
  for (const [i, a] of seen.entries()) {
    const p = a.getBoundingClientRect();
    if (p.left < -1 || p.top < -1 || p.right > innerWidth + 1 || p.bottom > innerHeight + 1) found.push(name(a) + ' leaves the screen');
    for (const b of seen.slice(i + 1)) {
      if (a.contains(b) || b.contains(a)) continue;
      const q = b.getBoundingClientRect();
      if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) found.push(name(a) + ' and ' + name(b));
    }
  }
  return found;
}"""


def check_phone(g):
    """Every moment of a show, on small and large phones, both ways up, with the desk and without it."""
    for width, height in ((568, 320), (667, 375), (844, 390), (390, 844)):
        g.page.set_viewport_size({'width': width, 'height': height})
        for desk in ('false', 'true'):
            where = f'{width}x{height}{" with the desk" if desk == "true" else ""}'
            g.title()
            g.js(f"clubDebug.state.settings.desk = {desk}; clubDebug.launch('show')")
            g.js('for (let i = 0; i < 30; i++) clubDebug.simStep(1 / 60);')
            g.frames(2)
            g.expect(f'{where}, soundcheck', g.js(OVERLAPS), [])
            g.show()
            for what, code in (('hiding', 's.lookActiveT = 5; s.roadie.x = -3; s.roadie.z = 1.6;'),
                               ('carrying a plug', "s.lookActiveT = 0; s.gear.guitar.strip = null; s.gear.guitar.plug = 'hand'; s.roadie.carryingPlug = 'guitar';"),
                               ('a broken amp', "s.roadie.carryingPlug = null; s.gear.guitar.strip = 0; s.gear.bass.fault = 'cut'; s.pastFaults = [{}]; s.badT = 2; s.roadie.x = s.gear.bass.x; s.roadie.z = s.gear.bass.z + 1;")):
                g.js('(() => { const s = clubDebug.state; ' + code + ' })()')
                g.frames(2)
                g.expect(f'{where}, {what}', g.js(OVERLAPS), [])
        g.title()
        g.js("clubDebug.launch('tutorial')")
        g.frames(2)
        g.expect(f'{width}x{height}, tutorial', g.js(OVERLAPS), [])


def ready(page):
    page.wait_for_function('Boolean(window.clubDebug && window.clubDebug.mixer.ready)', timeout=60000)
    page.evaluate('clubDebug.freeze(true); clubDebug.skipIntro(); clubDebug.step(1 / 60);')


def main():
    httpd, port = start_server()
    options = {'args': CHROME_ARGS}
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    if chrome:
        options['executable_path'] = chrome
    problems = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**options)
            checks = {f.__name__[6:]: f for f in (check_keys, check_stage, check_tutorial, check_pad, check_own_song, check_other, check_settings, check_menus, check_boos, check_offline, check_phone)}
            for name in sys.argv[1:] or checks:
                thumbs = {'viewport': {'width': 667, 'height': 375}, 'has_touch': True, 'is_mobile': True}
                page = browser.new_context(**(thumbs if name == 'phone' else {'viewport': {'width': 800, 'height': 450}})).new_page()
                page.on('pageerror', lambda e: problems.append(f'pageerror: {e}'))
                page.add_init_script(FAKE_PAD)
                page.goto(f'http://127.0.0.1:{port}/#debug')
                ready(page)
                if name == 'phone':
                    page.touchscreen.tap(330, 4)
                game = Game(page)
                checks[name](game)
                print(f'{name}: {"ok" if not game.problems else json.dumps(game.problems, indent=2)}', flush=True)
                problems += game.problems
                page.context.close()
            browser.close()
    finally:
        httpd.shutdown()
    assert not problems, f'{len(problems)} problems'


if __name__ == '__main__':
    main()
