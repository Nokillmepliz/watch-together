"""Mobile header smoke test with synthetic Google session, no real account or writes."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import functools, threading, os, re, time, json

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(SimpleHTTPRequestHandler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'
client_id = re.search(r'const drive=new DriveSyncClient\(\{clientId:"([^"]+)"', (root/'app.js').read_text()).group(1)
session = {'clientId': client_id, 'token': 'synthetic-test-token', 'expiresAt': int(time.time()*1000)+1800000,
           'actor': 'g_101', 'fileId': 'test-sheet'}
rows = [['watch-together-v1','actor','time','event'],
        ['j1','g_101','2026-12-22T12:00:00Z',json.dumps({'type':'join','name':'Саня'})]]
def check_layout(page):
    boxes = [page.locator(s).bounding_box() for s in ('.brand','#mobile-profile-toggle','nav')]
    assert all(boxes), boxes
    brand, toggle, nav = boxes
    assert abs((brand['y']+brand['height']/2)-(toggle['y']+toggle['height']/2)) < 3, boxes
    assert nav['y'] >= max(brand['y']+brand['height'],toggle['y']+toggle['height']), boxes
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.locator('.topbar').evaluate("e => getComputedStyle(e).backgroundColor") == 'rgb(23, 25, 32)'
    assert page.locator('.topbar').evaluate("e => getComputedStyle(e).borderBottomWidth") == '1px'
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'), args=['--no-sandbox'])
    guest = browser.new_page(viewport={'width':360,'height':800})
    guest.goto(url,wait_until='domcontentloaded')
    expect(guest.locator('.card').first).to_be_visible()
    check_layout(guest)
    expect(guest.locator('#mobile-profile-popup')).to_be_hidden()
    guest.locator('#mobile-profile-toggle').click()
    expect(guest.locator('#mobile-menu-name')).to_have_text('Гость')
    expect(guest.locator('#mobile-drive-button')).to_be_visible()
    expect(guest.locator('#mobile-logout')).to_be_hidden()
    guest.locator('#mobile-drive-button').click()
    expect(guest.locator('#modal')).to_be_visible()
    expect(guest.locator('#mobile-profile-popup')).to_be_hidden()
    guest.locator('#modal [data-close]').first.click()
    guest.goto(url+'#film/62357')
    expect(guest.locator('.detail-summary .description')).to_have_css('font-size','16px')
    poster=guest.locator('.detail-poster').bounding_box()
    assert poster['width']>94 and abs(poster['height']/poster['width']-1.5)<.05
    guest.locator('#mobile-profile-toggle').click()
    for size in [14,18,16,18]:
        guest.locator(f'[data-description-size="{size}"]').click()
        expect(guest.locator('.detail-summary .description')).to_have_css('font-size',f'{size}px')
        expect(guest.locator(f'[data-description-size="{size}"]')).to_have_attribute('aria-pressed','true')
    guest.reload()
    expect(guest.locator('.detail-summary .description')).to_have_css('font-size','18px')
    guest.set_viewport_size({'width':1440,'height':900})
    expect(guest.locator('#mobile-profile-toggle')).to_be_visible()
    guest.locator('#mobile-profile-toggle').click()
    expect(guest.locator('#mobile-profile-popup')).to_be_visible()
    guest.locator('[data-description-size="14"]').click()
    expect(guest.locator('.detail-summary .description')).to_have_css('font-size','14px')
    guest.close()
    page = browser.new_page(viewport={'width':360,'height':800})
    page.add_init_script("sessionStorage.setItem('watch-together-google-tab-v1',"+json.dumps(json.dumps(session))+");")
    def fake_google(route):
        req=route.request
        headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type'}
        if req.method=='OPTIONS':
            return route.fulfill(status=204,headers=headers)
        assert req.method=='GET',req.url
        data = {'sub':'101'} if 'userinfo' in req.url else {'values': [] if 'PrivateLinks' in req.url else rows}
        route.fulfill(status=200,headers=headers,json=data)
    page.route('https://openidconnect.googleapis.com/**',fake_google)
    page.route('https://sheets.googleapis.com/**',fake_google)
    page.goto(url,wait_until='domcontentloaded')
    expect(page.locator('#mobile-drive-dot')).to_be_visible()
    for width in [320,360,390,760]:
        page.set_viewport_size({'width':width,'height':800})
        check_layout(page)
        expect(page.locator('#desktop-profile-name')).to_be_hidden()
        page.locator('#mobile-profile-toggle').click()
        expect(page.locator('#mobile-menu-name')).to_have_text('Саня')
        expect(page.locator('#mobile-drive-label')).to_have_text('Подключён')
        expect(page.locator('#mobile-edit-profile')).to_be_visible()
        expect(page.locator('#mobile-logout')).to_be_visible()
        page.locator('#notification-bell').click()
        expect(page.locator('#mobile-profile-popup')).to_be_hidden()
        expect(page.locator('#notification-popup')).to_be_visible()
        page.locator('#mobile-profile-toggle').click()
        expect(page.locator('#notification-popup')).to_be_hidden()
        page.keyboard.press('Escape')
        expect(page.locator('#mobile-profile-popup')).to_be_hidden()
    page.locator('#mobile-profile-toggle').click()
    page.locator('#mobile-edit-profile').click()
    expect(page.locator('#profile-name')).to_have_value('Саня')
    page.locator('#modal [data-close]').first.click()
    page.locator('#mobile-profile-toggle').click()
    page.set_viewport_size({'width':1440,'height':900})
    expect(page.locator('#mobile-profile-toggle')).to_be_visible()
    expect(page.locator('#desktop-profile-name')).to_be_visible()
    expect(page.locator('#desktop-profile-name')).to_have_text('Саня')
    expect(page.locator('#mobile-drive-dot')).to_be_visible()
    expect(page.locator('#mobile-drive-button')).to_be_hidden()
    expect(page.locator('#mobile-logout')).to_be_hidden()
    page.locator('#desktop-profile-name').click()
    expect(page.locator('#mobile-drive-button')).to_be_visible()
    expect(page.locator('#mobile-logout')).to_be_visible()
    page.keyboard.press('Escape')
    page.set_viewport_size({'width':360,'height':800})
    expect(page.locator('#mobile-profile-popup')).to_be_hidden()
    page.locator('#mobile-profile-toggle').click()
    page.locator('#mobile-logout').click()
    expect(page.locator('#mobile-drive-dot')).to_be_hidden()
    page.locator('#mobile-profile-toggle').click()
    expect(page.locator('#mobile-menu-name')).to_have_text('Гость')
    browser.close()
    print('Mobile header layout, menu, guest login, connected status, notification, profile, logout and desktop smoke checks passed.')
