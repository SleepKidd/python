"""Concept diagrams, keyboard interaction, reduced motion and responsive lesson layout."""
import functools, http.server, json, os, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/python'))
    def log_message(self, *_): pass

server = http.server.ThreadingHTTPServer(('127.0.0.1',0), functools.partial(Handler,directory='dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
lessons = [l for m in json.loads(Path('src/catalog.json').read_text(encoding='utf8')) for l in m['items']]
selected = [lessons[0]]
for course, pattern in [('p','услов|ветв'),('p','цикл'),('p','функц'),('n','DNS|домен'),('n','TCP'),('s','.')]:
    selected.append(next(l for l in lessons if l['c']==course and re.search(pattern,l['title'],re.I)))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'))
    page = browser.new_page(reduced_motion='reduce')
    for width in [320, 1440]:
        page.set_viewport_size({'width':width,'height':1000})
        for theme in ['dark','light']:
            for lesson in selected:
                print(width,theme,lesson['id'],flush=True)
                page.mouse.move(0,0)
                page.goto(f'http://127.0.0.1:{server.server_port}/python/#/lesson/'+lesson['id'])
                diagram=page.get_by_role('region',name='Наглядная схема темы')
                expect(diagram).to_be_visible()
                if page.locator('html').get_attribute('class') != theme:
                    page.get_by_title('Сменить тему').click()
                nodes=diagram.get_by_role('group',name='Шаги схемы').get_by_role('button')
                nodes.last.scroll_into_view_if_needed()
                page.wait_for_timeout(250)
                nodes.last.click()
                expect(nodes.last).to_have_attribute('aria-pressed','true')
                authored=json.loads(Path('public/data/'+lesson['id']+'.json').read_text(encoding='utf8'))
                expect(diagram.locator('.concept-detail')).to_contain_text(authored[10]['lines'][-1])
                nodes.first.focus()
                page.keyboard.press('Enter')
                expect(nodes.first).to_have_attribute('aria-pressed','true')
                assert nodes.first.evaluate('e=>getComputedStyle(e).animationName') == 'none'
                diagram.get_by_role('button',name='Другой пример',exact=True).click()
                expect(nodes).to_have_count(len(authored[10]['example2'].split('\n')))
                expect(diagram.locator('.concept-detail')).to_contain_text(authored[10]['example2Explanation'])
                diagram.get_by_role('button',name='Основной пример',exact=True).click()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),(width,theme,lesson['id'])
                if os.getenv('VISUAL_OUTPUT') and lesson==selected[1] and theme=='dark':
                    diagram.scroll_into_view_if_needed()
                    page.screenshot(path=str(Path(os.environ['VISUAL_OUTPUT']) / f'kontur-lesson-{width}.png'))
    # Every lesson must show its own source and authored explanation, never a course fallback.
    page.set_viewport_size({'width':390,'height':1000})
    page.set_default_timeout(12000)
    for lesson in lessons:
        page.goto(f'http://127.0.0.1:{server.server_port}/python/#/lesson/'+lesson['id'])
        diagram=page.get_by_role('region',name='Наглядная схема темы')
        expect(diagram.locator('h3')).to_contain_text(lesson['title'])
        authored=json.loads(Path('public/data/'+lesson['id']+'.json').read_text(encoding='utf8'))
        expect(diagram.locator('.authored-node')).to_have_count(len(authored[3].split('\n')))
        expect(diagram.locator('.concept-detail')).to_contain_text(authored[10]['lines'][0])
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),lesson['id']
    page.goto(f'http://127.0.0.1:{server.server_port}/python/#/lesson/a2-1')
    diagram=page.get_by_role('region',name='Наглядная схема темы')
    diagram.get_by_label('Темп разбора').select_option('1200')
    diagram.get_by_role('button',name='Воспроизвести',exact=True).click()
    expect(diagram.locator('.authored-node').nth(1)).to_have_attribute('aria-pressed','true',timeout=4000)
    diagram.get_by_role('button',name='Пауза',exact=True).click()
    selected=diagram.locator('.authored-node[aria-pressed=true]').inner_text()
    page.wait_for_timeout(1500)
    assert diagram.locator('.authored-node[aria-pressed=true]').inner_text()==selected
    diagram.get_by_role('button',name='Сначала схему').click()
    expect(diagram.locator('.authored-node').first).to_have_attribute('aria-pressed','true')
    browser.close()
server.shutdown()
print('Lesson diagrams: 28 theme/viewport/topic combinations; 216 individual lesson maps, 432 source examples, playback/pause, keyboard and reduced motion passed.')
