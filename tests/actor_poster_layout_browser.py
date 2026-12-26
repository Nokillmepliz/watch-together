"""Larger filmography posters, actual 125 credits and all reading zones at large text."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import functools,threading,os,re
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  page=browser.new_page(viewport={'width':1536,'height':960},service_workers='block')
  page.route(re.compile(r'^https://'),lambda r:r.abort())
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  for width in [320,390,1440,1536,2048,2560,3840]:
   page.set_viewport_size({'width':width,'height':960 if width<2400 else 1440})
   for actor_id,count in [('81987',18),('107469',46),('113858',32),('84623',29)]:
    page.goto(url+'#actor/'+actor_id)
    cards=page.locator('.actor-credit');expect(cards).to_have_count(count)
    page.locator('#mobile-profile-toggle').click();page.locator('[data-description-size="18"]').click();page.keyboard.press('Escape')
    if page.locator('#mobile-profile-popup').is_visible():page.locator('#mobile-profile-toggle').click()
    actual=cards.evaluate_all("""els=>els.map(e=>{
      const rect=x=>{const r=x.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
      const poster=e.querySelector('.actor-credit-poster'),info=e.querySelector('.actor-credit-content'),story=e.querySelector('.actor-credit-story'),img=poster.querySelector('img'),plot=e.querySelector('.actor-credit-plot-text,.actor-credit-plot-preview');
      return {id:e.dataset.creditKey,card:rect(e),poster:rect(poster),info:rect(info),story:rect(story),cta:rect(e.querySelector('[data-actor-action]')),rating:rect(e.querySelector('.actor-credit-actions')),fit:img&&getComputedStyle(img).objectFit,font:plot&&getComputedStyle(plot).fontSize,plotFits:!!plot&&plot.scrollHeight<=plot.clientHeight+1,infoFits:info.scrollWidth<=info.clientWidth+1};
    })""")
    cols=sum(abs(x['card']['y']-actual[0]['card']['y'])<1 for x in actual)
    assert cols==(3 if width>=3840 else 2 if width>=1900 else 1),(width,cols)
    for item in actual:
     poster,info,story=item['poster'],item['info'],item['story']
     if width>=1900:
      assert abs(poster['h']-item['card']['h'])<=3,(width,item)
      assert poster['h']/poster['w']>=1.48,(width,item)
      assert item['rating']['y']+item['rating']['h']<=item['cta']['y']+1,(width,item)
     else:assert abs(poster['h']/poster['w']-1.5)<.02,(width,item)
     assert poster['w']>=(112 if width<=390 else 200),(width,item)
     assert not item['fit'] or item['fit'] in ('contain','cover')
     assert item['font']=='18px' and item['plotFits'] and item['infoFits'],(width,item)
     assert poster['x']+poster['w']<=info['x']+1
     if width>760:assert info['x']+info['w']<=story['x']+1
     else:assert story['y']>=max(poster['y']+poster['h'],info['y']+info['h'])-1
    if width>=1900:
     for item in actual:
      for peer in actual:
       if abs(item['card']['y']-peer['card']['y'])<1:
        assert abs(item['cta']['y']+item['cta']['h']-peer['cta']['y']-peer['cta']['h'])<=1.5,(width,item,peer)
     more=cards.locator('.actor-credit-cast-more:not(.actor-credit-episode-casts) summary').first
     if more.count():
      more.click(); expanded=page.locator('.actor-credit:has(.actor-credit-cast-more[open])').first
      assert expanded.locator('[data-actor-action]').is_visible()
      assert expanded.evaluate("e=>e.querySelector('.actor-credit-actions').getBoundingClientRect().bottom<=e.querySelector('[data-actor-action]').getBoundingClientRect().top+1")
      more.click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    if width==1536 and actor_id=='81987':
     example=next(x for x in actual if x['id']=='kofic:20194501')
     assert 220<=example['poster']['w']<=240,example
     assert example['story']['w']>=800,example
     expect(page.locator('[data-credit-key="kofic:20194501"] .actor-request-button')).to_be_visible()
  assert not errors,errors
  browser.close()
  print('All 125 actual work cards, seven widths, font 18, poster proportional sizing, aligned row CTAs and expansion, single/two/three-col grid, all plot/control zones readable: PASS')
finally:server.shutdown()
