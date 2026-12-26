"""Real service worker + browser, synthetic public media endpoints only."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler,BaseHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
from PIL import Image
from io import BytesIO
from hashlib import sha256
from collections import Counter
import threading,os,json,functools
root=Path(__file__).resolve().parents[1]
def image_bytes(fmt):
 b=BytesIO();Image.new('RGB',(16,9),'#88aa66').save(b,fmt);return b.getvalue()
png=image_bytes('PNG');webp=image_bytes('WEBP')
calls=Counter();network={'blocked':False}
class Remote(BaseHTTPRequestHandler):
 def do_GET(self):
  calls[self.path]+=1
  if network['blocked']:self.send_error(503);return
  raw=b'not an image' if self.path=='/bad.png' else png
  self.send_response(200);self.send_header('Content-Type','image/png');self.send_header('Content-Length',str(len(raw)))
  self.send_header('Cache-Control','public,max-age=31536000')
  if self.path!='/opaque.png':self.send_header('Access-Control-Allow-Origin','*')
  self.end_headers();self.wfile.write(raw)
rem=ThreadingHTTPServer(('127.0.0.1',0),Remote);threading.Thread(target=rem.serve_forever,daemon=True).start()
remote=f'http://127.0.0.1:{rem.server_port}'
manifest={'local':{'1-still-1.webp':sha256(webp).hexdigest()[:16]},'remote':[remote+x for x in ['/thumb.png','/full.png','/bad.png','/opaque.png']]}
class Site(SimpleHTTPRequestHandler):
 def do_GET(self):
  path=self.path.split('?')[0].removeprefix('/watch-together')
  if not self.path.startswith('/watch-together/'):
   self.send_error(404);return
  if path=='/still-cache-manifest.js':raw=('self.WT_STILL_MANIFEST='+json.dumps(manifest)+';').encode();typ='text/javascript'
  elif path=='/assets/1-still-1.webp':raw=webp;typ='image/webp';calls[path]+=1
  elif path=='/cache-probe.html':raw=b'<html><body></body></html>';typ='text/html'
  else:
   self.path=self.path.removeprefix('/watch-together');return super().do_GET()
  self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Site,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
site=f'http://127.0.0.1:{server.server_port}/watch-together'
try:
 with sync_playwright() as p:
  for engine in ['chromium','firefox']:
   if engine=='firefox' and not os.path.exists(p.firefox.executable_path):
    print('Firefox executable unavailable; skipped');continue
   b=getattr(p,engine).launch(**({'executable_path':os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),'args':['--no-sandbox']} if engine=='chromium' else {}))
   ctx=b.new_context(service_workers='allow')
   page=ctx.new_page();page.goto(site+'/cache-probe.html')
   page.evaluate("navigator.serviceWorker.register('./poster-cache.js',{scope:'./',updateViaCache:'none'})")
   page.wait_for_function('navigator.serviceWorker.controller != null')
   assert page.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.scope)')==site+'/'
   def request(page,url):
    return page.evaluate("""url=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i.naturalWidth);i.onerror=()=>resolve(0);i.src=url;document.body.append(i)})""",url)
   def cached(page,url):
    return page.evaluate("""async u=>{const c=await caches.open('watch-together-public-stills-v1');return !!(await c.match(u))}""",url)
   before=calls.copy()
   assert request(page,remote+'/thumb.png')==16
   page.wait_for_function("""async u=>!!(await (await caches.open('watch-together-public-stills-v1')).match(u))""",arg=remote+'/thumb.png')
   assert not cached(page,remote+'/full.png') and calls['/full.png']==before['/full.png']
   assert request(page,remote+'/full.png')==16
   page.wait_for_function("""async u=>!!(await (await caches.open('watch-together-public-stills-v1')).match(u))""",arg=remote+'/full.png')
   local=site+'/assets/1-still-1.webp?still-rev='+manifest['local']['1-still-1.webp']
   assert request(page,site+'/assets/1-still-1.webp')==16
   page.wait_for_function("""async u=>!!(await (await caches.open('watch-together-public-stills-v1')).match(u))""",arg=local)
   assert request(page,remote+'/bad.png')==0
   assert request(page,remote+'/opaque.png')==16 # CORS rejection falls back to original no-cors fetch
   assert request(page,remote+'/not-allowed.png')==16
   page.wait_for_timeout(200)
   for suffix in ['/bad.png','/opaque.png','/not-allowed.png']:assert not cached(page,remote+suffix)
   # Exactly one request for each CORS media on cache miss; no eager full frame.
   assert calls['/thumb.png']==before['/thumb.png']+1 and calls['/full.png']==before['/full.png']+1
   counted=calls.copy();network['blocked']=True
   new=ctx.new_page();new.goto(site+'/cache-probe.html')
   assert request(new,remote+'/thumb.png')==16
   assert request(new,remote+'/full.png')==16
   assert calls['/thumb.png']==counted['/thumb.png'] and calls['/full.png']==counted['/full.png']
   assert request(new,site+'/assets/1-still-1.webp')==16 and calls['/assets/1-still-1.webp']==counted['/assets/1-still-1.webp']
   # The cache itself holds independently keyed bytes, with a successful decode.
   meta=new.evaluate("""async u=>{let r=await (await caches.open('watch-together-public-stills-v1')).match(u);return [r.headers.get('x-wt-still-at'),r.headers.get('x-wt-still-bytes'),(await r.blob()).size]}""",remote+'/thumb.png')
   assert int(meta[0])>0 and int(meta[1])==meta[2]==len(png)
   network['blocked']=False
   ctx.close();b.close()
   print(engine,'CORS/opaque/errors/local hash/lazy full/revisit/new tab/offline cached media PASS')
finally:server.shutdown();rem.shutdown()
