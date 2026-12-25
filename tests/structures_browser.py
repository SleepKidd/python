"""Real list mutation, aliases, arguments and recursive stack snapshots."""
import functools,http.server,os,threading
from playwright.sync_api import sync_playwright,expect
class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path): return super().translate_path(path.removeprefix('/python'))
    def log_message(self,*_): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory='dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=os.getenv('BASE_URL',f'http://127.0.0.1:{server.server_port}/python/')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    page=browser.new_page(viewport={'width':1280,'height':1000},reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.goto(base+'#/editor')
    page.locator('.cm-content').first.fill('a = [1, 2]\nb = a\na.append(3)\na[0] = 9\na.pop(1)\nprint(a, b)')
    page.get_by_role('button',name='По шагам',exact=True).click()
    scene=page.get_by_role('region',name='Реальное состояние Python')
    expect(scene).to_be_visible(timeout=65000)
    trace=page.locator('.editor-trace')
    snapshots=[]
    while True:
        lists=scene.get_by_role('region',name='Элементы списков')
        if lists.count():
            snapshots.append(lists.locator('[data-item]').evaluate_all('es=>es.map(e=>e.dataset.item)'))
        next=trace.get_by_role('button',name='Шаг →',exact=True)
        if next.is_disabled(): break
        next.click()
    assert ['1','2'] in snapshots and ['1','2','3'] in snapshots and ['9','2','3'] in snapshots and ['9','3'] in snapshots,snapshots
    expect(scene.locator('.list-object-heading')).to_contain_text('a = b')
    expect(scene.locator('.list-object')).to_have_count(1)
    if os.getenv('VISUAL_OUTPUT'): scene.locator('.list-scene').screenshot(path=os.path.join(os.environ['VISUAL_OUTPUT'],'kontur-list-cells.png'))
    page.goto(base+'#/lesson/a6-8')
    lab=page.get_by_role('region',name='Живой Python в уроке')
    expect(lab.get_by_label('Исходное значение Аргументы вызова total',exact=True)).to_have_value('3')
    lab.get_by_role('button',name='Запустить анимацию',exact=True).click()
    scene=lab.get_by_role('region',name='Реальное состояние Python')
    expect(scene).to_be_visible(timeout=65000)
    max_depth=0;returns=[];arguments=[];saw_unwind=False
    while True:
        depth=scene.locator('.stack-frame').count()
        if depth>max_depth:
            max_depth=depth
            if depth==5 and os.getenv('VISUAL_OUTPUT'): scene.locator('.call-scene').screenshot(path=os.path.join(os.environ['VISUAL_OUTPUT'],'kontur-recursion-stack.png'))
        if depth and depth<max_depth: saw_unwind=True
        if scene.locator('.argument-bindings').count(): arguments.append(scene.locator('.argument-bindings').inner_text())
        if scene.locator('[data-return-value]').count(): returns.append(scene.locator('[data-return-value]').get_attribute('data-return-value'))
        next=lab.get_by_role('button',name='Следующий шаг живого примера',exact=True)
        if next.is_disabled(): break
        next.click()
    assert max_depth==5 and saw_unwind,(max_depth,saw_unwind)
    assert all(value in returns for value in ['0','1','3','6']),returns
    assert any('3' in value and 'n' in value for value in arguments),arguments
    expect(scene.locator('.runtime-output pre')).to_have_text('6\n')
    lab.get_by_label('Исходное значение Аргументы вызова total',exact=True).fill('4')
    expect(scene).to_have_count(0)
    expect(scene).to_be_visible(timeout=65000)
    while not lab.get_by_role('button',name='Следующий шаг живого примера',exact=True).is_disabled(): lab.get_by_role('button',name='Следующий шаг живого примера',exact=True).click()
    expect(scene.locator('.runtime-output pre')).to_have_text('10\n')
    for width in [320,390,1280]:
        page.set_viewport_size({'width':width,'height':1000})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
    assert not errors,errors
    browser.close()
server.shutdown()
print('List cells, shared identity, captured arguments, recursion depth/returns, automatic input replay and mobile passed.')
