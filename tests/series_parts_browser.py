from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import functools,os,threading
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in [390,1440,2560]:
        context=browser.new_context(viewport={'width':width,'height':900},service_workers='block')
        context.route('https://**',lambda route:route.abort())
        page=context.new_page();page.goto(url)
        for query in ['Слава 1','Слава 2','The Glory Part 2']:
            page.locator('#search').fill(query)
            expect(page.locator('.card')).to_have_count(1)
            expect(page.locator('.card .card-title')).to_have_text('Слава')
            expect(page.locator('.card .meta')).to_contain_text('2 части · 16 серий')
        page.locator('.card .card-title').click()
        expect(page).to_have_url(url+'#film/65502')
        expect(page.locator('.fact-row')).to_contain_text('2 части · 16 серий')
        expect(page.locator('.series-parts-list li')).to_have_count(2)
        expect(page.locator('.series-parts-list li').nth(0)).to_contain_text('Часть 1 — 8 серий (2022)')
        expect(page.locator('.series-parts-list li').nth(1)).to_contain_text('Часть 2 — 8 серий (2023)')
        expect(page.locator('.series-parts-list time').nth(0)).to_have_text('30.12.2022')
        expect(page.locator('.series-parts-list time').nth(1)).to_have_text('10.03.2023')
        expect(page.locator('.series-parts .source-links a')).to_have_count(2)
        page.locator('#my-status').select_option('watched')
        page.locator('#comment-text').fill('Локальный проверочный комментарий')
        page.locator('#comment-form button[type=submit]').click()
        expect(page.locator('#comments-list')).to_contain_text('Локальный проверочный комментарий')
        page.reload()
        expect(page.locator('#my-status')).to_have_value('watched')
        expect(page.locator('#comments-list')).to_contain_text('Локальный проверочный комментарий')
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        context.close()
    browser.close()
    print('The Glory: exact aliases, card and detail labels, release dates, sources, comments and status persisted, 390/1440/2560: PASS')
server.shutdown()
