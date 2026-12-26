"""One collapsed source directory; exact per-work sources and no repeated in-card anchors."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import functools,threading,os,re,json,subprocess
root=Path(__file__).resolve().parents[1]
expected=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""import {pilotActors} from './actor-data.js'; import {actorCreditDetails as d} from './actor-credit-details.js';import {actorCreditCasts as c} from './actor-credit-casts.js'; console.log(JSON.stringify(pilotActors.map(a=>({id:a.id,profile:[a.tvmaze,a.kofic,a.portrait,a.rolePhoto,...a.biography.sources.map(s=>s.url)],works:a.credits.map(x=>({key:x.key,url:x.url,urls:[...(d[a.id][x.key]?.sources||[]),...(d[a.id][x.key]?.roleSources||[]),...(c[x.key]?.titleSources||[]),...(c[x.key]?.posterSources||[]),...(c[x.key]?.sources||[]),...(c[x.key]?.episodeCasts||[]).flatMap(e=>e.sources||[])].map(s=>s.url)}))}))))"""],cwd=root))
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
from urllib.parse import urlparse,parse_qs
def identity(u):
 p=urlparse(u);host=p.hostname.removeprefix('www.'); path=p.path.rstrip('/');q=parse_qs(p.query)
 return (host,path,q.get('movieCd',[None])[0]) if host=='koreanfilm.or.kr' and q.get('movieCd') else (host,path,p.query)
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']);page=browser.new_page(service_workers='block');page.route(re.compile(r'^https://'),lambda r:r.abort());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  for width in [390,2048]:
   page.set_viewport_size({'width':width,'height':920})
   for e in expected:
    page.goto(url+'#actor/'+e['id']);d=page.locator('.actor-page-sources');summary=d.locator(':scope > summary');expect(d).to_have_count(1);expect(summary).to_have_text('Источники');expect(page.locator('.actor-hero a,.actor-biography a,.actor-credit a')).to_have_count(0)
    assert d.get_attribute('open') is None;expect(d.locator('.actor-source-work')).to_have_count(len(e['works']));assert set(identity(u) for u in e['profile']) <= {identity(u) for u in d.locator('.actor-profile-source-links a').evaluate_all('els=>els.map(e=>e.href)')}
    for work in e['works']:
     group=d.locator('[data-credit-source-key="'+work['key']+'"]');expect(group).to_have_count(1)
     links=[identity(u) for u in group.locator('a').evaluate_all('els=>els.map(e=>e.href)')]
     assert len(links)==len(set(links)),(e['id'],work['key'],'duplicate URLs')
     assert {identity(u) for u in [work['url'],*work['urls']]} <= set(links),(e['id'],work['key'],set(identity(u) for u in [work['url'],*work['urls']])-set(links))
     assert group.get_attribute('open') is None
    summary.focus();summary.press('Enter');expect(d.locator('.actor-profile-source-links a').first).to_be_visible();group=d.locator('.actor-source-work').first;group.locator('summary').focus();group.locator('summary').press('Enter');expect(group.locator('a').first).to_be_visible();group.locator('summary').press('Space');expect(group.locator('a').first).not_to_be_visible();summary.focus();summary.press('Space');assert d.get_attribute('open') is None;assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  page.goto(url+'#film/61812');expect(page.locator('.actor-page-sources')).to_have_count(0);assert not errors,errors;browser.close();print('Four profiles × mobile/desktop: 125 exact work source groups, profile sources, deduplication, native keyboard disclosure, no in-card external links: PASS')
finally:server.shutdown()
