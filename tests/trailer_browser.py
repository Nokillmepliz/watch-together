from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import os,threading,functools
ROOT=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=os.environ.get('WATCH_URL',f'http://127.0.0.1:{server.server_port}/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width,height in [(3840,2060),(1920,1000),(390,844),(360,800),(844,390)]:
  page=b.new_page(viewport={'width':width,'height':height})
  errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  # Stub ONLY the external player to verify controls and lifecycle without traffic.
  seen=[]
  def respond(route):
   seen.append(route.request.url)
   route.fulfill(status=200,content_type='text/html',body='<html><body style="background:#000;color:#fff">Mock external player</body></html>')
  page.route('https://www.youtube.com/embed/**',respond)
  page.goto(URL+'#film/42529')
  expect(page.get_by_role('button',name='Трейлер')).to_be_visible()
  assert not seen
  expect(page.locator('iframe')).to_have_count(0)
  buttons=page.locator('.status-wrap .provider-button:not(.trailer-button)').all_text_contents()
  assert [s.split(' · ')[1] for s in page.locator('.status-wrap .provider-button:not(.trailer-button)').evaluate_all("els=>els.map(x=>x.getAttribute('aria-label'))")]==['Кинопоиск','Okko','Wink'],buttons
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  if width>=1024:
   poster=page.locator('.detail-poster').bounding_box();summary=page.locator('.detail-summary').bounding_box()
   assert abs(poster['y']-summary['y'])<1 and abs(poster['height']-summary['height'])<1,(poster,summary)
  page.get_by_role('button',name='Трейлер').click()
  expect(page.locator('#trailer-dialog')).to_be_visible()
  expect(page.locator('#trailer-player iframe')).to_have_attribute('src','https://www.youtube.com/embed/zMWpcJ_n3_o?autoplay=1&playsinline=1&rel=0')
  expect(page.locator('#trailer-player iframe')).to_have_attribute('referrerpolicy','strict-origin-when-cross-origin')
  assert page.locator('#trailer-player iframe').get_attribute('allowfullscreen') is not None
  box=page.locator('#trailer-player iframe').bounding_box()
  assert abs(box['width']/box['height']-16/9)<.04,box
  assert box['width']<=width and box['height']<=height,box
  expect(page.get_by_role('link',name='Открыть на YouTube')).to_have_attribute('href','https://www.youtube.com/watch?v=zMWpcJ_n3_o')
  page.frame_locator('#trailer-player iframe').get_by_text('Mock external player').wait_for()
  assert len(seen)==1,seen
  page.keyboard.press('Escape')
  expect(page.locator('#trailer-dialog')).not_to_be_visible()
  expect(page.locator('iframe')).to_have_count(0)
  expect(page.get_by_role('button',name='Трейлер')).to_be_focused()
  page.get_by_role('button',name='Трейлер').click()
  page.get_by_role('button',name='Закрыть трейлер').click()
  expect(page.locator('iframe')).to_have_count(0)
  for film, label, video in [
   ('89784','Трейлер с русскими титрами','POIVlTpwIGE'),
   ('89480','Русский анонс','bNq6AL_aQnI'),
   ('89480','Русский фрагмент','Rk8xe8I_HZY'),
   ('89480','Тизер','vzKMSVmNn_Y')
  ]:
   page.goto(URL+'#film/'+film)
   button=page.get_by_role('button',name=label+' · YouTube',exact=True)
   button.click()
   expect(page.locator('#trailer-title')).to_contain_text(label)
   expect(page.locator('#trailer-player iframe')).to_have_attribute('src',f'https://www.youtube.com/embed/{video}?autoplay=1&playsinline=1&rel=0')
   expect(page.locator('#trailer-original')).to_have_attribute('href','https://www.youtube.com/watch?v='+video)
   page.keyboard.press('Escape')
   expect(button).to_be_focused()
   expect(page.locator('iframe')).to_have_count(0)
  assert not errs,errs
  print('Trailer layout and controls verified:',width,height,box,flush=True)
  page.close()
 b.close()
server.shutdown()
