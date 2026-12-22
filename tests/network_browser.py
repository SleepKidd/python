"""Exercise the isolated network UI; run after npm run build.
CHROME=/path/to/chromium python tests/network_browser.py
Optionally use BASE_URL=http://localhost:5173/python/ to exercise a running Vite server.
"""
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


server = None
base = os.getenv('BASE_URL')
if not base:
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=os.getenv('DIST_DIR', 'dist')))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}/python/'

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'), args=['--disable-gpu'])
    p = browser.new_page(viewport={'width': 1360, 'height': 850}, reduced_motion='reduce')
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(base + '#/network')
    p.get_by_role('heading', name='Симулятор сети').wait_for()
    log = p.get_by_role('log')
    button = lambda name: p.get_by_role('button', name=name, exact=True).first
    select_from = lambda value: p.get_by_label('Источник', exact=True).select_option(str(value))
    select_to = lambda value: p.get_by_label('Цель', exact=True).select_option(str(value))
    next_packet = lambda: button('Следующий пакет').click()

    button('Проверить связь').click()
    expect(log).to_contain_text('1 / 6')
    expect(log).to_contain_text('Путь: 1 → 2 → 3')
    for _ in range(5):
        next_packet()
    expect(log).to_contain_text('Echo Reply')
    expect(log).to_contain_text('Путь: 4 → 3 → 2 → 1')

    select_from(1); select_to(2)
    button('Разъединить').click()
    p.get_by_label('Интерфейс цели', exact=True).select_option('1')
    button('Соединить').click()
    expect(log).to_contain_text('занят')
    select_from(0); select_to(3)
    button('Проверить связь').click()
    expect(log).to_contain_text('Нет маршрута')
    button('Сначала').click()

    select_from(2); select_to(3)
    p.get_by_label('Интерфейс источника', exact=True).select_option('1')
    button('Разъединить').click()
    select_from(0); select_to(3)
    button('Проверить связь').click(); expect(log).to_contain_text('Нет маршрута')
    button('ARP').click(); expect(log).to_contain_text('192.168.1.1')
    next_packet(); expect(log).to_contain_text('Получен адрес')
    button('Сначала').click()

    select_from(3)
    p.get_by_label('Шлюз', exact=True).fill('10.0.0.77')
    select_from(0); select_to(3)
    button('Проверить связь').click()
    expect(log).to_contain_text('нет обратного маршрута')
    button('UDP').click()
    for _ in range(4):
        next_packet()
    expect(log).to_contain_text('Датаграмма')
    button('Сначала').click()

    button('+ ПК').click()
    select_to(1); button('Соединить').click()
    ip = p.get_by_label('IPv4', exact=True)
    expect(ip).to_have_value('')
    button('Получить IP').click()
    expect(log).to_contain_text('192.168.1.4')
    expect(ip).to_have_value('')
    next_packet(); expect(log).to_contain_text('Offer'); expect(ip).to_have_value('')
    next_packet(); expect(log).to_contain_text('Request'); expect(ip).to_have_value('')
    next_packet(); expect(log).to_contain_text('ACK'); expect(ip).to_have_value('192.168.1.4')
    expect(p.get_by_label('Шлюз', exact=True)).to_have_value('192.168.1.1')
    select_to(3); button('Открыть сайт').click()
    for _ in range(20):
        next_packet_btn = button('Следующий пакет')
        if not next_packet_btn.is_enabled():
            break
        next_packet_btn.click()
    expect(log).to_contain_text('HTTP 200')
    expect(log).to_contain_text('Путь: 4 → 3 → 2 → 6')

    p.set_viewport_size({'width': 390, 'height': 844})
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'Mobile layout overflows'
    assert not errors, errors
    print('Network UI: physical ports, reverse path, UDP, ARP, DHCP only on ACK, HTTPS trace and mobile layout passed.')
    browser.close()
if server:
    server.shutdown()
