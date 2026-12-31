"""A page of the built game that a check can press keys, sticks and buttons on."""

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
        self.page.wait_for_function('clubDebug.mixer.ready', timeout=30000)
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


def ready(page):
    page.wait_for_function('Boolean(window.clubDebug && window.clubDebug.mixer.ready)', timeout=60000)
    page.evaluate('clubDebug.freeze(true); clubDebug.skipIntro(); clubDebug.step(1 / 60);')
