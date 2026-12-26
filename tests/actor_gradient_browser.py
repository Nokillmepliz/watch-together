from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
import functools,threading,os,re
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start();site=f'http://127.0.0.1:{server.server_port}/'
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [390,2048]:
   for scheme in ['dark','light']:
    ctx=b.new_context(viewport={'width':width,'height':1000},color_scheme=scheme,service_workers='block')
    ctx.route(re.compile(r'^https://'),lambda r:r.abort())
    page=ctx.new_page();backgrounds=set()
    for actor in ['81987','107469','113858','84623']:
     page.goto(site+'#actor/'+actor);expect(page.locator('.actor-summary h1')).to_be_visible()
     hero=page.locator('.actor-hero');info=hero.evaluate("""e=>({bg:getComputedStyle(e).backgroundImage,h:getComputedStyle(e).getPropertyValue('--actor-halo').trim(),text:getComputedStyle(e.querySelector('.actor-summary h1')).color,overflow:document.documentElement.scrollWidth>innerWidth,count:e.querySelectorAll('[data-actor-photo]').length})""")
     assert info['h'] and info['text']=='rgb(244, 241, 237)' and not info['overflow'] and info['count']==2,info
     backgrounds.add(info['bg'])
     assert 'radial-gradient' in info['bg'] and 'linear-gradient' in info['bg']
    assert len(backgrounds)==4
    page.goto(site+'#film/61812');assert page.locator('.actor-hero').count()==0
    assert page.locator('.detail-hero').evaluate("e=>!getComputedStyle(e).getPropertyValue('--actor-halo').trim()")
    ctx.close();print(width,scheme,'4 separate colors, image failures theme still safe, no other page affected PASS')
  b.close()
finally:server.shutdown()
