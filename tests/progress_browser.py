"""Regression tests for real client-side progress, migration and learning tools."""
import functools,http.server,os,threading,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path): return super().translate_path(path.removeprefix('/python'))
    def log_message(self,*a): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory='dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=os.getenv('BASE_URL',f'http://127.0.0.1:{server.server_port}/python/')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--disable-gpu'])
    p=browser.new_page(viewport={'width':1360,'height':880})
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    def route(r): p.goto(base+'#/'+r); p.locator('main h1').first.wait_for()
    def click(t): p.get_by_text(t,exact=True).first.click()
    def state(): return p.evaluate("JSON.parse(localStorage.getItem('kontur-v1'))")
    route('lesson/a0-0')
    click('Следующий урок')
    expect(p.locator('main h1')).not_to_have_text('Что такое программирование')
    assert not state()['done'].get('a0-0')
    route('lesson/a0-0')
    click('Отметить прочитанным')
    assert state()['done']['a0-0'] is True
    expect(p.get_by_text('Освоение темы',exact=True)).to_be_visible()
    questions=json.loads(Path('dist/data/a0-0.json').read_text())[8]
    cards=p.locator('section .card').filter(has=p.locator('.answer'))
    for i,q in enumerate(questions):
        cards.nth(i).get_by_text(q[2] if i==0 else q[1],exact=True).click()
    assert state()['quiz']['a0-0']==67
    assert state()['review'][0]['prompt']==questions[0][0]
    route('progress')
    expect(p.get_by_text('Журнал ошибок',exact=True)).to_be_visible()
    expect(p.get_by_text(questions[0][0],exact=False).first).to_be_visible()
    route('roadmap')
    expect(p.locator('main h2')).to_have_count(9)
    click('Пройти диагностику · 9 вопросов')
    expect(p.locator('main .answer')).to_have_count(27)
    for card in p.locator('section .card').filter(has=p.locator('.answer')).all(): card.locator('.answer').first.click()
    expect(p.get_by_text('Результат:',exact=False).first).to_be_visible()
    route('review')
    click('Показать ответ')
    expect(p.get_by_role('button',name='Следующая →')).to_be_enabled()
    click('Следующая →')
    expect(p.get_by_role('button',name='Показать ответ')).to_be_visible()
    route('settings')
    p.on('dialog',lambda dialog: dialog.accept())
    before=state()
    with tempfile.TemporaryDirectory() as tmp:
        f=Path(tmp)/'invalid.json';f.write_text(json.dumps({**before,'done':[]}))
        p.locator('input[type=file]').set_input_files(f)
        p.wait_for_timeout(300)
        assert state()==before,'Invalid import changed progress'
    p.evaluate("localStorage.setItem('kontur-v1','{broken')")
    p.reload()
    expect(p.get_by_text('Скачать исходную копию',exact=True)).to_be_visible()
    expect(p.locator('main [role=alert]').first).to_be_visible()
    assert p.evaluate("localStorage.getItem('kontur-v1-recovery')")=='{broken'
    route('home')
    for w in [390,820,1440]:
        p.set_viewport_size({'width':w,'height':820})
        for r in ['roadmap','review','progress','lesson/a0-0']:
            route(r);p.wait_for_timeout(120)
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),(w,r)
    assert not errors,errors
    print('Progress: read/mastery, quiz log, roadmap diagnostic, flashcards, invalid import, corrupt recovery and responsive layout passed.')
    browser.close()
server.shutdown()
