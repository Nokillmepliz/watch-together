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
        expect(page.locator('#grid .card-title').first).to_have_text('С девяти до шести')
        expect(page.locator('#grid .card-title').first).to_have_attribute('data-film','91455')
        for query in ['С девяти до шести','Nine to Six','9 to 6','나인 투 식스','Nain tu sikseu']:
            page.locator('#search').fill(query)
            expect(page.locator('#grid .card-title[data-film="91455"]')).to_have_count(1)
        page.locator('#grid .card-title[data-film="91455"]').click()
        expect(page).to_have_url(url+'#film/91455')
        expect(page.locator('.detail-info h1')).to_have_text('С девяти до шести')
        expect(page.locator('.fact-row')).to_contain_text('12 серий')
        expect(page.locator('.fact-row')).to_contain_text('61 мин')
        expect(page.locator('.detail-poster')).to_have_attribute('src','https://img.sbs.co.kr/newsnet/etv/upload/2026/11/03/30001097316.jpg')
        expect(page.locator('.shot')).to_have_count(5)
        expect(page.locator('a[href="https://www.youtube.com/watch?v=659jQXJUZnc"]')).to_have_count(1)
        expect(page.locator('.watch-options a[href="https://www.primevideo.com/detail/0JRZLO4QTYXGBBQWGCQ0LF4W5H"]')).to_have_count(1)
        expect(page.locator('.watch-options a[href="https://www.netflix.com/kr/title/83373836"]')).to_have_count(0)
        page.locator('.shot').first.click()
        expect(page.locator('#lightbox')).to_be_visible()
        assert 'pvPdLZ9l3jxoXErmlPPIZzo3qtE' in (page.locator('#large-image').get_attribute('src') or '')
        page.locator('[data-close-image]').click()
        assert page.locator('body').evaluate('el=>el.scrollWidth<=innerWidth+2')
        context.close()
    browser.close()
    print('Nine to Six: newest, aliases, metadata, 5 still URLs, trailer, legal pages, detail layout at 390/1440/2560: PASS')
server.shutdown()
