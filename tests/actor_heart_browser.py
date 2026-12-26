from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import functools,os,threading,re
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/#actor/81987'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [390,1440,2560]:
   context=browser.new_context(viewport={'width':width,'height':920},has_touch=width==390,service_workers='block')
   context.route(re.compile(r'^https://'),lambda r:r.abort())
   page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(url)
   btn=page.locator('[data-actor-favorite="81987"]')
   expect(btn).to_have_attribute('aria-pressed','false')
   style=lambda:btn.evaluate('b=>{const s=getComputedStyle(b),g=getComputedStyle(b.querySelector("svg")),r=b.getBoundingClientRect();return {background:s.backgroundColor,border:s.borderTopWidth,color:s.color,fill:g.fill,outline:s.outlineStyle,focus:b.matches(":focus-visible"),width:r.width,height:r.height,filter:g.filter}}')
   def clear(s):
    assert s['background']=='rgba(0, 0, 0, 0)' and s['border']=='0px',s
    assert s['width']==s['height']==(40 if width<=600 else 44),s
   st=style();clear(st);assert st['fill']=='none',st
   if width>600:
    btn.hover();st=style();clear(st);assert st['color']=='rgb(243, 90, 112)' and st['filter']!='none',st
    page.mouse.move(0,0)
   btn.click();expect(btn).to_have_attribute('aria-pressed','true')
   st=style();clear(st);assert st['color']==st['fill']=='rgb(243, 90, 112)' and not st['focus'],st
   page.reload();expect(btn).to_have_attribute('aria-pressed','true')
   st=style();clear(st);assert st['color']==st['fill']=='rgb(243, 90, 112)',st
   btn.focus();page.keyboard.press('Tab');page.keyboard.press('Shift+Tab')
   expect(btn).to_be_focused();st=style();clear(st);assert st['focus'] and st['outline']=='solid',st
   page.keyboard.press('Space');expect(btn).to_have_attribute('aria-pressed','false')
   page.reload();expect(btn).to_have_attribute('aria-pressed','false')
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1') and not errors,errors
   context.close();print(f'{width}: clear/hover/toggle/persistence/keyboard focus PASS')
  browser.close()
finally:server.shutdown()
