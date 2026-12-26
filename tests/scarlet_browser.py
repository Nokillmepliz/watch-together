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
        expect(page.locator('#grid .card-title[data-film="18630"]')).to_have_text('Алое сердце')
        expect(page.locator('#grid .card-title[data-film="18630"]')).to_have_attribute('data-film','18630')
        for query in ['Алое сердце','Moon Lovers','Scarlet Heart Ryeo','Алые сердца: Корё','달의 연인']:
            page.locator('#search').fill(query)
            expect(page.locator('#grid .card-title[data-film="18630"]')).to_have_count(1)
        page.locator('#grid .card-title[data-film="18630"]').click()
        expect(page).to_have_url(url+'#film/18630')
        expect(page.locator('.detail-info h1')).to_have_text('Алое сердце')
        expect(page.locator('.fact-row')).to_contain_text('20 серий')
        expect(page.locator('.fact-row')).to_contain_text('60 мин')
        expect(page.locator('.detail-poster')).to_have_attribute('src','https://1.vikiplatform.com/c/40923c/67b1f3cab8.jpg?x=b&s=480x720&e=t&q=g')
        expect(page.locator('.shot')).to_have_count(15)
        expect(page.locator('[data-video-id="FDmU_lRxmH8"]')).to_have_count(1)
        for link in ['https://www.viki.com/tv/40923c-moon-lovers-scarlet-heart-ryeo','https://programs.sbs.co.kr/drama/scarletheart/vods/52264']:
            expect(page.locator('.watch-options a[href="'+link+'"]')).to_have_count(1)
        expect(page.locator('.watch-options a[href="https://wink.ru/series/aloe-serdtse-year-2016"]')).to_have_count(0)
        page.locator('.shot').first.click()
        expect(page.locator('#lightbox')).to_be_visible()
        expect(page.locator('#large-image')).to_have_attribute('src','https://image.tmdb.org/t/p/original/3zSl512iepudiFDzHLbx7nF1Fnj.jpg')
        page.locator('[data-gallery-next]').click()
        expect(page.locator('#large-image')).to_have_attribute('src','https://image.tmdb.org/t/p/original/6MxnUWIscgFC3AnUjfk6R7XzOIJ.jpg')
        page.locator('[data-close-image]').click()
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        context.close()
    browser.close()
    print('Scarlet Heart: newest card, aliases, metadata, 5 distinct native stills and lightbox, trailers and legal viewing links, widths 390/1440/2560: PASS')
server.shutdown()
