"""Exercise the isolated network lesson player after npm run build."""
import functools, http.server, os, threading
from playwright.sync_api import sync_playwright, expect

class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix("/python"))
    def log_message(self, *_): pass

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory="dist"))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = os.getenv("BASE_URL", f"http://127.0.0.1:{server.server_port}/python/")
errors = []

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME", "/usr/bin/chromium"), args=["--disable-gpu"])
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)

    def visit(lesson, width=1280, theme=None):
        page.set_viewport_size({"width": width, "height": 900})
        page.goto(base + "#/lesson/" + lesson)
        expect(page.get_by_role("heading", name="Что сегодня изучаем")).to_be_visible(timeout=12000)
        expect(page.locator(".network-demo")).to_be_visible(timeout=12000)
        if theme:
            page.evaluate("theme => { document.documentElement.classList.remove('dark','light'); document.documentElement.classList.add(theme); }", theme)

    visit("n6-1")
    demo = page.locator(".network-demo")
    expect(demo.get_by_text("TCP: три сообщения до начала разговора")).to_be_visible()
    expect(demo.locator(".net-timeline li")).to_have_count(5)
    expect(demo.locator(".net-node")).to_have_count(2)
    expect(demo.locator(".net-data-grid")).to_contain_text("CLOSED")
    demo.get_by_role("button", name="Следующий шаг").click()
    expect(demo.locator(".net-step")).to_contain_text("SYN")
    expect(demo.locator(".net-direction")).to_contain_text("Клиент")
    demo.get_by_label("Скорость воспроизведения").select_option("2")
    demo.get_by_role("button", name="Запустить").click()
    expect(demo.locator(".net-edge-active")).to_have_css("animation-play-state", "running")
    page.wait_for_timeout(350)
    demo.get_by_role("button", name="Пауза").click()
    expect(demo.locator(".net-stage-header")).to_contain_text("Пауза")
    expect(demo.locator(".net-edge-active")).to_have_css("animation-play-state", "paused")
    demo.get_by_role("button", name="Продолжить").click()
    demo.get_by_role("button", name="Сначала").click()
    expect(demo.locator(".net-stage-header")).to_contain_text("Шаг 1 из 5")
    demo.locator(".net-param-grid select").nth(1).select_option("loss")
    demo.locator(".net-timeline summary").click()
    expect(demo.locator(".net-timeline li")).to_have_count(7)
    expect(demo.locator(".net-timeline")).to_contain_text("Повторяем SYN")
    # Invalid answer -> progressively visible hints -> answer explanation.
    challenge = demo.locator(".net-challenge")
    challenge.locator(".net-choice").nth(0).click()
    challenge.get_by_role("button", name="Проверить ответ").click()
    expect(challenge).to_contain_text("Пока не получилось")
    for _ in range(3): challenge.get_by_role("button", name="Подсказка").click()
    expect(challenge.locator("ol li")).to_have_count(3)
    challenge.get_by_role("button", name="Разобрать ответ").click()
    expect(challenge).to_contain_text("ACK 71")

    visit("n7-1", width=390, theme="light")
    demo = page.locator(".network-demo")
    demo.locator(".net-param-grid select").nth(1).select_option("missing")
    demo.locator(".net-timeline summary").click()
    demo.locator(".net-timeline li").nth(3).locator("button").click()
    expect(demo.locator(".net-data-grid")).to_contain_text("NXDOMAIN")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2")

    visit("n7-0", width=820, theme="dark")
    demo = page.locator(".network-demo")
    demo.locator(".net-param-grid select").nth(0).select_option("full")
    demo.locator(".net-timeline summary").click()
    expect(demo.locator(".net-timeline")).to_contain_text("Свободного адреса нет")

    visit("n5-2", width=320)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2")
    page.goto(base + "#/netref")
    expect(page.locator(".net-catalog")).to_be_visible(timeout=12000)
    page.locator(".net-catalog").locator("summary").click()
    expect(page.locator(".net-catalog")).to_contain_text("TCP")
    page.locator(".net-catalog").locator("input").fill("TLS")
    expect(page.locator('.net-catalog a[href="#/lesson/n8-0"]')).to_be_visible()
    expect(page.locator('.net-catalog a[href="#/lesson/n8-0"]')).to_contain_text("TLS: проверяем собеседника")

    assert not errors, errors[:10]
    print("Interactive TCP/DNS/DHCP/NAT experiments, hints, step controls, filters and mobile view passed.")
    browser.close()
server.shutdown()
