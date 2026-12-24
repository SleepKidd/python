"""Client integration against a mocked Auth/PostgREST service, not a live RLS test.
Build with VITE_SUPABASE_URL=https://accounts-test.invalid into dist-auth-test.
"""
import functools, http.server, json, os, threading
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory='dist-auth-test'))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/#/account'
rows = {}
users = {}
errors = []

def mock(route):
    request = route.request
    parsed = urlparse(request.url)
    headers = {'access-control-allow-origin': '*', 'content-type': 'application/json'}
    def reply(data, status=200): route.fulfill(status=status, headers=headers, body=json.dumps(data))
    if request.method == 'OPTIONS':
        headers.update({'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS'})
        return reply({})
    body = request.post_data_json if request.post_data else {}
    if parsed.path.endswith('/signup') or parsed.path.endswith('/token'):
        email = body['email']
        if email not in users:
            if not parsed.path.endswith('/signup'): return reply({'msg': 'Invalid login credentials'}, 400)
            users[email] = {'id': f'00000000-0000-4000-8000-{len(users)+1:012}', 'email': email, 'user_metadata': body.get('data', {}), 'aud': 'authenticated', 'role': 'authenticated'}
        user = users[email]
        return reply({'access_token': 'test-' + user['id'], 'refresh_token': 'refresh-' + user['id'], 'expires_in': 3600, 'token_type': 'bearer', 'user': user})
    if parsed.path.endswith('/logout'): return reply({})
    auth = request.headers.get('authorization', '').removeprefix('Bearer test-')
    if parsed.path.endswith('/user'):
        return reply(next(user for user in users.values() if user['id'] == auth))
    if parsed.path.endswith('/user_progress'):
        query = parse_qs(parsed.query)
        uid = query.get('user_id', ['eq.' + body.get('user_id', '')])[0].removeprefix('eq.')
        if uid != auth: return reply({'message': 'denied'}, 403)
        if request.method == 'GET': return reply([rows[uid]] if uid in rows else [])
        if request.method == 'POST':
            if uid in rows: return reply({'code': '23505', 'message': 'duplicate'}, 409)
            rows[uid] = body
        if request.method == 'PATCH':
            expected = int(query['revision'][0].removeprefix('eq.'))
            if uid not in rows or rows[uid]['revision'] != expected: return reply([])
            rows[uid] = {**rows[uid], **body}
        value = {'revision': rows[uid]['revision']}
        return reply(value if 'vnd.pgrst.object' in request.headers.get('accept', '') else [value])
    raise AssertionError(request.url)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'))
    def context():
        ctx = browser.new_context()
        ctx.route('https://accounts-test.invalid/**', mock)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        return ctx, page
    def signin(page, name, register=False):
        page.goto(base)
        if register: page.get_by_role('button', name='Создать аккаунт', exact=True).click()
        page.get_by_label('Имя пользователя', exact=True).fill(name)
        page.get_by_label('Пароль', exact=True).fill('test-password-12345')
        if register: page.get_by_label('Повтори пароль', exact=True).fill('test-password-12345')
        page.get_by_role('button', name='Зарегистрироваться' if register else 'Войти', exact=True).click()
        expect(page.get_by_text('Прогресс синхронизирован', exact=True).last).to_be_visible(timeout=15000)
    ctx1, p1 = context()
    ctx1.add_init_script("if(!localStorage.getItem('kontur-v1')) localStorage.setItem('kontur-v1', JSON.stringify({version:2,theme:'light',stars:{'a0-0':true}}));")
    signin(p1, 'Student_1', True)
    expect(p1.locator('html')).to_have_class('dark')
    p1.on('dialog', lambda d: d.accept())
    p1.get_by_role('button', name='Перенести гостевой прогресс', exact=True).click()
    expect(p1.get_by_text('Прогресс синхронизирован', exact=True).last).to_be_visible(timeout=15000)
    expect(p1.locator('html')).to_have_class('light')
    assert rows[next(iter(rows))]['data']['stars']['a0-0'] is True
    ctx2, p2 = context()
    signin(p2, 'student_1')
    expect(p2.locator('html')).to_have_class('light')
    # A stale second device must not silently overwrite a newer revision.
    p1.get_by_title('Сменить тему').click()
    expect(p1.get_by_text('Прогресс синхронизирован', exact=True).last).to_be_visible(timeout=15000)
    p2.get_by_title('Сменить тему').click()
    expect(p2.get_by_text('Найдены разные версии прогресса', exact=True).last).to_be_visible(timeout=15000)
    p1.get_by_role('button', name='Выйти', exact=True).click()
    expect(p1.get_by_role('heading', name='Вход в Контур')).to_be_visible()
    expect(p1.locator('html')).to_have_class('light')
    signin(p1, 'student_2', True)
    expect(p1.locator('html')).to_have_class('dark')
    assert p1.evaluate("JSON.parse(localStorage.getItem('kontur-v1')).stars['a0-0']") is True
    assert not errors, errors
    browser.close()
print('Client auth, guest migration, two-device sync, revision conflict and account isolation passed. Live RLS still requires a real Supabase project.')
