"""Exact approved free archive previews; no network, upscaling or wrong-title substitutions."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from PIL import Image
import functools,threading,os,re,io
root=Path(__file__).resolve().parents[1];server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
primary='https://image.tmdb.org/t/p/original/8QbvwPbNlEYrszudpXmGN7TCIyT.jpg'
influence='https://posters.movieposterdb.com/10_11/2010/1688225/s_1688225_4e07a804.jpg'
yellow='https://posters.movieposterdb.com/10_09/2011/1230385/s_1230385_917b1043.jpg'
def jpeg(size):
 buffer=io.BytesIO();Image.new('RGB',size,'#d0b1aa').save(buffer,format='JPEG');return buffer.getvalue()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [390,2048]:
   for mode in ['primary','fallback','both-fail']:
    context=browser.new_context(viewport={'width':width,'height':920},service_workers='block');seen=[]
    def respond(r):
     u=r.request.url
     if u in [primary,influence,yellow]:seen.append(u)
     if u==primary and mode=='primary':r.fulfill(status=200,content_type='image/jpeg',body=jpeg((1000,1500)))
     elif u==influence and mode=='fallback':r.fulfill(status=200,content_type='image/jpeg',body=jpeg((200,267)))
     elif u==yellow:r.fulfill(status=200,content_type='image/jpeg',body=jpeg((200,285)))
     else:r.abort()
    context.route(re.compile(r'^https://'),respond);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'#actor/107469')
    def card(k):return page.locator('[data-credit-key="kofic:'+k+'"]')
    a=card('20100800');im=a.locator('.actor-credit-poster img');a.scroll_into_view_if_needed()
    if mode=='both-fail':expect(im).to_have_class(re.compile('image-error')); assert [u for u in seen if u!=yellow]==[primary,influence],seen
    else:
     page.wait_for_function("img=>img.naturalWidth>0",arg=im.element_handle())
     if mode=='fallback':
      expect(im).to_have_class(re.compile('credit-poster-archive'));assert im.bounding_box()['width']<=200.5;assert im.bounding_box()['height']<=267.5
     else:assert 'credit-poster-archive' not in im.get_attribute('class') if im.get_attribute('class') else True
     assert [u for u in seen if u!=yellow]==([primary] if mode=='primary' else [primary,influence]),seen
    y=card('20101222');yi=y.locator('.actor-credit-poster img');y.scroll_into_view_if_needed();expect(yi).to_have_class(re.compile('credit-poster-archive'));assert yi.bounding_box()['width']<=200.5;assert yi.bounding_box()['height']<=285.5;assert seen.count(yellow)==1
    rare=card('20081525');expect(rare.locator('.card-title')).to_have_text('Как жить на Земле');expect(rare.locator('.actor-credit-poster img')).to_have_count(0)
    sources=page.locator('.actor-page-sources');expect(sources.locator('[data-credit-source-key="kofic:20101222"] a[href="https://movieposterdb.com/hwanghae/p/015C8DTSYRRN07ZQDQN8HV1KJW"]')).to_have_count(1);expect(sources.locator('[data-credit-source-key="kofic:20100800"] a[href="https://movieposterdb.com/in-peul-loo-eon-seu/p/015H17PHK041R8GV07VTTHPZ6B"]')).to_have_count(1);expect(sources.locator('[data-credit-source-key="kofic:20081525"] a[href="https://asiapoisk.com/movies/How_to_Live_on_Earth"]')).to_have_count(1)
    assert not errors,errors;context.close()
  browser.close();print('Park filmography: exact TMDB priority, archive fallback / failure / native dimensions, Yellow Sea preview, rare film title and untouched neutral placeholder, exact attribution sources at 390 / 2048: PASS')
finally:server.shutdown()
