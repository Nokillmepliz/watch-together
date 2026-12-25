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
    for width in [390,1440]:
        context=browser.new_context(viewport={'width':width,'height':800},service_workers='block')
        context.route('https://**',lambda route:route.abort())
        page=context.new_page();page.goto(url)
        expect(page.locator('[data-filter=watched]')).to_have_text('Просмотрено')
        expect(page.locator('[data-filter=unwatched]')).to_have_text('Не просмотрено')
        page.goto(url+'#film/206764')
        expect(page.locator('#my-status option[value=watched]')).to_have_text('Просмотрено')
        page.locator('#my-status').select_option('watched')
        expect(page.locator('#watch-list')).to_contain_text('Просмотрено')
        page.goto(url+'#catalog')
        page.locator('[data-filter=watched]').click()
        expect(page.locator('.card').filter(has=page.locator('[data-film="206764"]')).locator('.badge')).to_have_text('Просмотрено')
        assert 'Посмотрено' not in page.locator('body').inner_text()
        context.close()
    browser.close()
    print('Status label: filter, dropdown, profile status and card badge on mobile/desktop: PASS')
server.shutdown()
