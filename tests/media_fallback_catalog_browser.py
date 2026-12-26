"""Actual configured catalog entries with TMDB errors, synthetic replacement transport."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from PIL import Image
import os,json,threading,functools,io,re,subprocess
root=Path(__file__).resolve().parents[1]
catalog=json.loads(subprocess.check_output(['node','--input-type=module','-e','import {catalog} from "./catalog.js"; console.log(JSON.stringify(catalog.filter(f=>["64231","18630","91455","71197","9615173"].includes(f.id))))'],cwd=root))
buf=io.BytesIO();Image.new('RGB',(16,9),'#88aa66').save(buf,format='PNG');png=buf.getvalue()
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [390,1440,2560]:
   context=browser.new_context(viewport={'width':width,'height':900})
   def mock(route):
    if route.request.url.startswith(('https://static.tvmaze.com/', 'https://images.plex.tv/')):route.fulfill(status=200,content_type='image/png',body=png)
    else:route.abort()
   context.route(re.compile(r'^https://'),mock)
   page=context.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
   for f in catalog:
    page.goto(base+'#film/'+f['id']);expect(page.locator('.detail-info h1')).to_have_text(f['title'])
    hero=page.locator('.detail-hero .hero-art')
    if f.get('backdropFallbacks'):
     expect(hero).to_have_attribute('src',f['backdropFallbacks'][0]['url'])
     expect(page.locator('[data-media-backdrop-source]')).to_be_visible()
     assert hero.evaluate('i=>i.naturalWidth')>0
    shots=page.locator('.shot')
    for index,s in enumerate(f['stills']):
     if not s.get('fallbacks'):continue
     shot=shots.nth(index);shot.scroll_into_view_if_needed();im=shot.locator('img')
     alt=s['fallbacks'][0]
     expect(im).to_have_attribute('src',alt['url'])
     expect(im).to_have_attribute('alt',alt['caption'])
     page.wait_for_function('(i)=>document.querySelectorAll(".shot img")[i].naturalWidth>0',arg=index)
     shot.click();expect(page.locator('#lightbox')).to_be_visible()
     expect(page.locator('#large-image')).to_have_attribute('src',alt['full'])
     expect(page.locator('#image-caption')).to_contain_text(alt['caption']+' · '+alt['sourceLabel'])
     page.wait_for_function('document.querySelector("#large-image").naturalWidth>0')
     page.locator('[data-close-image]').click();expect(page.locator('#lightbox')).not_to_be_visible()
    if f.get('galleryAlternativeLink'):
     a=f['galleryAlternativeLink'];expect(page.get_by_role('link',name=re.compile(a['label']))).to_have_attribute('href',a['url'])
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    assert not errors,errors
    print(width,f['id'],'PASS',flush=True)
   context.close()
  browser.close()
finally:server.shutdown()
