import os,subprocess,sys,threading,json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class H(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kw):super().__init__(*args,directory=str(ROOT),**kw)
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
cases={'125457':('38606','40402'),'137148':('18853','70384'),'243064':('46570','65502'),'278620':('64033','81891'),'88461':('46570','83378'),'124024':('38468','79124'),'86254':('25723','55452'),'89421':('32213','36184'),'86010':('26157','78050'),'86098':('62221','85359'),'84350':('18630','89480'),'84455':('18853','38468'),'85819':('45541','52656'),'84223':('3525','65508'),'84213':('32213','78050'),'84220':('18853','86298'),'84250':('46260','77148'),'81266':('42529','18630'),'84309':('3199','45540'),'162892':('42756','51568'),'82148':('2826','55452'),'86018':('3704','48104'),'100652':('14844','67633'),'157250':('34433','36184'),'118542':('23936','35256'),'124612':('14844','36718'),'162669':('42120','47199'),'131041':('9440','38606'),'115254':('46570','48104'),'86017':('51568','18628'),'84215':('9586047','14844'),'84382':('91455','3350'),'84910':('9615173','15495'),'170053':('32213','40400'),'81862':('65502','9426'),'82141':('2826','3199'),'82146':('2826','38468'),'83498':('70384','54146'),'84383':('16150','49996'),'84622':('14844','77148'),'84696':('3350','26157'),'84874':('34433','72935'),'115255':('42120','46325'),'117443':('36184','81891'),'119518':('45540','56626'),'123441':('38468','36183'),'140687':('65502','69341'),'149057':('16150','80054'),'250325':('71608','71818'),'85254':('3525','9426'),'65529':('46570','78878'),'75768':('42529','52863'),'81845':('35256','942190'),'82055':('3704','25723'),'82137':('46260','64231'),'86258':('9426','9615173'),'88492':('9426','91309'),'83273':('18853','89784'),'86225':('71229','89480'),'184074':('78050','83378'),'376615':('64231','85359'),'107803':('50469','60970'),'242910':('62455','84279'),'274055':('64033','89709'),'92250':('64111','58028'),'91416':('71659','8634'),'427719':('77943','84807'),'84694':('62357','54146'),'84905':('49255','81891'),'82140':('2826','45922'),'112158':('7139','45541'),'84888':('49996','69504'),'84318':('49255','62455'),'119779':('45922','62248'),'96205':('7139','54146'),'113465':('7139','46260'),'128149':('3350','40402'),'86019':('3704','18628'),'123796':('7269','52346'),'88471':('8634','90035'),'84248':('14844','46570'),'88493':('15495','65508'),'87238':('16150','79124'),'82123':('36184','89784'),'218222':('60970','86342'),'225085':('35256','58876'),'237161':('42120','49996'),'85806':('16150','91455'),'86028':('3704','23936'),'157968':('18630','52346'),'182901':('55452','56626'),'187851':('46570','48104'),'115916':('16150','77145'),'104928':('35256','37455'),'124085':('64231','80054'),'125252':('26157','33840'),'253834':('45540','9530254'),'115998':('2826','87661'),'83496':('3350','70384'),'81262':('3704','16150'),'55572':('4913','70384'),'81741':('77943','91057001'),'55574':('50469','33840'),'55582':('49996','50469'),'118941':('62357','9615173'),'123448':('75084','78050'),'182660':('34433','91057001'),'204350':('38606','69504'),'104935':('56089','87661'),'86224':('31843','52346'),'192703':('66960','75589')}
cases.update({'129617': ('34433', '60970'), '85999': ('16150', '71229'), '84218': ('15495', '36184'), '84330': ('51568', '89480')})

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width in [390,1440,2048]:
  for actor,(f1,f2) in cases.items():
   page=b.new_page(viewport={'width':width,'height':900})
   errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url))
   page.route('https://**/*',lambda r:r.abort())
   page.goto(url+'#film/'+f1)
   assert not any('/actor-profiles/' in u for u in requests)
   page.locator('[data-actor="'+actor+'"]').click()
   expect(page.locator('[data-actor-favorite]')).to_have_attribute('data-actor-favorite',actor)
   assert '?from='+f1 in page.url
   assert page.locator('.actor-credit').count()>=(8 if actor=='427719' else 10)
   portrait=page.locator('.actor-portrait img').get_attribute('src')
   role1=page.locator('.actor-character-photo img').get_attribute('src')
   expect(page.locator('.detail-top .back')).to_have_attribute('data-film',f1)
   page.locator('[data-actor-favorite]').click()
   expect(page.locator('[data-actor-favorite]')).to_have_attribute('aria-pressed','true')
   page.goto(url+'#film/'+f2)
   page.locator('[data-actor="'+actor+'"]').click()
   expect(page.locator('[data-actor-favorite]')).to_have_attribute('aria-pressed','true')
   assert '?from='+f2 in page.url
   assert page.locator('.actor-portrait img').get_attribute('src')==portrait
   assert page.locator('.actor-character-photo img').get_attribute('src')!=role1
   expect(page.locator('.detail-top .back')).to_have_attribute('data-film',f2)
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   assert not errors,errors
   page.close()
 b.close()
server.shutdown()
print('Thirty-four real profiles × three widths: contextual source, same favorite and portrait, lazy fetch, no overflow PASS')
