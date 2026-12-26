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
        context.route('https://img.its-new.co.kr/movie/works/poster/20220503/1651569422563.92.jpg',lambda route:route.fulfill(status=200,content_type='image/png',body=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAABAAAAAYCAIAAAB8wupbAAAAHUlEQVR4nGOcOXMmAymAiSTVoxpGNYxqGNVAsgYArEIB+02WK+UAAAAASUVORK5CYII=')))
        page=context.new_page();page.goto(url)
        expect(page.locator('#grid .card-title[data-film="9615173"]')).to_have_text('Эксперимент «Ведьма»')
        page.locator('#search').fill('Ведьма')
        expect(page.locator('#grid .card-title[data-film="9615173"]')).to_have_count(1)
        expect(page.locator('#grid .card-title[data-film="9530254"]')).to_have_count(1)
        page.locator('#grid .card-title[data-film="9615173"]').click()
        expect(page).to_have_url(url+'#film/9615173')
        expect(page.locator('.detail-info h1')).to_have_text('Эксперимент «Ведьма»')
        expect(page.locator('.fact-row')).to_contain_text('137 мин')
        expect(page.locator('.detail-poster')).to_have_attribute('src','https://img.its-new.co.kr/movie/works/poster/20220503/1651569422563.92.jpg')
        expect(page.locator('.shot')).to_have_count(15)
        expect(page.locator('[data-video-id="0zjDQe4LnAA"]')).to_have_count(1)
        expect(page.get_by_role('link',name='Русский трейлер · Кинопоиск')).to_have_attribute('href','https://www.kinopoisk.ru/film/1278912/video/184469/')
        expect(page.locator('.watch-options a[href="https://wink.ru/movies/eksperiment-vedma-year-2022"]')).to_have_count(1)
        expect(page.locator('.watch-options a[href="https://kion.ru/film/eksperiment-vedma"]')).to_have_count(1)
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        context.close()
    browser.close()
    print('Witch 2: card, duplicate distinction, metadata, native image links, 15 stills, trailers and legal viewing links, widths 390/1440/2560: PASS')
server.shutdown()
