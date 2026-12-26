"""Actual 64231 gallery; synthetic JPEG substitute only, no real external media."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from collections import Counter
import io,functools,os,threading,re,json,subprocess
from PIL import Image
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
buf=io.BytesIO();Image.new('RGB',(16,9),'#88aa66').save(buf,'PNG');png=buf.getvalue()
stills=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {catalog} from './catalog.js';console.log(JSON.stringify(catalog.find(f=>f.id==='64231').stills))"],cwd=root,text=True))
primary={s['url'] for s in stills[:5]};alternates={s['fallbacks'][0]['url'] for s in stills[:5]}
fulls={s['full'] for s in stills}
alternate_fulls={s['fallbacks'][0]['full'] for s in stills[:5]}
key='watch-together-media-source-v1'
try:
 with sync_playwright() as p:
  for engine in ['chromium','firefox']:
   if engine=='firefox' and not os.path.exists(p.firefox.executable_path):
    print('Firefox executable unavailable; skipped');continue
   browser=getattr(p,engine).launch(**({'executable_path':os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),'args':['--no-sandbox']} if engine=='chromium' else {}))
   ctx=browser.new_context(viewport={'width':2048,'height':1152},service_workers='block')
   calls=Counter();mode={'primary':False,'alternate':True}
   def handler(route):
    u=route.request.url;calls[u]+=1
    if 'image.tmdb.org' in u and not mode['primary']:route.abort();return
    if u in alternates|alternate_fulls and not mode['alternate']:route.abort();return
    if any(h in u for h in ['image.tmdb.org','static.tvmaze.com','poc-cf-image.cjenm.com']):route.fulfill(status=200,content_type='image/png',body=png);return
    route.abort()
   ctx.route(re.compile(r'^https://'),handler)
   page=ctx.new_page()
   def visit(page,first=False,expect_primary=False):
    if first:page.goto(url+'#film/64231')
    else:page.evaluate("location.hash='#film/64231'")
    expect(page.locator('.detail-info h1')).to_have_text('Скандал одного дня')
    shots=page.locator('.shot img');expect(shots).to_have_count(15)
    page.locator('.shot').first.scroll_into_view_if_needed();page.locator('.shot').last.scroll_into_view_if_needed()
    page.wait_for_function("Array.from(document.querySelectorAll('.shot img')).every(i=>i.naturalWidth>0)")
    for i in range(5):expect(shots.nth(i)).to_have_attribute('src',stills[i]['url'] if expect_primary else stills[i]['fallbacks'][0]['url'])
    for i in range(5,15):expect(shots.nth(i)).to_have_attribute('src',stills[i]['url'])
    return shots
   visit(page,True)
   assert all(calls[u]==1 for u in primary|alternates)
   assert not any(calls[u] for u in fulls|alternate_fulls)
   page.wait_for_function("(key)=>JSON.parse(localStorage.getItem(key)||'[]').length===5",arg=key)
   page.locator('.shot').first.click();expect(page.locator('#lightbox')).to_be_visible()
   expect(page.locator('#large-image')).to_have_attribute('src',stills[0]['fallbacks'][0]['full'])
   expect(page.locator('#image-caption')).to_contain_text('TVmaze');page.keyboard.press('Escape')
   assert calls[stills[0]['fallbacks'][0]['full']]==1
   assert not any(calls[u] for u in (fulls|alternate_fulls)-{stills[0]['fallbacks'][0]['full']})
   page.evaluate("location.hash='#catalog'");expect(page.locator('.shot img')).to_have_count(0)
   visit(page)
   assert all(calls[u]==1 for u in primary),calls
   page.reload();visit(page)
   assert all(calls[u]==1 for u in primary),calls
   new=ctx.new_page();visit(new,True);assert all(calls[u]==1 for u in primary),calls
   # Expired preference must retry ORIGINAL even though successful fallback is still available.
   new.evaluate("(key)=>{let r=JSON.parse(localStorage.getItem(key));r.forEach(x=>x[1].expires=Date.now()-1);localStorage.setItem(key,JSON.stringify(r))}",key)
   mode['primary']=True;new.reload();visit(new,expect_primary=True)
   assert all(calls[u]==2 for u in primary),calls
   # A newly successful remembered fallback becomes unavailable: try primary immediately.
   mode['primary']=False;new.reload();visit(new)
   mode['alternate']=False;mode['primary']=True
   before={u:calls[u] for u in primary};new.reload();visit(new,expect_primary=True)
   assert all(calls[u]==before[u]+1 for u in primary)
   assert new.evaluate("(key)=>JSON.parse(localStorage.getItem(key)||'[]').filter(x=>JSON.parse(x[0])[0]==='thumbnail').length",key)==0
   # Full primary remains tied to visible primary thumbnail, not old saved gallery alternative.
   new.locator('.shot').first.click();expect(new.locator('#large-image')).to_have_attribute('src',stills[0]['full'])
   expect(new.locator('#image-caption')).to_contain_text('TMDB')
   ctx.close();browser.close();print(engine,'actual 15 frames / persistent alternate on revisit, reload, tab / expiry & failure recovery / coherent fulls PASS')
finally:server.shutdown()
