"""Touch targets remain reachable on narrow and landscape phone screens."""
import functools,http.server,os,threading
from playwright.sync_api import sync_playwright,expect
class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):return super().translate_path(path.removeprefix('/python'))
    def log_message(self,*_):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=os.getenv('DIST_DIR','dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=os.getenv('BASE_URL',f'http://127.0.0.1:{server.server_port}/python/')
engine=os.getenv('BROWSER_ENGINE','chromium')
with sync_playwright() as pw:
    browser=getattr(pw,engine).launch(**({'executable_path':os.getenv('CHROME')} if engine=='chromium' else {}))
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce')
    page.goto(base+'#/lesson/a0-0')
    lab=page.get_by_role('region',name='Живой Python в уроке')
    lab.get_by_role('button',name='Запустить анимацию',exact=True).tap()
    expect(lab.locator('.runtime-scene')).to_be_visible(timeout=65000)
    for width,height in [(320,568),(390,844),(844,390)]:
        page.set_viewport_size({'width':width,'height':height})
        lab.get_by_role('button',name='Сначала живой пример',exact=True).tap()
        for button in lab.locator('.runtime-tape button').all():
            button.tap()
            expect(button).to_have_attribute('aria-current','step')
        lab.get_by_role('button',name='Предыдущий шаг живого примера',exact=True).tap()
        expect(lab.locator('.runtime-caption')).to_contain_text('Событие 1 /')
        lab.get_by_role('button',name='Следующий шаг живого примера',exact=True).tap()
        expect(lab.locator('.runtime-output pre')).to_have_text('5\n')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
        print(engine,width,height,'Python touch targets passed',flush=True)
    page.goto(base+'#/lesson/n6-1')
    demo=page.locator('.network-demo');expect(demo).to_be_visible()
    for width,height in [(320,568),(390,844),(844,390)]:
        page.set_viewport_size({'width':width,'height':height})
        demo.get_by_role('button',name='Сначала',exact=True).tap()
        title=demo.locator('.net-step h4').inner_text()
        demo.get_by_role('button',name='Следующий шаг',exact=True).tap()
        expect(demo.locator('.net-step h4')).not_to_have_text(title)
        demo.get_by_role('button',name='Назад',exact=True).tap()
        expect(demo.locator('.net-step h4')).to_have_text(title)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
        print(engine,width,height,'network touch targets passed',flush=True)
    browser.close()
server.shutdown()
