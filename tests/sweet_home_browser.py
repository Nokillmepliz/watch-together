from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import functools,os,threading,base64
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
        context.route('https://static.tvmaze.com/uploads/images/original_untouched/482/1205462.jpg',lambda route:route.fulfill(status=200,content_type='image/png',body=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAABAAAAAYCAIAAAB8wupbAAAAHUlEQVR4nGOcOXMmAymAiSTVoxpGNYxqGNVAsgYArEIB+02WK+UAAAAASUVORK5CYII=')))
        page=context.new_page();page.goto(url)
        expect(page.locator('#grid .card-title[data-film="46570"]')).to_have_text('Милый дом')
        expect(page.locator('#grid .card-title[data-film="46570"]')).to_have_attribute('data-film','46570')
        for query in ['Милый дом','Sweet Home','Seuwiteuhom','스위트홈']:
            page.locator('#search').fill(query)
            expect(page.locator('#grid .card-title[data-film="46570"]')).to_have_count(1)
        page.locator('#grid .card-title[data-film="46570"]').click()
        expect(page).to_have_url(url+'#film/46570')
        expect(page.locator('.detail-info h1')).to_have_text('Милый дом')
        expect(page.locator('.fact-row')).to_contain_text('26 серий')
        expect(page.locator('.fact-row')).to_contain_text('58 мин')
        expect(page.locator('.description')).to_contain_text('сезон 1 — 10 серий (2020), сезон 2 — 8 серий (2023), сезон 3 — 8 серий (2024). Всего 26 серий.')
        expect(page.locator('.detail-poster')).to_have_attribute('src','https://static.tvmaze.com/uploads/images/original_untouched/482/1205462.jpg')
        expect(page.locator('.shot')).to_have_count(15)
        expect(page.locator('[data-video-id="7rI56NmD33Y"]')).to_have_count(1)
        expect(page.get_by_role('link',name='Трейлер · сезон 1 · русские субтитры')).to_have_attribute('href','https://www.kinopoisk.ru/film/1331277/video/171144/')
        for link in ['https://www.netflix.com/title/81061734']:
            expect(page.locator('.watch-options a[href="'+link+'"]')).to_have_count(1)
        page.locator('.shot').first.click()
        expect(page.locator('#lightbox')).to_be_visible()
        expect(page.locator('#large-image')).to_have_attribute('src','https://static.tvmaze.com/uploads/images/original_untouched/289/723309.jpg')
        page.locator('[data-gallery-next]').click()
        expect(page.locator('#large-image')).to_have_attribute('src','https://static.tvmaze.com/uploads/images/original_untouched/289/723315.jpg')
        page.locator('[data-close-image]').click()
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        context.close()
    browser.close()
    print('Sweet Home: complete three seasons, aliases, metadata, 5 distinct native stills and lightbox, trailers and legal viewing links, widths 390/1440/2560: PASS')
server.shutdown()
