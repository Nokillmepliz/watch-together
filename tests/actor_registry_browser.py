"""Integration against a temporary synthetic directory, never publish fixture data."""
import os,tempfile,shutil,json,threading,subprocess
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='actor-registry-test-') as tmp:
    root=Path(tmp)
    for p in ROOT.iterdir():
        if p.is_file():shutil.copyfile(p, root/p.name)
    (root/'actor-profiles').mkdir()
    # Synthetic person/work memberships in two real navigation targets solely to test UI.
    person={'id':'99999999999','name':'Тестовый актёр','original':'Synthetic actor','country':'Южная Корея','job':'Актёр','portrait':'https://static.tvmaze.com/test-portrait.jpg','credits':[
      {'key':'tvmaze:48104','provider':'tvmaze','id':'48104','title':'It’s Okay to Not Be Okay','kind':'series','year':2020,'role':'Role A','roleKind':'main','url':'https://www.tvmaze.com/shows/48104/its-okay-to-not-be-okay'},
      {'key':'tvmaze:61812','provider':'tvmaze','id':'61812','title':'Eve','kind':'series','year':2022,'role':'Role B','roleKind':'main','url':'https://www.tvmaze.com/shows/61812/eve'}]}
    directory=[{k:person[k] for k in ['id','name','original']}|{'workKeys':['tvmaze:48104','tvmaze:61812'],'profileVersion':'test'}]
    members={f:[{'name':person['name'],'actorId':person['id'],'role':role,'rolePhoto':f'https://static.tvmaze.com/test-role-{role}.jpg'}] for f,role in [('48104','A'),('61812','B')]}
    (root/'actor-index.js').write_text('export const actorDirectory='+json.dumps(directory)+';export const actorCatalogMembers='+json.dumps(members)+';export const actorWorkAliases={};')
    (root/'actor-profiles/99999999999.js').write_text('export default '+json.dumps(person)+';')
    class Handler(SimpleHTTPRequestHandler):
      def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(root),**kwargs)
      def log_message(self,*args):pass
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url='http://127.0.0.1:'+str(server.server_port)+'/'
    with sync_playwright() as pw:
      browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
      for width in [390,2048]:
        page=browser.new_page(viewport={'width':width,'height':900})
        requests=[];page.on('request',lambda r:requests.append(r.url))
        page.route('https://**/*',lambda r:r.abort())
        page.goto(url+'#film/48104')
        assert not any('/actor-profiles/' in u for u in requests)
        page.locator('[data-actor="99999999999"]').click()
        expect(page.locator('.actor-summary h1')).to_have_text(person['name'])
        assert '#actor/99999999999?from=48104' in page.url
        expect(page.locator('.actor-character-photo img')).to_have_attribute('src','https://static.tvmaze.com/test-role-A.jpg')
        expect(page.locator('.detail-top .back')).to_have_attribute('data-film','48104')
        page.locator('[data-actor-favorite]').click()
        expect(page.locator('[data-actor-favorite]')).to_have_attribute('aria-pressed','true')
        page.goto(url+'#film/61812')
        page.locator('[data-actor="99999999999"]').click()
        expect(page.locator('.actor-summary h1')).to_have_text(person['name'])
        expect(page.locator('.actor-character-photo img')).to_have_attribute('src','https://static.tvmaze.com/test-role-B.jpg')
        expect(page.locator('.detail-top .back')).to_have_attribute('data-film','61812')
        expect(page.locator('[data-actor-favorite]')).to_have_attribute('aria-pressed','true')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.close()
      browser.close()
    server.shutdown()
print('Lazy actor registry: context photo/back route, one favorite, desktop/mobile, no catalog prefetch PASS')
