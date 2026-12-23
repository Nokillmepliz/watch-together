from playwright.sync_api import sync_playwright,expect
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
import threading,os
ROOT=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/'
cases={
 '62357': ['DoramaLand', 'DoramClub'],
 '42756': ['DoramaLand', 'DoramClub'],
 '75084': ['Иви', 'DoramClub'],
 '64111': ['DoramClub'],
 '46260': ['DoramClub'],
 '33840': ['Кинопоиск', 'Okko', 'Wink', 'DoramClub'],
 '62248': ['DoramaLand', 'DoramClub'],
 '36183': ['Кинопоиск', 'Okko', 'Wink', 'DoramaLand', 'DoramClub'],
 '16150': ['Кинопоиск', 'Okko', 'Wink', 'DoramaLand', 'DoramClub'],
 '67633': ['DoramaLand', 'DoramClub'],
 '7269': ['Okko', 'Wink', 'DoramClub'],
 '52656': ['DoramaLand', 'DoramClub'],
 '42529': ['Кинопоиск', 'Okko', 'Wink', 'DoramaLand', 'DoramClub'],
 '65502': ['DoramaLand', 'DoramClub'],
 '45540': ['DoramaLand', 'DoramClub'],
 '9440': ['Кинопоиск', 'Okko', 'Wink', 'DoramClub'],
 '86298': ['Кинопоиск', 'Wink', 'DoramClub'],
}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width,height in [(1920,1000),(390,844)]:
  page=b.new_page(viewport={'width':width,'height':height})
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  for ident,labels in cases.items():
   page.goto(URL+'#film/'+ident)
   expect(page.locator('.status-wrap button[data-trailer-lang="original"]')).to_be_visible()
   expect(page.locator('.status-wrap .provider-button')).to_have_count(len(labels))
   expect(page.locator('.watch-options .provider-button')).to_have_count(len(labels))
   assert [a.split(' · ')[1] for a in page.locator('.status-wrap .provider-button').evaluate_all("els=>els.map(x=>x.getAttribute('aria-label'))")]==labels
   if not labels:expect(page.get_by_text('Подтверждённого российского сервиса пока не нашли.')).to_be_visible()
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,ident)
  assert not errors,errors
  page.close();print('All 17 cards: confirmed providers only, layout',width,height,flush=True)
 b.close()
server.shutdown()
