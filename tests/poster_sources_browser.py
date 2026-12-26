"""Only two affected poster cards: source-hosted URLs, automatic alternate CDN, no loop."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from io import BytesIO
from PIL import Image
import functools,os,threading,re
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
pairs=[
 ('46570','Милый дом','https://static.tvmaze.com/uploads/images/original_untouched/482/1205462.jpg','https://image.tmdb.org/t/p/w500/rnEGVn352QjUPyCq6BjbmdA4LUy.jpg','https://image.tmdb.org/t/p/original/rnEGVn352QjUPyCq6BjbmdA4LUy.jpg','TVmaze'),
 ('9615173','Эксперимент «Ведьма»','https://img.its-new.co.kr/movie/works/poster/20220503/1651569422563.92.jpg','https://image.tmdb.org/t/p/w500/9YTuscJXmr9Iua62amCgGSU8PDW.jpg','https://image.tmdb.org/t/p/original/9YTuscJXmr9Iua62amCgGSU8PDW.jpg','NEW'),
]
buf=BytesIO();Image.new('RGB',(60,90),'#78667d').save(buf,format='PNG');png=buf.getvalue()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [390,1440,2560]:
   for fallback in [False,True,'both-fail']:
    context=browser.new_context(viewport={'width':width,'height':900},service_workers='block')
    primary_urls={d[2] for d in pairs}
    extra_urls={x for d in pairs for x in d[3:5]}
    def mock(route):
     uri=route.request.url
     if (fallback is False and uri in primary_urls) or (fallback is True and uri in extra_urls):
      route.fulfill(status=200,content_type='image/png',body=png)
     else: route.abort()
    context.route(re.compile(r'^https://'),mock)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    for id,title,primary,thumbnail,original,label in pairs:
     page.locator('#search').fill(title)
     poster=page.locator(f'.poster-link[data-film="{id}"] img')
     expected=thumbnail if fallback else primary
     expect(poster).to_have_attribute('src',expected)
     page.wait_for_function('id=>document.querySelector(`.poster-link[data-film="${id}"] img`)?.complete',arg=id)
     if fallback=='both-fail':
      expect(poster).to_have_class(re.compile('image-error')); assert poster.evaluate('i=>!i.dataset.posterFallback')
     else: assert poster.evaluate('i=>i.naturalWidth')>0
     page.locator(f'.poster-link[data-film="{id}"]').click()
     expect(page.locator('.detail-info h1')).to_have_text(title)
     detail=page.locator('.detail-poster')
     expect(detail).to_have_attribute('src',expected)
     if fallback=='both-fail':expect(detail).to_have_class(re.compile('image-error'))
     else:page.wait_for_function("document.querySelector('.detail-poster')?.naturalWidth>0")
     page.locator('.detail-poster-trigger').click()
     expect(page.get_by_role('dialog',name='Просмотр постера')).to_be_visible()
     expect(page.locator('#large-image')).to_have_attribute('src',original if fallback else primary)
     if fallback=='both-fail':expect(page.locator('#large-image')).to_have_class(re.compile('image-error'))
     else:
      page.wait_for_function("document.querySelector('#large-image')?.naturalWidth>0")
      expect(page.locator('#image-caption')).to_contain_text('TMDB' if fallback else label)
     page.keyboard.press('Escape')
     expect(page.locator('#lightbox')).not_to_be_visible()
     page.locator('[data-view="catalog"]').first.click()
     assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert not errors,errors
    context.close()
  browser.close()
  print('Two posters: primary/fallback/both fail; catalogue, detail and fullsize, true decode, labels, 390/1440/2560: PASS')
finally: server.shutdown()
