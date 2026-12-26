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
cases=[
 ('36718','243064','Киль О Доль',True),
 ('37455','243064','Тон Хэ Бом',True),
 ('42529','243064','Ко Чхон Мён',True),
 ('52863','243064','Ли Дон Сик в юности',True),
 ('70384','243064','Чан Гон У',True),
 ('86342','84350','Мун До Хёк',True),
 ('81891','84350','Юн Джи У',True),
 ('3704','84455','Чхон Юн Джэ',True),
 ('89784','85819','Пак Ён Гван',True),
 ('46325','84223','Ли Син Ун',True),
 ('9435366','115254','Мин Чхон Сан',False),
 ('45540','84215','Новый повар',False),
 ('33840','170053','Ли Гван Иль',False),
 ('7139','86017','Кан Ын Хи',True),
 ('7139','83498','Эдвард Со',True),
 ('91455','84382','Кан И Джи',True),
 ('86242','84382','Юн И Ран',True),
 ('9615173','84910','Чан',True),
 ('9586047','84215','Со Бок',True),
 ('64232','86017','Пан Джи Ым',True),
 ('78878','86017','Чу Ын Хо',True),
 ('89805','86017','Сара Ким',True),
 ('36183','123441','Отец Ми Со в молодости',True),
 ('65502','140687','Чон Джэ Джун',True),
 ('80054','149057','Мо Ын',True),
 ('42756','82137','Чха Сан У',True),
 ('79124','82137','Джун Хо',True),
 ('67633','88492','Хон Хэ Ин',True),
 ('65508','83273','Кан Хан На',True),
 ('38716','184074','Ким Чжин Мён',True),
 ('42529','184074','Чжи Хён Джун',True),
 ('52959','184074','Син Сан',True),
 ('56626','184074','Контрол Z',True),
 ('62248','376615','Разносчик спиртного',True),
 ('64232','376615','Кан Мин Ги / Чхон Ун',True),
 ('86721','107803','Чхве Ён Хо',True),
 ('89678','242910','Прокурор',True),
 ('70384','274055','Продюсер',True),
 ('70384','91416','Сон Джэ Соб',True),
 ('7139','84905','Со Джун',True),
 ('78050','84905','Чон Хван Со',True),
 ('87661','84905','Ким Сан Сик',True),
 ('86342','82140','Пэк Сон Гю',True),('3704','119779','Начальник отдела Ю',False),('50469','119779','Чон Ду Ман',False),('18628','113465','Ю Чон Хун',True),('64033','113465','Чхве Чхан Хи',False),('64232','88493','Ли Сан А',True),('9586047','87238','Мин Ги Хон',True),('8634','82123','Ким Ён Хо',True),('34433','218222','Перспективный бейсболист',True),('50469','218222','Чу Сок Хун',True),('89678','218222','Наёмный убийца',True),('86721','225085','Чха У Сок',True),('56089','237161','О Гён Сок',True),('80054','237161','Ли Сон Джэ',True),('85359','157968','Кан Мок Чу',True),('90035','157968','Криста',True),('18628','182901','Хо Джун Джэ в юности',True),('26157','187851','Пак Со Ён',False),('55452','187851','Юн Су Хён',True),('84807','100667','Ан Ё Хан',True),('18853','115916','Чхве Ю На',True),('32213','115916','Мин Со Ён',True),('62455','104928','Чин Ю Хи',True),('45540','125252','О Су А',True),('9615173','253834','Ку Джа Юн',False),('64231','376614','Нам Хэ И',True),('47199','335308','Нам Он Джо',True),('9435366','335308','Школьница №1',False),('3350','84697','Ким Мун Хо',True),('3525','82880','Хан Джэ Хи',True),('3525','85255','Со Ын Ги',True),('34433','115998','Продавец детских товаров',False),('36183','115998','Сотрудница агентства',False),('89480','115998','Пан Сун Хи',True),('3199','84310','Чха Ги Джун',True),('3199','83499','Хан Чхэ Ён',True),('15495','83496','Чон Ён Джа',False),('32213','83496','Ко Ын Сук',True),('48104','83496','Кан Сун Док',True),('62455','83496','Госпожа Но',True),('64231','83496','Чон Ён Сун',True),('65508','83496','Со Ын Джа',True),('77145','83496','Чон Гым Хи',True),('91455','83496','Ли Гён Сим',True),('89678','81262','Кан Хо И',True),('89678','55572','Ччон',True),('46325','81278','Тон Бэк',True),('49255','82262','Пак Чин Гём',True),('77943','55571','Лим Сан',True),('79124','55571','Муж Но Ин Джи',False),('18628','85853','Хо Джун Джэ / Ким Дам Рён',True),('90035','85855','Совешу',True),('18630','86011','Ван Ук',True),('23936','84691','Девушка из пары',False),('60970','84691','О Хан Бёль',True),('58028','115715','Чон И Хён',True),('65502','115716','Пак Ён Джин',True),('3704','123448','Недисциплинированная школьница',False),('15495','123448','Ким Ён Джин',False),('18630','160639','Бывший парень Ко Ха Джин',False),('37455','157173','Ю Чхан',True),('46570','242396','Чха Хён Су',True),('46570','216142','Ли Ын Ю',True),('57415','130090','Юн Джи У',True),('62248','182576','Чан Ук',True),('74399','182660','Пак Чхун Соп',True),('75084','160639','Рю Сон Джэ',True),('77943','182660','Директор Чхве',True),('9530254','216142','Мён Хи',False)]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width in [390,1440]:
  for film,actor,role,photo in cases:
   p=b.new_page(viewport={'width':width,'height':900})
   p.route('https://**/*',lambda r:r.abort())
   p.goto(url+'#film/'+film)
   link=p.locator('[data-actor="'+actor+'"]')
   expect(link).to_have_count(1)
   link.click()
   expect(p.locator('[data-actor-favorite]')).to_have_attribute('data-actor-favorite',actor)
   expect(p.locator('.actor-summary .fact-row')).to_contain_text(role)
   expect(p.locator('.actor-character-photo')).to_have_count(1 if photo else 0)
   expect(p.locator('.actor-portrait')).to_have_count(1)
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   expect(p.locator('.detail-top .back')).to_have_attribute('data-film',film)
   p.locator('.detail-top .back').click();assert '#film/'+film in p.url
   p.close()
 b.close()
server.shutdown()
print('Fifteen supplemental exact roles × two widths; missing images remain absent, source context and back verified PASS')
