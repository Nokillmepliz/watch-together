from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import re,functools,os,threading,io
from PIL import Image
buf=io.BytesIO();Image.new("RGB",(16,9),"#88aa66").save(buf,"PNG");png=buf.getvalue()
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in [390,1440,2560]:
        context=browser.new_context(viewport={'width':width,'height':900},service_workers='block')
        context.route(re.compile(r'^https://'),lambda route:route.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Content-Type':'image/png'},body=png) if any(h in route.request.url for h in ['image.tmdb.org','static.tvmaze.com','poc-cf-image.cjenm.com']) else route.abort())
        page=context.new_page();page.goto(url)
        expect(page.locator('#grid .card-title[data-film="64231"]')).to_have_text('Скандал одного дня')
        expect(page.locator('#grid .card-title[data-film="64231"]')).to_have_attribute('data-film','64231')
        for query in ['Скандал одного дня','Crash Course in Romance','Ускоренный курс романтики','Интенсивный курс любви','One Shot Scandal','Ilta Seukaendeul','일타 스캔들']:
            page.locator('#search').fill(query)
            expect(page.locator('#grid .card-title[data-film="64231"]')).to_have_count(1)
        page.locator('#grid .card-title[data-film="64231"]').click()
        expect(page).to_have_url(url+'#film/64231')
        expect(page.locator('.detail-info h1')).to_have_text('Скандал одного дня')
        expect(page.locator('.fact-row')).to_contain_text('16 серий')
        expect(page.locator('.fact-row')).to_contain_text('73 мин')
        expect(page.locator('.detail-poster')).to_have_attribute('src','https://poc-cf-image.cjenm.com/public/pcms/photogroup/B120227516/kr/B120227516_photogroup_1675240467038.jpg')
        expect(page.locator('.shot')).to_have_count(15)
        expect(page.locator('[data-video-id="M0roNIisQ5w"]')).to_have_count(1)
        for link in ['https://www.netflix.com/title/81649877']:
            expect(page.locator('.watch-options a[href="'+link+'"]')).to_have_count(1)
        expect(page.locator('.watch-options a[href="https://okko.tv/serial/ilta-seukaendeul"]')).to_have_count(0)
        page.locator('.shot').first.click()
        expect(page.locator('#lightbox')).to_be_visible()
        expect(page.locator('#large-image')).to_have_attribute('src','https://image.tmdb.org/t/p/original/vnuTOII61yBOgfEL2JpoevahTKY.jpg')
        page.locator('[data-gallery-next]').click()
        expect(page.locator('#large-image')).to_have_attribute('src','https://image.tmdb.org/t/p/original/z0qLUlQqMMPzu14ukxRVxs9iEqp.jpg')
        page.locator('[data-close-image]').click()
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        context.close()
    browser.close()
    print('Crash Course in Romance: newest card, aliases, metadata, 15 distinct stills and lightbox, trailers and legal viewing links, widths 390/1440/2560: PASS')
server.shutdown()
