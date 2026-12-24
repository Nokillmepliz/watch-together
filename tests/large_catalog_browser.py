from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import subprocess,os,threading,json
ROOT=Path(__file__).resolve().parents[1]
catalog=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {catalog} from './catalog.js';import {trailerOptions,externalTrailerOptions} from './trailers.js';import {confirmedWatchLinks} from './watch-links-expanded.js';console.log(JSON.stringify(catalog.map(f=>({id:f.id,title:f.title,frames:f.stills.length,videos:trailerOptions(f.id).length,external:externalTrailerOptions(f).length,providers:confirmedWatchLinks(f.id).map(x=>x.label)}))))"],cwd=ROOT,text=True,encoding="utf-8"))
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for w,h in [(3840,2060),(390,844)]:
  page=b.new_page(viewport={'width':w,'height':h});errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  # Verify UI without depending on external image hosts.
  page.route('https://**/*',lambda route:route.abort())
  page.goto(URL)
  expect(page.locator('.card').nth(23)).to_be_visible()
  initial=page.locator('.card').count()
  assert 24<=initial<=48,(w,h,initial)
  assert page.locator('#result-count').inner_text().endswith('найдено '+str(len(catalog)))
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.locator('#catalog-more').scroll_into_view_if_needed()
  expect(page.locator('.card').nth(initial)).to_be_visible()
  assert page.locator('.card').count()>=initial+1
  # Search must cover the full catalog (including entry not yet loaded).
  last=catalog[-1]
  page.locator('#search').fill(last['title'])
  expect(page.locator('.card-title').filter(has_text=last['title'])).to_be_visible()
  page.locator('.card-title').filter(has_text=last['title']).first.click()
  expect(page.get_by_role('heading',name=last['title'],exact=True)).to_be_visible()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.get_by_role('button',name='В фильмотеку',exact=False).click()
  expect(page.locator('#search')).to_have_value(last['title'])
  page.locator('#search').fill('')
  expect(page.locator('.card').nth(23)).to_be_visible()
  page.locator('#catalog-more').scroll_into_view_if_needed()
  page.locator('.card').nth(30).scroll_into_view_if_needed()
  visible_count=page.locator('.card').count()
  page.locator('.card').nth(30).locator('.card-title').click()
  page.get_by_role('button',name='В фильмотеку',exact=False).click()
  expect(page.locator('.card').nth(visible_count-1)).to_be_visible()
  for f in catalog:
   page.goto(URL+'#film/'+f['id'],wait_until='domcontentloaded')
   expect(page.get_by_role('heading',name=f['title'],exact=True)).to_be_visible()
   # External requests are blocked above. The responsive backdrop must recover locally.
   page.wait_for_function("""() => {
    const img = document.querySelector('.detail-hero .hero-art');
    return img?.complete && img.naturalWidth > 0 && img.currentSrc.startsWith(location.origin + '/assets/');
   }""",timeout=5000)
   expect(page.locator('.shot')).to_have_count(f['frames'])
   expect(page.locator('[data-trailer]')).to_have_count(f['videos'])
   expect(page.locator('a.trailer-button')).to_have_count(f['external'])
   assert [s.split(' · ')[1] for s in page.locator('.status-wrap .provider-button:not(.trailer-button)').evaluate_all("els=>els.map(x=>x.getAttribute('aria-label'))")]==f['providers'],f
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,f)
  assert not errs,errs
  print('All',len(catalog),'cards and lazy-load flow verified:',w,h,flush=True)
  page.close()
 b.close()
server.shutdown()
