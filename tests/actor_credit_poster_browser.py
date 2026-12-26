"""Pilot poster aspect and fallback: independent synthetic image bytes, no external traffic."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from PIL import Image
import functools,threading,os,re,io
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
primary='https://image.tmdb.org/t/p/w500/x9ctO1O2kCxZDyunxYmE17lFC6j.jpg'
secondary='https://kobis.or.kr/common/mast/movie/2018/04/49850014509842aea147d813e972cb0b.jpg'
def image(size):
 buffer=io.BytesIO();Image.new('RGB',size,'#d0b1aa').save(buffer,format='JPEG');return buffer.getvalue()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [390,2048]:
   for mode in ['primary','fallback','both-fail']:
    context=browser.new_context(viewport={'width':width,'height':920},service_workers='block')
    seen=[]
    def respond(r):
     u=r.request.url
     if u in [primary,secondary]:seen.append(u)
     if u==primary and mode=='primary':r.fulfill(status=200,content_type='image/jpeg',body=image((1500,2145)))
     elif u==secondary and mode=='fallback':r.fulfill(status=200,content_type='image/jpeg',body=image((1000,667)))
     else:r.abort()
    context.route(re.compile(r'^https://'),respond);page=context.new_page();page.goto(url+'#actor/81987')
    card=page.locator('[data-credit-key="kofic:20181988"]'); poster=card.locator('.actor-credit-poster img');card.scroll_into_view_if_needed()
    if mode=='both-fail':expect(poster).to_have_class(re.compile('image-error')); assert seen==[primary,secondary],seen
    else:
     page.wait_for_function("img=>img.naturalWidth>0",arg=poster.element_handle())
     expected=('cover' if width>=1900 and poster.evaluate("e=>e.classList.contains('credit-poster-near-fit')") else 'contain') if mode=='primary' else 'cover';assert poster.evaluate('e=>getComputedStyle(e).objectFit')==expected
     assert seen==([primary] if mode=='primary' else [primary,secondary]),seen
    assert card.locator('.actor-credit-poster').evaluate('e=>e.clientHeight/e.clientWidth>=1.48')
    context.close()
  browser.close();print('Portrait priority, proportional landscape crop, both-failed placeholder, no repeated requests at 390 / 2048: PASS')
finally:server.shutdown()
