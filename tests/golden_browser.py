from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import threading,os
ROOT=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for w,h in [(3840,2060),(1920,1000),(390,844)]:
  page=b.new_page(viewport={'width':w,'height':h})
  errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  page.route('https://www.youtube.com/embed/**',lambda route:route.fulfill(status=200,content_type='text/html',body='Official video mock'))
  page.goto(URL+'#film/86298')
  expect(page.get_by_role('heading',name='Наше золотое время')).to_be_visible()
  expect(page.locator('.shot')).to_have_count(5)
  expect(page.locator('.status-wrap a')).to_have_count(3)
  assert [a.get_attribute('href') for a in page.locator('.status-wrap a').all()]==[
   'https://www.kinopoisk.ru/series/8431509/',
   'https://wink.ru/series/nashe-zolotoe-vremya-year-2025',
   'https://www.doramclub.com/6843-nashe-zolotoe-vremja'
  ]
  page.locator('.shot').first.click()
  expect(page.locator('#image-caption')).to_have_text('Кадр из серии 1 · TMDB')
  suffix='-large.webp' if w>=1200 else '-full.webp'
  page.wait_for_function('suffix=>{let i=document.querySelector("#large-image");return i.complete&&i.naturalWidth>0&&i.currentSrc.endsWith(suffix)}',arg=suffix)
  page.keyboard.press('Escape')
  page.get_by_role('button',name='Трейлер').click()
  expect(page.locator('#trailer-player iframe')).to_have_attribute('src','https://www.youtube.com/embed/XVHdaWBA9ug?autoplay=1&playsinline=1&rel=0')
  page.get_by_role('button',name='Закрыть трейлер').click()
  expect(page.locator('iframe')).to_have_count(0)
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
  assert not errs,errs
  print('New film verified:',w,h,flush=True)
  page.close()
 b.close()
server.shutdown()
