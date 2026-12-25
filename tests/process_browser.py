"""Verify visual state against real Python trace events and packet coordinates."""
import functools, http.server, os, threading
from playwright.sync_api import sync_playwright, expect

class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path): return super().translate_path(path.removeprefix('/python'))
    def log_message(self,*_): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory='dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=os.getenv('BASE_URL',f'http://127.0.0.1:{server.server_port}/python/')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    page=browser.new_page(viewport={'width':1280,'height':1000})
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.goto(base+'#/editor')
    page.locator('.cm-content').first.fill('total = 0\nfor i in range(3):\n    total += i\nprint(total)')
    page.get_by_role('button',name='По шагам',exact=True).click()
    scene=page.get_by_role('region',name='Реальное состояние Python')
    expect(scene).to_be_visible(timeout=65000)
    trace=page.locator('.editor-trace')
    seen=[]
    while True:
        value=scene.locator('[data-variable="total"]')
        if value.count(): seen.append(value.get_attribute('data-value'))
        if trace.get_by_role('button',name='Шаг →',exact=True).is_disabled(): break
        trace.get_by_role('button',name='Шаг →',exact=True).click()
    assert '0' in seen and '1' in seen and '3' in seen,seen
    expect(scene.locator('.runtime-output pre')).to_have_text('3\n')
    expect(scene.locator('[data-variable="i"]')).to_have_attribute('data-value','2')
    trace.get_by_role('button',name='Сначала',exact=True).click()
    trace.get_by_role('button',name='Шаг →',exact=True).click()
    expect(scene.locator('.runtime-loop')).to_contain_text('№1')
    for _ in range(2): trace.get_by_role('button',name='Шаг →',exact=True).click()
    expect(scene.locator('.runtime-loop')).to_contain_text('№2')
    for width in [320,1280]:
        page.set_viewport_size({'width':width,'height':1000})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
    if os.getenv('VISUAL_OUTPUT'):
        scene.screenshot(path=os.path.join(os.environ['VISUAL_OUTPUT'],'kontur-python-process.png'))
    # Equal variable names in separate frames must never be shown as one assignment.
    page.locator('.cm-content').first.fill('x = 100\ndef f():\n    x = 1\n    return x\nf()\nprint(x)')
    page.get_by_role('button',name='По шагам',exact=True).click()
    expect(page.get_by_role('log').first).to_contain_text('100',timeout=65000)
    expect(scene).to_be_visible()
    found_function=False
    while True:
        caption=scene.locator('.runtime-caption').inner_text()
        if '· f' in caption:
            found_function=True
            assert '100' not in scene.locator('.memory-value del').all_text_contents()
        if trace.get_by_role('button',name='Шаг →',exact=True).is_disabled(): break
        trace.get_by_role('button',name='Шаг →',exact=True).click()
    assert found_function
    expect(scene.locator('[data-variable="x"]')).to_have_attribute('data-value','100')
    page.goto(base+'#/lesson/n6-1')
    demo=page.locator('.network-demo')
    expect(demo).to_be_visible()
    demo.get_by_role('button',name='Следующий шаг',exact=True).click()
    slider=demo.get_by_label('Положение пакета',exact=True)
    def scrub(value):
        slider.focus()
        slider.press('Home' if value==0 else 'End')
    scrub(0)
    packet=demo.locator('.net-packet')
    start=packet.evaluate('e=>[parseFloat(e.style.left),parseFloat(e.style.top)]')
    scrub(100)
    end=packet.evaluate('e=>[parseFloat(e.style.left),parseFloat(e.style.top)]')
    assert start!=end,(start,end)
    scrub(0)
    demo.get_by_role('button',name='Продолжить',exact=True).click()
    page.wait_for_timeout(600)
    moving=packet.evaluate('e=>[parseFloat(e.style.left),parseFloat(e.style.top)]')
    assert moving!=start,(moving,start)
    demo.get_by_role('button',name='Пауза',exact=True).click()
    page.wait_for_timeout(100)
    stopped=packet.get_attribute('style')
    page.wait_for_timeout(300)
    assert packet.get_attribute('style')==stopped
    if os.getenv('VISUAL_OUTPUT'):
        demo.locator('.net-diagram').screenshot(path=os.path.join(os.environ['VISUAL_OUTPUT'],'kontur-packet-process.png'))
    assert not errors,errors
    browser.close()
server.shutdown()
print('Real loop variables 0/1/3, repeated loop visits, output, packet scrubbing/motion/pause and mobile passed.')
