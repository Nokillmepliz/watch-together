"""Synthetic fallback transport test: no live copyrighted images fetched."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from collections import Counter
import io,functools,os,threading,re
from PIL import Image
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
# A synthetic 1x1 PNG.
buffer=io.BytesIO();Image.new('RGB',(16,9),'#88aa66').save(buffer,'PNG');png=buffer.getvalue()
fixture=r'''
const synthetic=catalog.find(f=>f.id==='18630');
synthetic.backdrop='https://test-primary.example/bg.png';
synthetic.backdropLarge='https://test-primary.example/bg-large.png';
synthetic.backdropUhd='https://test-primary.example/bg-uhd.png';
synthetic.backdropFallbacks=[{url:'https://test-alternate.example/bg.png',sourceLabel:'Alternate CDN',sourceUrl:'https://test-alternate.example/evidence'}];
synthetic.stills=[0,1].map(i=>({url:'https://test-primary.example/thumb-'+i+'.png',full:'https://test-primary.example/full-'+i+'.png',large:'https://test-primary.example/full-large-'+i+'.png',caption:'Primary scene '+i,sourceLabel:'Primary CDN',fallbacks:[{url:'https://test-alternate.example/thumb-'+i+'.png',full:'https://test-alternate.example/full-'+i+'.png',caption:'Alternate scene '+i,sourceLabel:'Alternate CDN',sourceUrl:'https://test-alternate.example/evidence'}]}));
synthetic.stillsSource='Primary CDN';synthetic.gallerySource='https://test-primary.example/evidence';
'''

with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 context=browser.new_context(viewport={'width':390,'height':900},service_workers='block')
 calls=Counter()
 def handler(route):
  u=route.request.url
  if 'test-primary.example' in u:
   calls[u]+=1
   # Deliberately leave the primary request in flight.
   return
  if 'test-alternate.example' in u:
   calls[u]+=1;route.fulfill(status=200,content_type='image/png',body=png);return
  route.abort()
 context.route(re.compile(r'^https://'),handler)
 context.route('**/catalog.js?*',lambda route:route.fulfill(status=200,content_type='text/javascript',body=(root/'catalog.js').read_text()+fixture))
 page=context.new_page();page.goto(url+'#film/18630',wait_until='domcontentloaded')
 expect(page.locator('.detail-info h1')).to_have_text('Алое сердце')
 hero=page.locator('.detail-hero .hero-art')
 page.wait_for_timeout(1500)
 print('inflight hero',hero.evaluate('i=>({complete:i.complete,currentSrc:i.currentSrc,src:i.src})'),calls,flush=True)
 expect(hero).to_have_attribute('src','https://test-alternate.example/bg.png',timeout=17000)
 page.wait_for_function("document.querySelector('.detail-hero .hero-art')?.naturalWidth>0")
 print('timeout fallback PASS',calls)
 context.close();browser.close()
server.shutdown()
