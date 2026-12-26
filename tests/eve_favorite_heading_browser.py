from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import functools,os,threading,re,json
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
ids=['81987','107469','113858','84623']
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [390,1440,1536,2048]:
   for count in range(5):
    context=browser.new_context(viewport={'width':width,'height':1000},has_touch=width==390,service_workers='block',device_scale_factor=1)
    # Isolated new guest browser profile, not any real user.
    context.add_init_script("localStorage.setItem('watch-together-guest-actor-favorites-v1',"+json.dumps(json.dumps(ids[:count]))+")")
    context.route(re.compile(r'^https://'),lambda r:r.abort())
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'#film/61812')
    target=page.locator('[data-favorite-actor-line]')
    expect(target.locator('.actor-line-pilot')).to_be_visible()
    expect(target.locator('.actor-cast-links .actor-link')).to_have_count(4)
    expect(target.locator('.actor-cast-links .actor-favorite-mark')).to_have_count(count)
    expected=['Со Е Джи','Пак Пён Ын','Ю Сон','Ли Сан Ёп']
    assert [x.split(' ↗')[0] for x in target.locator('.actor-link').all_text_contents()]==expected,target.inner_text()
    expect(target.locator('.favorite-cast-badge')).to_have_count(0)
    if count==0:
     expect(target.locator('strong')).to_have_text('В ролях:')
     expect(target.locator('.favorite-cast-count')).to_have_count(0)
    else:
     expect(target.locator('.favorite-cast-count > span').last).to_have_text('1 любимый актёр' if count==1 else f'{count} любимых актёра')
     assert target.locator('.favorite-cast-count').evaluate('e=>getComputedStyle(e).backgroundColor')=='rgba(0, 0, 0, 0)'
     for i,actor in enumerate(ids):
      expect(target.locator(f'[data-actor="{actor}"] .actor-favorite-mark')).to_have_count(1 if i<count else 0)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1') and not errors,errors
    # Dynamic refresh from storage event, without reload or modifying real prefs.
    page.evaluate("""() => {localStorage.setItem('watch-together-guest-actor-favorites-v1','[]');window.dispatchEvent(new StorageEvent('storage',{key:'watch-together-guest-actor-favorites-v1'}))}""")
    expect(target.locator('.favorite-cast-count')).to_have_count(0)
    expect(target.locator('.actor-cast-links .actor-favorite-mark')).to_have_count(0)
    if count==4:
     page.evaluate("""() => {localStorage.setItem('watch-together-guest-actor-favorites-v1','[\"81987\"]');window.dispatchEvent(new StorageEvent('storage',{key:'watch-together-guest-actor-favorites-v1'}))}""")
     page.evaluate("location.hash='#film/48104'")
     expect(page.locator('.favorite-cast-badge strong')).to_have_text('1 любимый актёр')
     expect(page.locator('.favorite-cast-count')).to_have_count(0)
    context.close();print(f'{width} / {count} favorites PASS')
  browser.close()
finally:server.shutdown()
