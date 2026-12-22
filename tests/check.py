"""Run after npm run build. pip install playwright && playwright install chromium"""
import json,os,threading,functools,http.server,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):
        return super().translate_path(path.removeprefix('/python'))
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory='dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=os.getenv('BASE_URL',f'http://127.0.0.1:{server.server_port}/python/')
mods=json.loads(Path('src/catalog.json').read_text())
ls=[l for m in mods for l in m['items']]
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--disable-gpu'])
 p=b.new_page(viewport={'width':1360,'height':880})
 p.set_default_timeout(12000)
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
 p.on('response',lambda r:errors.append(str(r.status)+r.url) if r.status>=400 else None)
 def visit(route):
    p.goto(base+'#/'+route)
    p.locator('main h1').first.wait_for()
 def click(t):p.get_by_text(t,exact=True).first.click()
 def log(t):expect(p.get_by_role('log').first).to_contain_text(t,timeout=60000)
 def code(t):
    p.locator('.cm-content').first.click()
    p.keyboard.press('Control+a');p.keyboard.insert_text(t)
 visit('home')
 p.locator('[title="Сменить тему"]').click();p.reload()
 expect(p.locator('html')).to_have_class('light')
 p.locator('[title="Поиск"]').click();p.locator('.modal input').fill(ls[0]['title'])
 p.locator('.modal a').first.click();click('В закладки')
 visit('stars');expect(p.locator('main')).to_contain_text(ls[0]['title'])
 visit('editor');p.locator('textarea').fill('Лена');click('Запустить');log('Привет, Лена')
 code('for i in range(3):\n    print(i)');click('По шагам');log('0\n1\n2');click('Шаг →')
 code('import sqlite3\nprint(sqlite3.connect(":memory:").execute("select 42").fetchone()[0])');click('Запустить');log('42')
 code('print(1/0)');click('Запустить');log('ZeroDivisionError')
 code('while True: pass');click('Запустить');log('Выполнение');click('Стоп');log('Остановлено')
 click('Очистить');log('›')
 visit('practice/a0-0/0')
 for j in range(6):p.get_by_text('Подсказка ·').first.click()
 expect(p.locator('main')).to_contain_text('Разбор решения')
 code('print(0)');click('Проверить');log('Ожидалось')
 code('print(10+1)');click('Проверить');log('Все тесты пройдены')
 p.reload();expect(p.locator('.cm-content').first).to_contain_text('10+1')
 visit('exams/a0')
 expected=len(next(m for m in mods if m['id']=='a0')['items'])*2
 expect(p.locator('section .card').filter(has=p.locator('.answer'))).to_have_count(expected,timeout=20000)
 for card in p.locator('section .card').filter(has=p.locator('.answer')).all():
    card.locator('.answer').first.click()
 click('Завершить тест');expect(p.locator('main')).to_contain_text('Пройти заново')
 visit('flow');click('Шаг →');expect(p.locator('main')).to_contain_text('Шаг 2')
 click('Пуск');click('Пауза');click('Сначала');expect(p.locator('main')).to_contain_text('Шаг 1')
 visit('network');click('Проверить связь');log('ARP');click('Пауза');click('Следующий пакет');log('Получен')
 p.get_by_label('Источник').select_option('1');p.get_by_label('Цель').select_option('2');click('Разъединить')
 p.get_by_label('Источник').select_option('0');p.get_by_label('Цель').select_option('3');click('Проверить связь');log('Нет маршрута')
 click('Сначала');click('+ ПК');p.get_by_label('Цель').select_option('1');click('Соединить');click('Получить IP');log('192.168.1.4')
 visit('settings')
 with tempfile.TemporaryDirectory() as tmp:
    with p.expect_download() as save:click('Экспорт JSON')
    f=Path(tmp)/'progress.json';save.value.save_as(f)
    data=json.loads(f.read_text());assert data['solved']['a0-0_0'] and 'a0' in data['exams']
    p.on('dialog',lambda d:d.accept())
    click('Сбросить всё');expect(p.locator('html')).to_have_class('dark')
    p.locator('input[type=file]').set_input_files(f);expect(p.locator('html')).to_have_class('light')
 print('Core checks passed',flush=True)
 for w in [390,820,1440]:
    p.set_viewport_size(dict(width=w,height=820))
    for route in ['home','progress','stars','p','n','s','practice','labs','editor','flow','network','exams','projects','interview','ref','netref','terms','faq','settings','lesson/a0-0','labs/0','projects/0']:
        visit(route);p.wait_for_timeout(90)
        if p.evaluate('document.documentElement.scrollWidth>innerWidth+2'):errors.append((w,route,'overflow'))
 print('Responsive checks',errors[:10],flush=True)
 if not os.getenv('SHORT'):
    for l in ls:
        visit('lesson/'+l['id'])
        expect(p.locator('main h1')).to_have_text(l['title'])
        expect(p.locator('main .answer')).to_have_count(9)
        for i in range(l['count']):
            visit('practice/'+l['id']+'/'+str(i))
            expect(p.locator('main')).to_contain_text('Подсказка')
    for m in mods:
        visit('exams/'+m['id'])
        expect(p.locator('.answer')).to_have_count(len(m['items'])*6)
    for route,n in [('labs',50),('projects',15)]:
        for i in range(n):
            visit(route+'/'+str(i));expect(p.locator('main')).to_contain_text('Подсказка')
 print(len(ls),'lessons in catalogue. Errors:',errors[:20])
 assert not errors
 b.close()
