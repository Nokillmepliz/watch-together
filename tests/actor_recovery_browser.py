"""Verify context across newly confirmed TV/KOFIC work identities."""
import os,threading
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class H(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kw):super().__init__(*args,directory=str(ROOT),**kw)
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
cases=[('65508','275316','Пак Ён У',True,24),('52514','302553','Хан Джи У',False,21),('71229','317444','Кан Ху Ён',True,13),('52863','304951','О Джи Хва',True,21),('46570','304951','Начальница Чи',False,21),('87661','260660','Ко Да Рим',True,20),('87661','320713','Ким Сон У',True,9),('86342','254112','Ким Джэ О',True,21),('86342','100774','Им Рэ На',True,18)]

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width in [390,1440,2048]:
  for film,actor,role,photo,credits in cases:
   p=b.new_page(viewport={'width':width,'height':900})
   errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
   p.route('https://**/*',lambda r:r.abort())
   p.goto(url+'#film/'+film)
   link=p.locator('[data-actor="'+actor+'"]')
   expect(link).to_have_count(1)
   link.click()
   expect(p.locator('[data-actor-favorite]')).to_have_attribute('data-actor-favorite',actor)
   expect(p.locator('.actor-summary .fact-row')).to_contain_text(role)
   expect(p.locator('.actor-credit')).to_have_count(credits)
   if photo:
    assert p.locator('.actor-character-photo img').get_attribute('src')==({'100774':'https://www.biff.kr/9611_DATA/FILM_PHOTO/2025/1753921901(3).jpg','254112':'https://www.biff.kr/9611_DATA/FILM_PHOTO/2025/1753921901(2).jpg','275316':'https://fs.jtbc.co.kr/prog/drama/agency/Img/site/ProgInfo/202212290946367830.jpg','320713':'https://0.soompi.io/wp-content/uploads/2025/10/23192206/Kim-Mu-Jun.jpeg','260660':'https://images.khan.co.kr/article/2025/11/10/news-p.v1.20251110.ef447671190e4456966c6f8d38a79be9_P1.jpg','304951':'https://fs.jtbc.co.kr/prog/drama/beyondevil/Img/site/ProgInfo/202102030601356381.png','317444':'https://poc-cf-image.cjenm.com/public/pcms/photogroup/B120241624/kr/B120241624photogroup1720573321412.jpg?v=1742978883'}[actor])
   else:
    expect(p.locator('.actor-character-photo')).to_have_count(0)
    assert p.locator('.actor-portrait img').get_attribute('src')==({'302553':'https://image.cine21.com/cine21/person/2021/1012/12_21_08__6164ff246623d.jpg','304951':'https://www.justent.co.kr/uploads/91f2a781a1ee4e9d59e9db16f1e03f231728353050_83854.jpg'}[actor])
   p.locator('[data-actor-favorite]').click()
   expect(p.locator('[data-actor-favorite]')).to_have_attribute('aria-pressed','true')
   assert not errors,errors
   expect(p.locator('.actor-character-photo')).to_have_count(1 if photo else 0)
   expect(p.locator('.actor-portrait')).to_have_count(1)
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   expect(p.locator('.detail-top .back')).to_have_attribute('data-film',film)
   p.locator('.detail-top .back').click();assert '#film/'+film in p.url
   p.close()
 b.close()
server.shutdown()
print('Recovered Han Joon Woo + Kim Kang Min (1998) + Chae Jong Hyeop + Kim Shin Rok + Ahn Eun Jin + Kim Mu Jun + Kim Do Hoon + Lee Yul Eum: 24, 21, 13, 21, 20, 9, 21 and 18 exact credits, correct role photo/missing photo, favorite, exact back and layout at 390 / 1440 / 2048 PASS')
