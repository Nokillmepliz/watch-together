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
        expect(page.locator('#grid .card-title').nth(1)).to_have_text('История розы')
        expect(page.locator('#grid .card-title').nth(1)).to_have_attribute('data-film','71197')
        for query in ['История розы','The Tale of Rose','Full Bloom','玫瑰的故事','Mei Gui Gu Shi']:
            page.locator('#search').fill(query)
            expect(page.locator('#grid .card-title[data-film="71197"]')).to_have_count(1)
        page.locator('#grid .card-title[data-film="71197"]').click()
        expect(page).to_have_url(url+'#film/71197')
        expect(page.locator('.detail-info h1')).to_have_text('История розы')
        expect(page.locator('.fact-row')).to_contain_text('38 серий')
        expect(page.locator('.fact-row')).to_contain_text('45 мин')
        expect(page.locator('.detail-poster')).to_have_attribute('src','https://1.vikiplatform.com/c/40351c/23e5695a6b.jpg?x=b&s=480x720&e=t&q=g')
        expect(page.locator('.shot')).to_have_count(15)
        expect(page.locator('[data-video-id="-K1_LdBISgE"]')).to_have_count(1)
        expect(page.get_by_role('link',name='Русский трейлер · Кинопоиск')).to_have_attribute('href','https://www.kinopoisk.ru/film/5699552/video/198332/')
        for link in ['https://okko.tv/serial/mei-gui-gu-shi','https://wetv.vip/en/play/6e50vxglt6hfegq','https://www.viki.com/tv/40351c-the-tale-of-rose']:
            expect(page.locator('.watch-options a[href="'+link+'"]')).to_have_count(1)
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        context.close()
    browser.close()
    print('Rose: newest cohort, original/alternative titles, metadata, native image links, 15 stills, trailers and legal viewing links, widths 390/1440/2560: PASS')
server.shutdown()
