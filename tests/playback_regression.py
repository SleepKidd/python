"""Touch playback must visibly update its state, including programs with no variables."""
import functools,http.server,os,re,threading
from playwright.sync_api import sync_playwright,expect
class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path): return super().translate_path(path.removeprefix('/python'))
    def log_message(self,*_): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory='dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=os.getenv('BASE_URL',f'http://127.0.0.1:{server.server_port}/python/')
engine=os.getenv('BROWSER_ENGINE','chromium')
with sync_playwright() as pw:
    options={'executable_path':os.getenv('CHROME')} if engine=='chromium' else {}
    browser=getattr(pw,engine).launch(**options)
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    for lesson,expected in [('a0-2','2 + 3\n'),('a0-0','5\n'),('a3-2','16\n'),('b4-6','2\n')]:
        page.goto(base+'#/lesson/'+lesson)
        lab=page.get_by_role('region',name='Живой Python в уроке')
        lab.get_by_role('button',name='Запустить анимацию',exact=True).tap()
        # Re-selecting the active tab while the Worker is loading used to
        # terminate it and leave the player permanently busy.
        expect(lab.get_by_role('button',name='Запускаем…',exact=True)).to_be_visible()
        lab.get_by_role('button',name='Первый пример',exact=True).tap()
        scene=lab.locator('.runtime-scene')
        expect(scene).to_be_visible(timeout=65000)
        # WebKit used to retarget a touch to the tape container when the
        # horizontally scrolled buttons gained focus, leaving the old step.
        lab.get_by_role('button',name='Сначала живой пример',exact=True).tap()
        total=int(re.search(r'/ (\d+)',scene.locator('.runtime-caption').inner_text())[1])
        index=0
        while index<total-1:
            index=min(index+5,total-1)
            scene.locator('.runtime-tape button').last.tap()
            expect(scene.locator('.runtime-caption')).to_contain_text(f'Событие {index+1} / {total}')
        for repeat in range(2):
            lab.get_by_role('button',name='Сначала живой пример',exact=True).tap()
            expect(scene.locator('.runtime-output pre')).to_have_text('Пока нет вывода')
            expect(scene.locator('.runtime-caption')).to_contain_text('Событие 1 /')
            step=lab.get_by_role('button',name='Следующий шаг живого примера',exact=True)
            count=0
            while not step.is_disabled():
                before=scene.locator('.runtime-caption').inner_text()
                step.tap()
                expect(scene.locator('.runtime-caption')).not_to_have_text(before)
                count+=1
                assert count<100
            expect(scene.locator('.runtime-output pre')).to_have_text(expected)
            expect(scene.locator('.runtime-instruction')).to_contain_text('Программа завершена')
            expect(lab.locator('.inline-status')).to_contain_text('Конец воспроизведения')
            # Direct tape selection must update the visible panel, not just button styles.
            scene.locator('.runtime-tape button').last.tap()
            expect(scene.locator('.runtime-output pre')).to_have_text(expected)
        lab.get_by_role('button',name='Сначала живой пример',exact=True).tap()
        lab.get_by_role('button',name='Продолжить',exact=True).tap()
        expect(scene.locator('.runtime-caption')).not_to_contain_text('Событие 1 /',timeout=4000)
        if lab.get_by_role('button',name='Пауза',exact=True).count(): lab.get_by_role('button',name='Пауза',exact=True).tap()
        # A player pinned below the site header must remain touchable while viewing the trace.
        controls=lab.locator('.inline-controls')
        box=controls.bounding_box()
        assert box['y']>=70,(engine,box)
    lab.get_by_text('Код запускаемого примера',exact=True).tap()
    lab.get_by_label('Код живого эксперимента').fill('for i in range(3):\n    print("A" * 500)')
    expect(scene).to_have_count(0)
    expect(scene).to_be_visible(timeout=65000)
    lengths=set()
    while True:
        lengths.add(scene.locator('[data-output-length]').get_attribute('data-output-length'))
        step=lab.get_by_role('button',name='Следующий шаг живого примера',exact=True)
        if step.is_disabled(): break
        step.tap()
    assert {'501','1002','1503'}.issubset(lengths),lengths
    expect(scene.locator('.output-count')).to_contain_text('последний фрагмент')
    page.goto(base+'#/lesson/a2-1')
    diagram=page.get_by_role('region',name='Наглядная схема темы')
    diagram.get_by_role('button',name='Другой пример',exact=True).tap()
    nodes=diagram.locator('.authored-node')
    nodes.last.tap()
    expect(diagram.locator('.concept-detail strong')).to_contain_text('Строка '+str(nodes.count()))
    expect(diagram.locator('.selected-example-line')).to_have_text(nodes.last.locator('code').inner_text())
    nodes.first.tap()
    expect(diagram.locator('.concept-detail strong')).to_contain_text('Строка 1 ')
    assert not errors,errors
    browser.close()
server.shutdown()
print(engine+': touch controls, before/after output, repeated restart, autoplay, sticky controls and alternate-step content passed.')
