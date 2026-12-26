"""Public card UI: synthetic image transport, no private data."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from PIL import Image
import re,functools,threading,os,io,subprocess,json
root=Path(__file__).resolve().parents[1]
film=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {catalog} from './catalog.js';console.log(JSON.stringify(catalog.find(f=>f.id==='91309')))"],cwd=root,text=True))
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
buf=io.BytesIO();Image.new('RGB',(16,9),'#88aa66').save(buf,'PNG');png=buf.getvalue()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [390,1440,2560]:
   context=browser.new_context(viewport={'width':width,'height':900},service_workers='block')
   context.route(re.compile(r'^https://'),lambda route:route.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Content-Type':'image/png'},body=png) if any(h in route.request.url for h in ['image.tmdb.org','images.plex.tv','img.sbs.co.kr']) else route.abort())
   page=context.new_page();page.goto(url)
   expect(page.locator('#grid .card-title').first).to_have_text(film['title'])
   for query in ['Доктор Икс','Doctor X: Mafia in White','닥터X']:
    page.locator('#search').fill(query);expect(page.locator('#grid .card-title[data-film="91309"]')).to_have_count(1)
   page.locator('#grid .card-title[data-film="91309"]').click()
   expect(page.locator('.detail-info h1')).to_have_text(film['title']);expect(page.locator('.fact-row')).to_contain_text('12 серий')
   expect(page.locator('.fact-row')).to_contain_text('64 мин')
   expect(page.locator('.detail-poster')).to_have_attribute('src',film['poster'])
   expect(page.locator('.shot')).to_have_count(15)
   expect(page.locator('[data-video-id="v6KNnhkLnnY"]')).to_have_count(1)
   for link in ['https://www.netflix.com/title/82682379','https://programs.sbs.co.kr/drama/doctorx/vods/88585']:
    expect(page.locator('.watch-options a[href="'+link+'"]')).to_have_count(1)
   page.locator('.shot').first.click();expect(page.locator('#lightbox')).to_be_visible()
   expect(page.locator('#large-image')).to_have_attribute('src',film['stills'][0]['full'])
   page.locator('[data-gallery-next]').click();expect(page.locator('#large-image')).to_have_attribute('src',film['stills'][1]['full'])
   page.locator('[data-close-image]').click();assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
   context.close()
  browser.close()
 print('Doctor X: 15 verified gallery positions, links, search aliases, 390/1440/2560 layout PASS.')
finally: server.shutdown()
