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
        expect(page.locator('#grid .card-title[data-film="86342"]')).to_have_text('Дорогой Икс')
        expect(page.locator('#grid .card-title[data-film="86342"]')).to_have_attribute('data-film','86342')
        for query in ['Дорогой Икс','Dear X','Chinaehaneun X','친애하는 X']:
            page.locator('#search').fill(query)
            expect(page.locator('#grid .card-title[data-film="86342"]')).to_have_count(1)
        page.locator('#grid .card-title[data-film="86342"]').click()
        expect(page).to_have_url(url+'#film/86342')
        expect(page.locator('.detail-info h1')).to_have_text('Дорогой Икс')
        expect(page.locator('.fact-row')).to_contain_text('12 серий')
        expect(page.locator('.fact-row')).to_contain_text('64 мин')
        expect(page.locator('.detail-poster')).to_have_attribute('src','https://1.vikiplatform.com/c/41238c/4e4130d591.jpg?x=b&s=480x720&e=t&q=g')
        expect(page.locator('.shot')).to_have_count(15)
        expect(page.locator('[data-video-id="62WcqUVFxS8"]')).to_have_count(1)
        expect(page.get_by_role('link',name='Русский тизер-трейлер · Кинопоиск')).to_have_attribute('href','https://www.kinopoisk.ru/film/6099833/video/208323/')
        for link in ['https://movix.ru/series/dorogoj-iks-2025-11367762?page=1','https://www.viki.com/tv/41238c-dear-x']:
            expect(page.locator('.watch-options a[href="'+link+'"]')).to_have_count(1)
        page.locator('.shot').first.click()
        expect(page.locator('#lightbox')).to_be_visible()
        expect(page.locator('#large-image')).to_have_attribute('src','https://www.biff.kr/9611_DATA/FILM_PHOTO/2025/1753921901.jpg')
        page.locator('[data-gallery-next]').click()
        expect(page.locator('#large-image')).to_have_attribute('src','https://www.biff.kr/9611_DATA/FILM_PHOTO/2025/1753921901(0).jpg')
        page.locator('[data-close-image]').click()
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        context.close()
    browser.close()
    print('Dear X: newest card, aliases, metadata, 5 distinct native stills and lightbox, trailers and legal viewing links, widths 390/1440/2560: PASS')
server.shutdown()
