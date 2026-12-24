"""Visual-system and responsive regression checks, run after npm run build."""
import functools
import http.server
import os
import threading
from playwright.sync_api import sync_playwright, expect


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/python'))

    def log_message(self, *_):
        pass


server = http.server.ThreadingHTTPServer(
    ('127.0.0.1', 0), functools.partial(Handler, directory=os.getenv('DIST_DIR', 'dist'))
)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = os.getenv('BASE_URL', f'http://127.0.0.1:{server.server_port}/python/')
routes = [
    'home', 'progress', 'stars', 'roadmap', 'review', 'p', 'n', 's',
    'practice', 'labs', 'editor', 'flow', 'network', 'exams', 'projects',
    'interview', 'ref', 'netref', 'terms', 'faq', 'settings', 'account',
    'lesson/a0-0', 'practice/a0-0/0', 'exams/a0', 'labs/0', 'projects/0',
]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'), args=['--disable-gpu'])
    p = browser.new_page(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    p.set_default_timeout(12000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda e: errors.append(e.text) if e.type == 'error' else None)
    p.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)

    def visit(route):
        p.goto(base + '#/' + route)
        p.locator('main h1').first.wait_for()
        expect(p.locator('main .loading')).to_have_count(0)
        p.wait_for_timeout(60)

    def bg():
        return p.locator('.cm-editor').first.evaluate('(e) => getComputedStyle(e).backgroundColor')

    visit('editor')
    expect(p.locator('html')).to_have_class('dark')
    p.locator('.cm-content').first.fill('print(42)')
    dark_bg = bg()
    p.get_by_title('Сменить тему').click()
    expect(p.locator('html')).to_have_class('light')
    expect(p.locator('.cm-content').first).to_contain_text('print(42)')
    assert dark_bg != bg(), 'Editor surface must follow the interface theme'
    p.reload()
    expect(p.locator('html')).to_have_class('light')
    expect(p.locator('.cm-content').first).to_contain_text('print(42)')
    for theme in ['light', 'dark']:
        if p.locator('html').get_attribute('class') != theme:
            p.get_by_title('Сменить тему').click()
        for width in [320, 390, 820, 1440]:
            p.set_viewport_size({'width': width, 'height': 900})
            for route in routes:
                visit(route)
                assert p.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), (theme, width, route)
                assert p.locator('html').get_attribute('class') == theme, (theme, route)
        # Mobile navigation and accessible search.
        p.set_viewport_size({'width': 390, 'height': 844})
        visit('home')
        dock = p.get_by_role('navigation', name='Быстрые переходы')
        expect(dock).to_be_visible()
        dock.get_by_role('link', name='Аккаунт', exact=True).click()
        expect(p.locator('main h1')).to_have_text('Аккаунт')
        p.get_by_role('button', name='Создать аккаунт', exact=True).click()
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth + 2')
        dock.get_by_role('link', name='Главная', exact=True).click()
        expect(p.get_by_label('Как учиться в Контуре')).to_be_visible()
        p.get_by_title('Меню').click()
        p.get_by_role('navigation', name='Разделы платформы').get_by_text('Python', exact=True).click()
        expect(p.locator('main h1')).to_contain_text('Python')
        p.get_by_title('Поиск').click()
        p.get_by_role('textbox', name='Урок, модуль или раздел').fill('zzzz-test')
        expect(p.get_by_role('dialog')).to_contain_text('Ничего не найдено')
        p.keyboard.press('Escape')
        expect(p.get_by_role('dialog')).to_have_count(0)
    assert not errors, errors[:10]
    print(f'Glass UI: {len(routes)*8} route/theme/viewport checks, editor and navigation passed')
    browser.close()
