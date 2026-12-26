"""Eight exact permitted archive previews, all four actor profiles, original priority and bounded fallback."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from PIL import Image
import functools,threading,os,re,io,json,subprocess
root=Path(__file__).resolve().parents[1];server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
raw=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""import {pilotActors} from './actor-data.js'; import {actorCreditCasts as d} from './actor-credit-casts.js'; console.log(JSON.stringify(pilotActors.flatMap(a=>a.credits.filter(c=>d[c.key]?.posterPreviewUrls?.length).map(c=>({actor:a.id,key:c.key,primary:d[c.key].posterUrl||c.poster,archive:d[c.key].posterPreviewUrls[0],alternative:(d[c.key].posterAlternatives||[])[0]?.url||(d[c.key].posterUrl&&c.poster?c.poster:null),source:d[c.key].posterSources.find(s=>s.url.startsWith('https://movieposterdb.com/')&&!s.url.includes('/embed/'))?.url,archiveHeight:d[c.key].posterAlternatives?.[0]?.height||d[c.key].posterHeight})))) )"""],cwd=root))
assert len(raw)==8 and len({r['actor'] for r in raw})==4
# Use one isolated context per card and mode: no previous selection/cache affects a result.
def jpeg(size):
 buffer=io.BytesIO();Image.new('RGB',size,'#d0b1aa').save(buffer,format='JPEG');return buffer.getvalue()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [390,2048]:
   for e in raw:
    modes=['primary','both-fail']+(['fallback'] if e['alternative'] else [])
    for mode in modes:
     context=browser.new_context(viewport={'width':width,'height':920},service_workers='block');seen=[]
     def respond(r):
      u=r.request.url; allowed=[e['primary'],e['alternative']];
      if u in allowed:seen.append(u)
      chosen=e['primary'] if mode=='primary' else e['alternative'] if mode=='fallback' else None
      if u==chosen:
       size=(200,e['archiveHeight']) if u==e['archive'] else (2048,858) if e['key']=='kofic:20157631' else (1000,1500)
       r.fulfill(status=200,content_type='image/jpeg',body=jpeg(size))
      else:r.abort()
     context.route(re.compile(r'^https://'),respond);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'#actor/'+e['actor'])
     card=page.locator('[data-credit-key="'+e['key']+'"]');im=card.locator('.actor-credit-poster img');card.scroll_into_view_if_needed()
     if mode=='both-fail':expect(im).to_have_class(re.compile('image-error')); assert seen==[e['primary']]+([e['alternative']] if e['alternative'] else []),(e,mode,seen)
     else:
      page.wait_for_function("img=>img.naturalWidth>0",arg=im.element_handle());chosen=e['primary'] if mode=='primary' else e['alternative'];expect(im).to_have_attribute('src',chosen)
      if chosen==e['archive']:
       expect(im).to_have_class(re.compile('credit-poster-archive'));assert im.bounding_box()['width']<=200.5;assert im.bounding_box()['height']<=e['archiveHeight']+.5
      else:assert 'credit-poster-archive' not in (im.get_attribute('class') or '')
      assert seen==([e['primary']] if mode=='primary' else [e['primary'],e['alternative']]),(e,mode,seen)
     group=page.locator('[data-credit-source-key="'+e['key']+'"]');expect(group.locator('a[href="'+e['source']+'"]')).to_have_count(1);assert 'архивное превью' in group.text_content();assert not errors,errors;context.close()
  browser.close();print('Eight exact archival posters across four pilot actors, 42 isolated mobile/desktop primary/fallback/fail cases, attribution preserved and no upscaling: PASS')
finally:server.shutdown()
