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
 page=b.new_page(viewport={'width':3840,'height':2060})
 errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
 page.goto(URL)
 expect(page.locator('.card').nth(23)).to_be_visible()
 assert page.locator('.card').count() < 50
 expect(page.locator('[data-carousel-slide]')).to_have_count(5)
 order=page.locator('[data-carousel-slide]').evaluate_all('(nodes)=>nodes.map(n=>n.dataset.carouselSlide)')
 assert set(order[:2])=={'62357','64111'} and len(set(order))==5
 assert '42756' not in order
 page.reload()
 other=page.locator('[data-carousel-slide]').evaluate_all('(nodes)=>nodes.map(n=>n.dataset.carouselSlide)')
 assert set(other[:2])=={'62357','64111'}
 # Use the refreshed order rather than assuming specific random titles.
 order=other
 # The first full row and featured carousel fit within 4K viewport.
 for width,height in [(3840,2060),(2560,1350),(1920,1000),(1600,900),(1280,800),(768,1024),(390,844),(360,800)]:
  page.set_viewport_size({'width':width,'height':height})
  info=page.evaluate("""()=>{let grid=document.querySelector('.grid'), cards=[...grid.children],top=cards[0].getBoundingClientRect().top,row=cards.filter(x=>Math.abs(x.getBoundingClientRect().top-top)<1);return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,count:row.length,bottom:Math.max(...row.map(x=>x.getBoundingClientRect().bottom)),height:innerHeight,gridWidth:grid.getBoundingClientRect().width,heroHeight:document.querySelector('.carousel').getBoundingClientRect().height}}""")
  print('Layout',info,flush=True)
  assert not info['overflow'], info
  if width>=1920:
   assert info['bottom']<=height+1,info
   assert info['gridWidth']>=width*.93,info
  if width==3840:page.screenshot(path='/tmp/wt-layout-4k.png')
  if width==390:page.screenshot(path='/tmp/wt-layout-phone.png')
 page.set_viewport_size({'width':1440,'height':1000})
 page.mouse.move(1,1)
 page.wait_for_timeout(10500)
 assert page.locator('.hero-slide.is-current').get_attribute('data-carousel-slide')==order[1]
 page.get_by_role('button',name='Следующая карточка').click()
 expect(page.get_by_role('button',name='Запустить карусель')).to_be_visible()
 selected=page.locator('.hero-slide.is-current h1').inner_text()
 page.wait_for_timeout(10300)
 expect(page.locator('.hero-slide.is-current h1')).to_have_text(selected)
 expect(page.locator('#profile')).not_to_be_visible()
 expect(page.locator('#desktop-profile-name')).to_have_text('Гость')
 page.get_by_role('button',name='Подробнее').click()
 expect(page.locator('.detail-summary h1')).to_have_text(selected)
 page.goto(URL+'#film/62357')
 expect(page.locator('.shot')).to_have_count(15)
 page.get_by_role('button',name='Кадр из серии 1',exact=True).click()
 expect(page.locator('#lightbox')).to_be_visible()
 expect(page.locator('#image-count')).to_have_text('1 / 15')
 page.get_by_role('button',name='Следующий кадр').click()
 expect(page.locator('#image-count')).to_have_text('2 / 15')
 page.keyboard.press('ArrowLeft')
 expect(page.locator('#image-count')).to_have_text('1 / 15')
 page.keyboard.press('ArrowLeft')
 expect(page.locator('#image-count')).to_have_text('15 / 15')
 page.keyboard.press('Escape')
 expect(page.locator('#lightbox')).not_to_be_visible()
 page.set_viewport_size({'width':390,'height':844})
 page.locator('.shot').first.click()
 assert page.locator('#lightbox').evaluate('(el)=>el.getBoundingClientRect().width')>=388
 page.screenshot(path='/tmp/wt-gallery-mobile.png')
 page.keyboard.press('Escape')
 page.set_viewport_size({'width':3840,'height':2060})
 page.locator('.shot').first.click()
 assert page.locator('#lightbox').evaluate('(el)=>el.getBoundingClientRect().width')>=3600
 page.screenshot(path='/tmp/wt-gallery-4k.png')
 page.keyboard.press('Escape')
 page.get_by_role('button',name='Google Drive').click()
 setup=page.get_by_role('dialog',name='Общая фильмотека')
 expect(setup.get_by_role('checkbox',name='Выбрать другую таблицу')).to_be_visible()
 setup.get_by_role('button',name='Отмена').click()
 page.goto(URL+'#film/75084')
 expect(page.get_by_role('heading',name='Где смотреть')).to_be_visible()
 expect(page.get_by_text('В каталоге указан полный сезон и озвучка SoftBox; доступ зависит от региона')).to_be_visible()
 # Distinguish mobile viewer from desktop without fetching a desktop variant on phone.
 page.goto(URL+'#film/42756')
 page.set_viewport_size({'width':390,'height':844})
 page.locator('.shot').first.click()
 expect(page.locator('#image-count')).to_have_text('1 / 15')
 page.wait_for_function("document.querySelector('#large-image').complete && document.querySelector('#large-image').currentSrc.includes('-full.webp')")
 stage=page.locator('.gallery-stage')
 stage.dispatch_event('pointerdown',{'pointerType':'touch','pointerId':1,'clientX':330,'clientY':300})
 stage.dispatch_event('pointerup',{'pointerType':'touch','pointerId':1,'clientX':90,'clientY':301})
 expect(page.locator('#image-count')).to_have_text('2 / 15')
 page.keyboard.press('Escape')
 page.set_viewport_size({'width':3840,'height':2060})
 page.locator('.shot').first.click()
 page.wait_for_function("document.querySelector('#large-image').complete && /-(large|uhd)\.webp$/.test(document.querySelector('#large-image').currentSrc)")
 page.keyboard.press('Escape')
 page.goto(URL+'#catalog')
 page.locator('[data-carousel]').dispatch_event('pointerdown',{'pointerType':'touch','pointerId':2,'clientX':320,'clientY':280})
 selected=page.locator('.hero-slide.is-current h1').inner_text()
 page.locator('[data-carousel]').dispatch_event('pointerup',{'pointerType':'touch','pointerId':2,'clientX':70,'clientY':280})
 assert page.locator('.hero-slide.is-current h1').inner_text()!=selected
 assert not errs,errs
 print('Carousel, responsive layout, gallery, legal links and Google setup state passed.')
 b.close()
