"""Responsive detail-card smoke test; check approved layout at iPad mini CSS size."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright, expect
import threading, functools, os

root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/#film/16150'

def assert_tablet(page):
    poster=page.locator('.detail-poster').bounding_box()
    info=page.locator('.detail-info').bounding_box()
    actions=page.locator('.personal-actions').bounding_box()
    status=page.locator('#my-status').bounding_box()
    rating=page.locator('#rating-summary').bounding_box()
    sources=page.locator('.status-wrap').bounding_box()
    trailer=page.locator('.trailer-row').bounding_box()
    assert all([poster,info,actions,status,rating,sources,trailer])
    assert poster['width']>=170 and abs(poster['height']/poster['width']-1.5)<.05
    assert abs(poster['y']-info['y'])<3 and info['x']>=poster['x']+poster['width']
    assert actions['y']>=max(poster['y']+poster['height'],info['y']+info['height'])-1
    assert abs(actions['x']-poster['x'])<3 and abs(actions['width']-sources['width'])<3
    assert abs(status['height']-rating['height'])<2 and abs(status['width']-rating['width'])<2
    assert abs(status['y']-rating['y'])<2 and rating['x']>status['x']
    assert abs(trailer['x']-sources['x'])<2 and abs(trailer['width']-sources['width'])<2
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    hero=page.locator('.detail-hero').bounding_box()
    page.locator('#rating-summary').click()
    expect(page.locator('.rating-picker')).to_be_visible()
    assert page.locator('.detail-poster').bounding_box()==poster
    assert page.locator('.detail-hero').bounding_box()==hero
    page.locator('#rating-summary').click()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':744,'height':1133})
    page.goto(url,wait_until='domcontentloaded')
    expect(page.locator('.detail-poster')).to_be_visible()
    for w in [600,744,820,1023]:
        page.set_viewport_size({'width':w,'height':1133})
        assert_tablet(page)
    for w in [320,390,1440,3840]:
        page.set_viewport_size({'width':w,'height':900})
        expect(page.locator('.detail-poster')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.locator('.detail-info').evaluate("(e)=>getComputedStyle(e).display")=='contents'
    tablet=browser.new_context(viewport={'width':1133,'height':744},has_touch=True).new_page()
    tablet.goto(url,wait_until='domcontentloaded')
    expect(tablet.locator('.detail-poster')).to_be_visible()
    assert_tablet(tablet)
    browser.close()
    print('Tablet layout, phone/desktop breakpoints and non-stretching rating picker passed')
