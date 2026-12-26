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
 for width in [390,1440,2560]:
  for mode in ['primary','fallback','both_fail','full_only','responsive_only']:
   context=browser.new_context(viewport={'width':width,'height':900},service_workers='block',device_scale_factor=1)
   calls=Counter()
   def handler(route):
    u=route.request.url
    if 'test-primary.example' in u or 'test-alternate.example' in u:
     calls[u]+=1
     isprimary='test-primary.example' in u
     fail=(isprimary and mode in ['fallback','both_fail']) or (not isprimary and mode=='both_fail')
     if mode=='full_only' and isprimary and '/full' in u:fail=True
     if mode=='responsive_only' and isprimary and ('-large' in u or '-uhd' in u):fail=True
     if fail:route.abort();return
     route.fulfill(status=200,content_type='image/png',body=png);return
    route.abort()
   context.route(re.compile(r'^https://'),handler)
   context.route('**/catalog.js?*',lambda route:route.fulfill(status=200,content_type='text/javascript',body=(root/'catalog.js').read_text()+fixture))
   page=context.new_page()
   errors=[]
   page.on('pageerror',lambda e: errors.append(str(e)))
   page.goto(url+'#film/18630')
   expect(page.locator('.detail-info h1')).to_have_text('Алое сердце')
   shots=page.locator('.shot img')
   expect(shots).to_have_count(2)
   hero=page.locator('.detail-hero .hero-art')
   page.locator('.shot').first.scroll_into_view_if_needed()
   if mode in ['fallback','both_fail']:
    expect(hero).to_have_attribute('src','https://test-alternate.example/bg.png')
    expect(shots.first).to_have_attribute('src','https://test-alternate.example/thumb-0.png')
    if mode=='both_fail':
     expect(hero).to_have_class('hero-art image-error')
     expect(shots.first).to_have_class('image-error')
    else:
     expect(page.locator('[data-media-backdrop-source]')).to_contain_text('Alternate CDN')
     expect(page.locator('[data-media-stills-sources]')).to_contain_text('Alternate CDN')
     expect(shots.first).to_have_attribute('alt','Alternate scene 0')
   else:
    expect(hero).to_have_attribute('src','https://test-primary.example/bg.png')
    expect(shots.first).to_have_attribute('src','https://test-primary.example/thumb-0.png')
    assert page.locator('[data-media-stills-sources]').is_hidden()
   if mode!='both_fail':
    page.wait_for_function("document.querySelector('.detail-hero .hero-art')?.naturalWidth>0 && document.querySelector('.shot img')?.naturalWidth>0")
   page.locator('.shot').first.click()
   expect(page.locator('#lightbox')).to_be_visible()
   image=page.locator('#large-image')
   if mode in ['fallback','both_fail','full_only']:
    expect(image).to_have_attribute('src','https://test-alternate.example/full-0.png')
    if mode=='both_fail':expect(image).to_have_class('image-error')
    else:expect(page.locator('#image-caption')).to_contain_text('Alternate scene 0 · Alternate CDN')
   else:
    expect(image).to_have_attribute('src','https://test-primary.example/full-large-0.png' if width>=1200 and mode!='responsive_only' else 'https://test-primary.example/full-0.png')
    expect(page.locator('#image-caption')).to_contain_text('Primary scene 0 · Primary CDN')
   if mode!='both_fail':page.wait_for_function("document.querySelector('#large-image')?.naturalWidth>0")
   page.locator('[data-gallery-next]').click()
   if mode in ['fallback','both_fail','full_only']:
    expect(image).to_have_attribute('src','https://test-alternate.example/full-1.png')
   else:expect(image).to_have_attribute('src','https://test-primary.example/full-large-1.png' if width>=1200 and mode!='responsive_only' else 'https://test-primary.example/full-1.png')
   if mode!='both_fail':page.wait_for_function("document.querySelector('#large-image')?.naturalWidth>0")
   # All individual candidate URLs once per image position in this route.
   assert max(calls.values(),default=0)<=1,(width,mode,calls)
   page.evaluate("location.hash='#catalog'")
   expect(page.locator('#lightbox')).not_to_be_visible()
   page.evaluate("location.hash='#film/18630'")
   expect(page.locator('.detail-info h1')).to_have_text('Алое сердце')
   assert not errors,errors
   assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
   context.close()
   print(width,mode,'PASS')
 browser.close()
server.shutdown()
