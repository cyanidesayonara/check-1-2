"""Plays the built game with real keys, a pretend controller and fingers, and looks for what a player would trip over.

    npm run build && python3 tools/verify_play.py            everything, about four minutes
    python3 tools/verify_play.py keys pad                    only these. Parts can run side by side
"""
import json, shutil, sys
from playwright.sync_api import sync_playwright
from play_show import check_boos, check_hiding, check_loading, check_other, check_own_song, check_stage, check_tutorial, check_venues
from playkit import CHROME_ARGS, FAKE_PAD, Game, ready
from verify import start_server

def check_keys(g):
    page = "['title', 'poster', 'settings', 'case', 'ending'].filter((p) => !document.getElementById(`${p}Sheet`).hidden)"
    g.title()
    g.hold('Enter')
    g.expect('Enter anywhere on the title opens the poster', g.js(page), ['poster'])
    g.hold('Escape')
    g.expect('Escape goes back to the title', [g.mode, *g.js(page)], ['title', 'title'])
    g.hold('Escape')
    g.expect('and no further', [g.mode, *g.js(page)], ['title', 'title'])
    for key in ('Enter', 'Space'):
        g.title()
        g.js("document.getElementById('startBtn').focus()")
        g.hold(key)
        g.expect(f'{key} on Start', g.focus, 'loadInBtn')
        g.hold(key)
        g.expect(f'{key} on Load in', [g.mode, g.paused, *g.js(page)], ['setup', False])
        g.hold('Escape')
        g.js("document.querySelector('#pauseSheet [data-open=settings]').focus()")
        g.hold(key)
        g.expect(f'{key} on Settings in a break', g.js(page), ['settings'])
        g.hold('Escape')
        g.expect('Escape closes the settings, not the break', [g.paused, *g.js(page)], [True])
        g.hold('Escape')
        g.expect('Escape again goes back to work', g.paused, False)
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


def check_pad(g):
    g.title()
    g.js('plugPad()')
    g.push(0, 1)
    g.expect('first push lands on the main button', g.focus, 'startBtn')
    g.push(1, 0)
    g.expect('push right', g.focus, 'tutorialBtn')
    g.pad(13)
    g.expect('D-pad down reaches the venues', g.js("document.activeElement.classList.contains('venueBtn')"), True)
    before = g.js('document.activeElement.dataset.venue')
    g.pad(0)
    g.expect('choosing a venue keeps the place', [g.mode, g.focus], ['title', before])
    g.js("document.activeElement.blur()")
    g.pad(0)
    g.expect('A opens the poster', [g.mode, g.focus], ['title', 'loadInBtn'])
    g.push(1, 0)
    g.expect('push right for another band', g.focus, 'rerollBtn')
    g.pad(1)
    g.expect('B goes back', g.js("[document.getElementById('titleSheet').hidden, clubDebug.state.mode]"), [False, 'title'])
    g.pad(0)
    g.pad(0)
    g.expect('A twice starts the show', [g.mode, g.paused], ['setup', False])
    g.pad(9)
    g.expect('Start pauses', g.paused, True)
    for _ in range(9):
        g.push(0, 1)
        if g.focus == 'quitBtn':
            break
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
    g.js("document.querySelector('#extras [data-open=settings]').click(); document.querySelector('[data-setting=desk]').click(); document.getElementById('muteBtn').click(); document.querySelector('[data-setting=naming]').click();")
    g.page.reload()
    ready(g.page)
    g.expect('also that hints may name it', g.js("[clubDebug.state.settings.naming, document.querySelector('[data-setting=naming]').textContent]"), [True, 'Hints: name it'])
    g.expect('settings are remembered', g.js("[clubDebug.state.settings.desk, clubDebug.mixer.muted, document.getElementById('muteBtn').textContent]"), [True, True, 'Sound: off'])


def check_menus(g):
    """Whatever the screen, the way on is on it without scrolling."""
    g.js("localStorage.clear()")
    for width, height in ((568, 320), (844, 390), (800, 450), (1024, 540), (1180, 600), (390, 844), (360, 640)):
        g.page.set_viewport_size({'width': width, 'height': height})
        for where, button, setup in (('title', 'startBtn', ''), ('poster', 'loadInBtn', "document.getElementById('startBtn').click()"), ('case', 'wipeBtn', "clubDebug.returnToTitle(); document.getElementById('caseBtn').click()"),
                                     ('review', 'nextVenueBtn', "clubDebug.launch('show'); clubDebug.skipSetup(); clubDebug.finish();"),
                                     ('review', 'againBtn', ''), ('pause', 'resumeBtn', "clubDebug.returnToTitle(); clubDebug.launch('show'); document.getElementById('pauseBtn').click();")):
            if where == 'title':
                g.title()
            g.js(setup or '0')
            g.frames(2)
            seen = g.js('''(id) => {
              // Some bands have long names and some venues a long story. Whichever is drawn, the way on stays in sight.
              if (id === 'loadInBtn') {
                clubDebug.setVenue('festival');
                for (let i = 0; i < 60; i++) {
                  document.getElementById('rerollBtn').click();
                  if (document.getElementById(id).getBoundingClientRect().bottom > innerHeight) return false;
                }
                clubDebug.setVenue('cellar');
              }
              const e = document.getElementById(id), r = e.getBoundingClientRect();
              return e.hidden || (r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth
                && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)));
            }''', button)
            g.expect(f'{button} in sight at {width}x{height}', seen, True)
            # Another venue has another song, and a show waits for it.
            g.page.wait_for_function('clubDebug.mixer.ready', timeout=30000)
        g.js("document.getElementById('resumeBtn').click()")


def check_road(g):
    """Between two towns there is a drive. Any press ends it, and the same band walks on with their guitars."""
    g.title('ballroom')
    g.js("clubDebug.road.enabled = true; document.getElementById('startBtn').click(); document.getElementById('loadInBtn').click()")
    g.frames(3)
    g.expect('the van is on the road', g.js("[clubDebug.road.active, document.body.hasAttribute('data-film'), document.getElementById('posterSheet').hidden]"), [True, True, True])
    g.js("for (let i = 0; i < 60; i++) clubDebug.step(1 / 20)")
    g.expect('the singer talks', g.js("document.getElementById('caption').textContent.startsWith(clubDebug.state.cast.vocals.short)"), True)
    g.page.keyboard.press('Enter')
    g.frames(3)
    g.expect('a press ends the drive', g.js("[clubDebug.road.active, clubDebug.state.mode, document.body.hasAttribute('data-film')]"), [False, 'setup', False])
    g.expect('everybody is back', g.js("['guitar', 'bass'].map((k) => clubDebug.view.bandRigs[k].axe.visible && clubDebug.view.bandRigs[k].root.parent === clubDebug.view.scene)"), [True, True])
    g.title('ballroom')
    g.js("document.getElementById('startBtn').click(); document.getElementById('loadInBtn').click()")
    g.frames(2)
    g.expect('nobody drives to where they are', g.js("[clubDebug.road.active, clubDebug.state.mode]"), [False, 'setup'])
    g.js("clubDebug.road.enabled = false; clubDebug.returnToTitle()")


def check_filmed(g):
    """A close-up may cover the show, but a thumb still finds the stick and the pause button."""
    g.page.set_viewport_size({'width': 667, 'height': 375})
    g.title()
    g.js("clubDebug.input.setDevice('touch'); clubDebug.launch('show'); clubDebug.skipSetup(); for (let i = 0; i < 100; i++) clubDebug.simStep(1 / 60);")
    g.frames(2)
    at = "((x, y) => document.elementFromPoint(x, y)?.id)"
    g.expect('the walk-on is filmed', g.js("[clubDebug.view.filming, document.body.hasAttribute('data-film')]"), [True, True])
    g.expect('the stick and the pause button are there', g.js(f"(() => {{ const p = document.getElementById('pauseBtn').getBoundingClientRect(); return [{at}(80, 300), {at}(p.x + p.width / 2, p.y + p.height / 2)]; }})()"), ['zone', 'pauseBtn'])
    g.js("""() => {
      const zone = document.elementFromPoint(80, 300), to = (type, x) => zone.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: 300, bubbles: true }));
      zone.setPointerCapture = () => {};
      to('pointerdown', 80); to('pointermove', 130);
    }""")
    g.frames(20)
    g.expect('walking gives the camera back', g.js("[clubDebug.view.filming, document.body.hasAttribute('data-film')]"), [False, False])
    g.js("document.getElementById('zone').dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, pointerType: 'touch' }))")


def check_update(g):
    """Somebody opens the page just as a new version replaces it, and the files it asks for are gone."""
    page, asked = g.page, []
    code = '**/assets/index-*.js'

    def gone(times):
        asked.clear()

        def answer(route):
            asked.append(1)
            route.fulfill(status=404, body='') if len(asked) <= times else route.continue_()
        page.unroute(code)
        page.route(code, answer)

    gone(1)
    page.reload(wait_until='commit')
    page.wait_for_function('Boolean(window.clubDebug)', timeout=20000)
    g.expect('it asks again by itself', len(asked), 2)
    gone(99)
    page.reload(wait_until='commit')
    page.wait_for_function("document.getElementById('load')?.textContent.includes('Reload')", timeout=20000)
    page.wait_for_timeout(3000)
    g.expect('it gives up after a few times and says so', len(asked), 4)
    page.unroute(code)


def check_offline(g):
    """The sound never arrives. The player is told, and is not left tapping a microphone that never wakes."""
    g.page.route('**/*.mp3', lambda route: route.abort())
    g.page.goto(g.page.url.split('#')[0])
    g.page.keyboard.press('Space')
    g.page.wait_for_function("document.getElementById('startBtn').textContent.includes('Reload')", timeout=30000)
    g.page.click('#replayIntroBtn', timeout=20000)
    with g.page.expect_navigation(timeout=20000):
        g.page.click('#startBtn', timeout=20000)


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
                               ('a broken amp', "s.roadie.carryingPlug = null; s.gear.guitar.strip = 0; s.gear.bass.fault = 'cut'; s.pastFaults = [{}]; s.badT = 2; s.roadie.x = s.gear.bass.x; s.roadie.z = s.gear.bass.z + 1;"),
                               ('a tripped strip', "s.gear.bass.fault = null; s.strips[0].tripped = true; s.trippedCount = 1; s.roadie.x = s.strips[0].x; s.roadie.z = s.strips[0].z + 0.6;"),
                               ('a strip that will trip again', "s.strips[0].tripped = false; s.strips[0].load = 9; s.strips[0].retripT = 9;"),
                               ('a plug with one way to go', "s.gear.bass.strip = null; s.gear.bass.plug = 'hand'; s.roadie.carryingPlug = 'bass'; s.roadie.x = -2; s.roadie.z = 1.6;")):
                g.js('(() => { const s = clubDebug.state; ' + code + ' })()')
                g.frames(2)
                g.expect(f'{where}, {what}', g.js(OVERLAPS), [])
        g.title()
        g.js("clubDebug.launch('tutorial')")
        g.frames(2)
        g.expect(f'{width}x{height}, tutorial', g.js(OVERLAPS), [])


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
            checks = {f.__name__[6:]: f for f in (check_keys, check_stage, check_tutorial, check_pad, check_own_song, check_loading, check_other, check_settings, check_menus, check_hiding, check_venues, check_boos, check_road, check_filmed, check_update, check_offline, check_phone)}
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
