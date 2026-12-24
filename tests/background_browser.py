"""Check the actual bottom viewport, including the margin below main content."""
import functools, http.server, io, os, threading
from PIL import Image
from playwright.sync_api import sync_playwright

class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/python'))
    def log_message(self, *_):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory='dist'))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'))
    page = browser.new_page(reduced_motion='reduce')
    for width in [390, 1440, 2050]:
        page.set_viewport_size({'width': width, 'height': 970})
        page.goto(f'http://127.0.0.1:{server.server_port}/python/#/home')
        page.locator('.course-artwork').first.wait_for()
        for theme in ['dark', 'light']:
            if page.locator('html').get_attribute('class') != theme:
                page.get_by_title('Сменить тему').click()
            page.evaluate('scrollTo(0,document.documentElement.scrollHeight)')
            page.wait_for_timeout(100)
            screenshot = page.screenshot()
            image = Image.open(io.BytesIO(screenshot)).convert('RGB')
            # Exclude the intentionally opaque mobile dock, but include all desktop bottom gutter.
            end = 880 if width < 721 else 969
            jumps = [max(abs(a-b) for a,b in zip(image.getpixel((width-3,y)), image.getpixel((width-3,y+1)))) for y in range(end)]
            assert max(jumps) < 12, (width, theme, max(jumps))
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
            if os.getenv('VISUAL_OUTPUT'):
                from pathlib import Path
                output = Path(os.environ['VISUAL_OUTPUT'])
                output.mkdir(exist_ok=True)
                if width == 2050:
                    page.screenshot(path=str(output / f'kontur-background-{theme}.png'))
                if width == 1440 and theme == 'dark':
                    page.evaluate('scrollTo(0,0)')
                    page.screenshot(path=str(output / 'kontur-artwork-desktop.png'), full_page=True)
    browser.close()
server.shutdown()
print('Bottom background continuity: 390, 1440, 2050px; dark and light passed.')
