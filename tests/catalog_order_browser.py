from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,socket,subprocess,time,urllib.request
root=Path(__file__).resolve().parents[1]
with socket.socket() as s:
    s.bind(('127.0.0.1',0));port=s.getsockname()[1]
url=f'http://127.0.0.1:{port}/'
proc=subprocess.Popen(['python','-m','http.server',str(port),'--bind','127.0.0.1'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for _ in range(50):
        try: urllib.request.urlopen(url,timeout=1).close();break
        except OSError:time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for width in [390,1440]:
            context=browser.new_context(viewport={'width':width,'height':800},service_workers='block')
            context.route('https://**',lambda route:route.abort())
            page=context.new_page();page.goto(url)
            expect(page.locator('#grid .card-title').first).to_have_text('Доктор Икс: Эпоха белой мафии')
            expected=['91309','64231','18630','46570','86342']
            assert page.locator('#grid .card-title').evaluate_all('(els)=>els.slice(0,5).map(e=>e.dataset.film)')==expected
            page.locator('#search').fill('Хороший партнёр 2')
            expect(page.locator('#grid .card-title')).to_have_count(1)
            expect(page.locator('#grid .card-title').first).to_have_text('Хороший партнёр 2')
            context.close()
        browser.close()
        print('Default catalogue: newest IDs lead on desktop and phone; search preserved.')
finally:
    proc.terminate();proc.wait(timeout=10)
