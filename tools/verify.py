"""Verifies the built Vite game in headless Chromium: audio fault isolation, smoothness and screenshots.

    npm run build && python3 tools/verify.py
"""
import functools, http.server, json, pathlib, shutil, socketserver, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
OUT = ROOT / 'out'
OUT.mkdir(parents=True, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=str(DIST))
    httpd = socketserver.TCPServer(('127.0.0.1', 0), handler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


# Every key a player might skip the intro with. Some of them also mean "start" or "reroll" on the title.
SKIP_KEYS = ('Enter', 'Escape', 'KeyP', 'Space', 'KeyE', 'KeyR', 'Digit2', 'KeyQ')


def check_intro_keys(page):
    """Presses real keys: a skip lands on the title and does nothing else, and a held key does not skip."""
    look = """() => JSON.stringify([clubDebug.state.mode, document.body.hasAttribute('data-intro'),
      clubDebug.state.venue, clubDebug.state.cast.band.name])"""
    problems = []
    for key in SKIP_KEYS:
        page.evaluate("""() => {
          clubDebug.returnToTitle();
          clubDebug.playIntro(1.0, false);
          clubDebug.step(1 / 60);
        }""")
        before = json.loads(page.evaluate(look))
        assert before[:2] == ['title', True], f'intro not playing before {key}: {before}'
        page.keyboard.down(key)
        page.evaluate('clubDebug.step(1 / 60);')
        page.keyboard.down(key)  # A second down without an up is what auto-repeat sends.
        page.evaluate('clubDebug.step(1 / 60);')
        page.keyboard.up(key)
        page.evaluate('clubDebug.step(1 / 60);')
        after = json.loads(page.evaluate(look))
        if after != ['title', False, *before[2:]]:
            problems.append(f'skip with {key}: {before} became {after}')

    # Hold the key that taps the mic for longer than the skip guard.
    page.evaluate('clubDebug.returnToTitle(); clubDebug.startIntro(); clubDebug.step(1 / 60);')
    page.keyboard.down('KeyE')
    page.evaluate('for (let i = 0; i < 30; i++) clubDebug.step(1 / 60);')
    page.keyboard.down('KeyE')
    page.evaluate('clubDebug.step(1 / 60);')
    if not json.loads(page.evaluate(look))[1]:
        problems.append('holding the first key skipped the intro')
    page.keyboard.up('KeyE')

    # Replay has focus after it is used from the keyboard: holding Enter to skip must not press it again.
    page.evaluate("""() => {
      clubDebug.skipIntro();
      clubDebug.step(1 / 60);
      document.getElementById('replayIntroBtn').focus();
    }""")
    page.keyboard.press('Enter')
    page.evaluate('for (let i = 0; i < 30; i++) clubDebug.step(1 / 60);')
    if not json.loads(page.evaluate(look))[1]:
        problems.append('Replay intro did not start from the keyboard')
    for _ in range(3):
        page.keyboard.down('Enter')
        page.evaluate('clubDebug.step(1 / 60);')
    page.keyboard.up('Enter')
    page.evaluate('clubDebug.step(1 / 60);')
    if json.loads(page.evaluate(look))[:2] != ['title', False]:
        problems.append(f'holding Enter to skip a replay ended at {page.evaluate(look)}')
    page.evaluate('clubDebug.returnToTitle(); clubDebug.skipIntro(); clubDebug.step(1 / 60);')
    assert not problems, 'intro keys: ' + '; '.join(problems)


def run_check(browser, url, label, viewport, touch=False):
    ctx = browser.new_context(viewport=viewport, has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)

    print(f'[{label}] loading {url}', flush=True)
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function('Boolean(window.clubDebug && window.clubDebug.mixer.ready)', timeout=90000)
    page.evaluate('clubDebug.freeze(true);')
    page.evaluate('clubDebug.startIntro(); clubDebug.step(1 / 60);')
    page.screenshot(path=str(OUT / f'club_{label}_0intro_wait.png'))
    page.evaluate('clubDebug.playIntro(0.55, false); clubDebug.step(1 / 60);')
    page.screenshot(path=str(OUT / f'club_{label}_0intro_mic.png'))
    page.evaluate('clubDebug.playIntro(2.75, false); clubDebug.step(1 / 60);')
    page.screenshot(path=str(OUT / f'club_{label}_0intro_zoom.png'))
    page.evaluate('clubDebug.skipIntro(); clubDebug.step(1 / 60);')
    if label == 'desktop':
        check_intro_keys(page)
        print(f'[{label}] intro keys ok', flush=True)
    print(f'[{label}] intro ok', flush=True)
    page.screenshot(path=str(OUT / f'club_{label}_1title.png'))
    print(f'[{label}] title ok', flush=True)
    page.evaluate("document.getElementById('startBtn').click(); clubDebug.step(1 / 60);")
    page.screenshot(path=str(OUT / f'club_{label}_1poster.png'))
    page.evaluate('clubDebug.returnToTitle(); clubDebug.step(1 / 60);')

    # Launch watch mode and check single-track plug isolation.
    page.evaluate('clubDebug.launch("watch"); clubDebug.simStep(0.4); clubDebug.step(1 / 60);')
    page.screenshot(path=str(OUT / f'club_{label}_2watch.png'))

    watch_ok = page.evaluate("""() => {
      clubDebug.pull('bass');
      clubDebug.simStep(1 / 60);
      const snap = Object.fromEntries(clubDebug.players.map(k => [k, clubDebug.mixer.inspectTrack(k)]));
      clubDebug.pull('bass');
      clubDebug.simStep(1 / 60);
      return snap;
    }""")
    assert watch_ok['bass']['fault'] == 'cut', f'watch bass fault missing: {watch_ok}'
    for k, info in watch_ok.items():
        if k != 'bass':
            assert info['fault'] is None, f'watch mode leaked fault onto {k}: {info}'
    print(f'[{label}] watch isolation ok', flush=True)

    # Launch live show (enters setup), screenshot setup & tutorial on desktop, then open doors and verify fault isolation.
    if label == 'desktop':
        page.evaluate("""() => {
          clubDebug.returnToTitle();
          clubDebug.launch('tutorial');
          for (let i = 0; i < 60 * 4; i++) clubDebug.simStep(1 / 60);
          clubDebug.step(1 / 60);
        }""")
        page.screenshot(path=str(OUT / f'club_{label}_tutorial.png'))
        print(f'[{label}] tutorial ok', flush=True)
    page.evaluate("""() => {
      clubDebug.returnToTitle();
      clubDebug.launch('show');
      clubDebug.simStep(0.5);
      clubDebug.step(1 / 60);
    }""")
    if label == 'desktop':
        page.screenshot(path=str(OUT / f'club_{label}_2setup.png'))
        print(f'[{label}] setup ok', flush=True)
    page.evaluate("""() => {
      clubDebug.skipSetup();
      for (let i = 0; i < 60 * 14; i++) clubDebug.simStep(1 / 60);
    }""")
    fault_matrix = page.evaluate("""() => {
      const sounds = {
        vocals: ['cut', 'crackle', 'droop', 'squeal'], guitar: ['cut', 'dull', 'crackle', 'wobble'], bass: ['cut', 'crackle', 'hum', 'wobble'],
        drums: ['cut', 'dull', 'squeal'], piano: ['cut', 'crackle', 'hum'], other: ['cut', 'dull', 'crackle', 'hum'],
      };
      const problems = [];
      for (const k of clubDebug.players) {
        for (const s of sounds[k]) {
          clubDebug.setFault(k, s);
          for (const other of clubDebug.players) {
            const info = clubDebug.mixer.inspectTrack(other);
            const want = other === k ? s : null;
            if (info.fault !== want) problems.push(`${k}:${s} leaked onto ${other}:${info.fault}`);
          }
          clubDebug.setFault(k, null);
        }
      }
      return problems;
    }""")
    assert not fault_matrix, f'Fault isolation breaches: {fault_matrix}'
    print(f'[{label}] all 22 track faults isolated', flush=True)

    # Measure 12 full rendered frames (SwiftShader software WebGL + draw call / triangle count).
    perf = page.evaluate("""() => {
      clubDebug.state.roadie.x = -2.1;
      clubDebug.state.roadie.z = -0.35;
      clubDebug.state.roadie.crouch = true;
      const times = [];
      for (let i = 0; i < 12; i++) {
        const t0 = performance.now();
        clubDebug.step(1 / 60);
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      const mean = times.reduce((a, b) => a + b, 0) / times.length;
      const p95 = times[Math.floor(times.length * 0.95)];
      return { meanMs: +mean.toFixed(2), p95Ms: +p95.toFixed(2), ...clubDebug.stats() };
    }""")
    page.screenshot(path=str(OUT / f'club_{label}_3show.png'))

    page.evaluate('clubDebug.finish(); clubDebug.step(1 / 60);')
    page.screenshot(path=str(OUT / f'club_{label}_4review.png'))

    if label == 'desktop':
        for vid in ('ballroom', 'festival'):
            page.evaluate(f"""async () => {{
              clubDebug.returnToTitle();
              clubDebug.setVenue('{vid}');
              await (async () => {{ while (!clubDebug.mixer.ready) await new Promise((r) => setTimeout(r, 50)); }})();
              clubDebug.launch('watch');
              clubDebug.simStep(0.4);
              clubDebug.step(1 / 60);
            }}""")
            page.screenshot(path=str(OUT / f'club_{label}_venue_{vid}.png'))
            print(f'[{label}] venue {vid} ok', flush=True)

    ctx.close()
    assert not errors, f'{label} browser errors: {errors}'
    return perf


def main():
    httpd, port = start_server()
    url = f'http://127.0.0.1:{port}/#debug'
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    launch_opts = {
        'args': [
            '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist',
            '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required',
        ],
    }
    if chrome:
        launch_opts['executable_path'] = chrome
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(**launch_opts)
            desktop = run_check(browser, url, 'desktop', {'width': 1280, 'height': 720}, touch=False)
            phone = run_check(browser, url, 'phone', {'width': 780, 'height': 360}, touch=True)
            browser.close()
    finally:
        httpd.shutdown()
    print(json.dumps({'desktop': desktop, 'phone': phone}, indent=2), flush=True)


if __name__ == '__main__':
    main()
