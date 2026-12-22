"""Focused real-browser checks: run after build, optionally set BASE_URL and CHROME."""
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

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=os.getenv('DIST_DIR', 'dist')))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = os.getenv('BASE_URL', f'http://127.0.0.1:{server.server_port}/python/')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'), args=['--disable-gpu'])
    page = browser.new_page(viewport={'width': 1280, 'height': 850})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '#/editor')
    console = page.get_by_role('log').first
    input_area = page.locator('.editor textarea').first
    code_area = page.locator('.cm-content').first
    def code(source):
        code_area.click()
        page.keyboard.press('Control+a')
        page.keyboard.insert_text(source)
    def click(label):
        page.get_by_role('button', name=label, exact=True).first.click()
    def result(text, timeout=60000):
        expect(console).to_contain_text(text, timeout=timeout)

    code('name = input()\nage = int(input())\nprint(name, age)')
    input_area.fill('Лена\n19')
    page.reload()
    expect(input_area).to_have_value('Лена\n19')
    expect(code_area).to_contain_text('age = int(input())')
    click('Запустить')
    result('Лена 19')
    code('print(int(input()))\nprint(input())')
    input_area.fill('x')
    click('Запустить')
    result('ValueError')
    result('Проверь формат значения')
    code('n = int(input())\nfor x in range(n):\n    print(x)')
    input_area.fill('2')
    click('По шагам')
    result('0\n1')
    expect(page.locator('.trace .current').first).to_be_visible()
    click('Шаг →')
    click('← Шаг')

    # Both the explicit stop and automatic deadline really terminate infinite Python.
    code('while True: pass')
    page.get_by_role('button', name='Запустить', exact=True).dblclick()
    result('Выполнение')
    expect(input_area).to_be_disabled()
    click('Стоп')
    result('Остановлено')
    expect(input_area).to_be_enabled()
    code('print(42)')
    click('Запустить')
    result('42')
    code('while True: pass')
    click('Запустить')
    result('Превышено 8 секунд', timeout=75000)
    expect(page.get_by_role('button', name='Запустить', exact=True)).to_be_enabled()
    code('print("после остановки")')
    click('Запустить')
    result('после остановки')

    click('Полноэкранный режим')
    expect(page.get_by_role('button', name='Выйти из полноэкранного режима')).to_be_visible()
    assert page.evaluate('document.fullscreenElement?.classList.contains("editor")')
    click('Выйти из полноэкранного режима')
    page.wait_for_function('document.fullscreenElement === null')

    print('Python input, traceback, trace, explicit stop, timeout and fullscreen passed', flush=True)
    page.goto(base + '#/practice/a0-0/0')
    code('print(0)')
    click('Проверить')
    result('Ожидалось')
    code('print(11)')
    click('Проверить')
    result('Все тесты пройдены')
    # This exercise has two distinct inputs. Hardcoding the first result must
    # fail the second; an alternative implementation should pass both cases.
    page.goto(base + '#/practice/a4-7/0')
    code('print([9, 2, 1])')
    click('Проверить')
    result('Тест 2')
    result('Ожидалось')
    code('nums = [int(input()) for _ in range(3)]\nnums.sort()\nprint(nums[::-1])')
    click('Проверить')
    result('✓ Тест 2')
    result('Все тесты пройдены')
    assert not errors, errors
    print('Editor: input reload, code reload, run, traceback, trace forward/back, duplicate start, manual stop, timeout, restart, fullscreen, wrong/correct tests: OK')
    browser.close()
server.shutdown()
