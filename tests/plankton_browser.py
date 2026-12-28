import os, threading, collections
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
requests=collections.Counter(); external=collections.Counter()
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
 def do_GET(self):requests['GET']+=1;super().do_GET()
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
ids=['188747','218223','115254','84385','119454','161927','133897','106689','81846','143658','216676','186907','82146']
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width in [390,1440,2048]:
  page=browser.new_page(viewport={'width':width,'height':900})
  def route(r):
   if r.request.url.startswith(url):r.continue_()
   else:external['blocked_before_network']+=1;r.abort()
  page.route('**/*',route)
  page.goto(url+'#film/80048',wait_until='domcontentloaded')
  expect(page.locator('[data-actor="188747"]')).to_be_visible(timeout=20000)
  for id in ids:
   page.locator('[data-actor="'+id+'"]').click()
   expect(page.locator('.actor-summary h1')).to_be_visible(timeout=20000)
   assert '#actor/'+id+'?from=80048' in page.url
   assert page.locator('.actor-character-photo').count()==0
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   page.goto(url+'#film/80048',wait_until='domcontentloaded')
   expect(page.locator('[data-actor="'+id+'"]')).to_be_visible()
  page.close()
 browser.close()
server.shutdown()
print('39 browser transitions passed; actual local HTTP GET:',requests['GET'],'; external browser requests aborted before dispatch:',external['blocked_before_network'])
