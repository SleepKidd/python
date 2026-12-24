"""Opt-in live Supabase check. Creates named disposable users; prints only cleanup IDs.
Run only against the designated Kontur project. No privileged key is used.
"""
import copy, functools, http.server, json, os, secrets, threading
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from playwright.sync_api import sync_playwright, expect

URL = 'https://bsdxmfhdhgblrmjaljmf.supabase.co'
KEY = 'sb_publishable_9RYpR73gMw6jC6ANjkV8gA_l8wjPGZP'
def api(path, method='GET', body=None, token=None):
    headers = {'apikey': KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation'}
    if token: headers['Authorization'] = 'Bearer ' + token
    request = Request(URL + path, data=json.dumps(body).encode() if body is not None else None, headers=headers, method=method)
    try:
        with urlopen(request, timeout=30) as response:
            data = response.read()
            return response.status, json.loads(data) if data else None
    except HTTPError as e:
        return e.code, json.loads(e.read())

suffix = secrets.token_hex(4)
users = []
for index in range(2):
    username = f'kontur_check_{suffix}_{index}'
    password = secrets.token_urlsafe(24)
    credentials = {'email': username + '@accounts.milos-roze.online', 'password': password, 'data': {'username': username}}
    status, session = api('/auth/v1/signup', 'POST', credentials)
    assert status == 200 and session.get('access_token'), f'Registration failed: {status}, {session.get("code")}'
    users.append({'username': username, 'password': password, 'id': session['user']['id'], 'token': session['access_token']})
    print('Disposable test user:', session['user']['id'], username, flush=True)

a, b = users
data = {'version': 2, 'theme': 'dark', 'font': 16, 'motion': True,
        **{k: {} for k in ['done','solved','stars','code','stdin','errors','exams','checks','spots','quiz']},
        'history': [], 'last': '', 'review': []}
data['solved']['a0-0_0'] = True
data['stars']['a0-0'] = True
status, _ = api('/rest/v1/user_progress?select=user_id')
assert status in [401, 403], 'Anonymous read was not denied'
status, row = api('/rest/v1/user_progress', 'POST', {'user_id': a['id'], 'data': data, 'revision': 1}, a['token'])
assert status == 201 and row[0]['revision'] == 1, (status, row)
target = '/rest/v1/user_progress?user_id=eq.' + a['id']
status, rows = api(target + '&select=data,revision', token=b['token'])
assert status == 200 and rows == [], 'Other user can read progress'
status, rows = api(target + '&revision=eq.1', 'PATCH', {'data': data, 'revision': 2}, b['token'])
assert status == 200 and rows == [], 'Other user can update progress'
status, _ = api('/rest/v1/user_progress', 'POST', {'user_id': a['id'], 'data': data, 'revision': 1}, b['token'])
assert status == 403, 'Other user can insert progress under another identity'
status, _ = api(target, 'PATCH', {'user_id': b['id'], 'revision': 2}, a['token'])
assert status >= 400, 'Ownership reassignment was allowed'
status, rows = api(target + '&revision=eq.0', 'PATCH', {'revision': 2}, a['token'])
assert status == 200 and rows == [], 'Revision compare-and-set failed'
status, rows = api(target + '&revision=eq.1', 'PATCH', {'data': data, 'revision': 2}, a['token'])
assert status == 200 and rows[0]['revision'] == 2, (status, rows)
status, _ = api('/auth/v1/token?grant_type=password', 'POST', {'email': a['username'] + '@accounts.milos-roze.online', 'password': 'wrong-password-123'})
assert status == 400, 'Wrong password accepted'
status, _ = api('/auth/v1/signup', 'POST', {'email': 'weak_' + suffix + '@accounts.milos-roze.online', 'password': 'weak12'})
assert status == 422, 'Server did not enforce password policy'
print('Live Auth and RLS: anonymous/foreign reads, writes, ownership and revision protection passed.', flush=True)

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory='dist'))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = os.getenv('ACCOUNT_BASE_URL', f'http://127.0.0.1:{server.server_port}/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'))
    def login(ctx, user):
        page = ctx.new_page()
        page.goto(base + '#/account')
        page.get_by_label('Имя пользователя', exact=True).fill(user['username'])
        page.get_by_label('Пароль', exact=True).fill(user['password'])
        page.get_by_role('button', name='Войти', exact=True).click()
        expect(page.get_by_text('Прогресс синхронизирован', exact=True).last).to_be_visible(timeout=30000)
        return page
    ctx1, ctx2 = browser.new_context(), browser.new_context()
    p1, p2 = login(ctx1, a), login(ctx2, a)
    expect(p1.get_by_text('Решено задач: 1. Закладок: 1.', exact=True)).to_be_visible()
    expect(p2.get_by_text('Решено задач: 1. Закладок: 1.', exact=True)).to_be_visible()
    p1.get_by_title('Сменить тему').click()
    expect(p1.locator('html')).to_have_class('light')
    expect(p1.get_by_text('Прогресс синхронизирован', exact=True).last).to_be_visible(timeout=30000)
    p2.reload()
    expect(p2.get_by_text('Прогресс синхронизирован', exact=True).last).to_be_visible(timeout=30000)
    expect(p2.locator('html')).to_have_class('light')
    p2.get_by_role('button', name='Выйти', exact=True).click()
    expect(p2.get_by_role('heading', name='Вход в Контур')).to_be_visible(timeout=15000)
    p2 = login(ctx2, b)
    expect(p2.get_by_text('Решено задач: 0. Закладок: 0.', exact=True)).to_be_visible()
    expect(p2.locator('html')).to_have_class('dark')
    browser.close()
for user in users:
    api('/auth/v1/logout?scope=global', 'POST', token=user['token'])
print('Live browser login, saved tasks/bookmarks, cross-device reload and account isolation passed.', flush=True)
