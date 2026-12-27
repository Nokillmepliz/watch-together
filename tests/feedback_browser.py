"""E2E with mocked Google OAuth, Picker and Sheets (no live user records)."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from urllib.parse import unquote
from PIL import Image,ImageDraw
import base64,io,json,os,random,subprocess,socket,time,urllib.request,re

root=Path(__file__).resolve().parents[1]
with socket.socket() as sock:
    sock.bind(("127.0.0.1",0));port=sock.getsockname()[1]
url=f"http://127.0.0.1:{port}/"
proc=subprocess.Popen(["python","-m","http.server",str(port),"--bind","127.0.0.1"],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)

def png_bytes(size=(300,120),noisy=False):
    if noisy:
        rng=random.Random(44)
        im=Image.frombytes("RGB",size,rng.randbytes(size[0]*size[1]*3))
    else:
        im=Image.new("RGB",size,"#20232c")
        ImageDraw.Draw(im).text((20,40),"Synthetic screenshot",fill="white")
    buf=io.BytesIO();im.save(buf,format="PNG");return buf.getvalue()

png=png_bytes()
large=png_bytes((1500,1000),True)
assert len(large)>1024*1024
mock="""
window.gapi={load:(_,opts)=>opts.callback()};
window.google={accounts:{oauth2:{
 hasGrantedAllScopes:()=>true,
 initTokenClient:({callback})=>({requestAccessToken:()=>setTimeout(()=>callback({access_token:'synthetic-token',expires_in:3600}),20)})
}},picker:{
 ViewId:{SPREADSHEETS:'sheet'}, Action:{PICKED:'picked',CANCEL:'cancel'},
 DocsView:class{setMimeTypes(){}},PickerBuilder:class {
 addView(){return this} setDeveloperKey(){return this}setAppId(){return this}setOAuthToken(){return this}setCallback(cb){this.cb=cb;return this}build(){return this}
 setVisible(v){if(v){const btn=document.createElement('button');btn.id='mock-picker';btn.textContent='Select';btn.style='position:fixed;top:10%;left:10%;z-index:999999;background:white;color:black';btn.onclick=()=>{btn.remove();this.cb({action:'picked',docs:[{id:'synthetic-sheet'}]})};document.body.append(btn)}}
 }
}};
"""
stamp="2026-12-25T13:00:00Z"
def event(id,actor,action):
    return [id,actor,stamp,json.dumps(action,ensure_ascii=False)]
rows=[["watch-together-v1","actor","time","event"],
      event("j1","g_101",{"type":"join","name":"Owner"}),
      event("j2","g_102",{"type":"join","name":"Friend"}),
      event("legacy","g_102",{"type":"feedback","text":"Legacy feedback"}),
      event("owner-ticket","g_101",{"type":"feedback","text":"Owner-only feedback"}),
      event("wish","g_102",{"type":"wish","text":"Wish film"})]
attachments=[["watch-together-attachment-v1","chunk","base64"]]
image_reads=[]
calls=[]
fail_upload=False
def sheet(route):
    global fail_upload
    req=route.request;u=unquote(req.url);calls.append((req.method,u))
    if req.method=="POST":
        vals=req.post_data_json["values"]
        if "FeedbackAttachments" in u:
            if fail_upload:
                fail_upload=False;route.fulfill(status=404,json={"error":"synthetic"});return
            start=len(attachments)+1;attachments.extend(vals)
            route.fulfill(json={"updates":{"updatedRange":f"FeedbackAttachments!A{start}:C{len(attachments)}","updatedRows":len(vals)}})
        else:
            assert "WatchTogether" in u;rows.extend(vals);route.fulfill(json={})
    elif "WatchTogether" in u:route.fulfill(json={"values":rows})
    elif "FeedbackAttachments" in u:
        m=re.search(r"!A(\d+):C(\d+)",u);assert m,u;start,end=map(int,m.groups())
        image_reads.append((start,end));route.fulfill(json={"values":attachments[start-1:end]})
    else:route.fulfill(json={"values":[]})
def make_ref(id,name,content):
    text=base64.b64encode(content).decode()
    start=len(attachments)+1
    chunks=[[id,i,text[pos:pos+30000]] for i,pos in enumerate(range(0,len(text),30000))]
    attachments.extend(chunks)
    return {"id":id,"name":name,"mime":"image/png","size":len(content),"start":start,"count":len(chunks)}

try:
    for _ in range(50):
        try:urllib.request.urlopen(url,timeout=1).close();break
        except OSError:time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
        errors=[]
        def fresh(actor="102",width=1280):
            context=browser.new_context(viewport={"width":width,"height":800},service_workers="block")
            context.add_init_script(mock);context.route("https://openidconnect.googleapis.com/**",lambda r:r.fulfill(json={"sub":actor}))
            context.route("https://sheets.googleapis.com/**",sheet)
            page=context.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(url);expect(page.locator("#desktop-profile-name")).to_have_text("Гость")
            return page
        def login(page):
            page.locator("#mobile-profile-toggle").click();page.locator("#mobile-drive-button").click()
            expect(page.locator("[data-drive-connect]")).to_be_enabled()
            page.locator("[data-drive-connect]").click();page.locator("#mock-picker").click()
        def feedback(page):
            page.get_by_role("button",name="Пожелания").click()
            page.get_by_role("button",name="Обратная связь",exact=True).click()
        page=fresh()
        feedback(page)
        expect(page.locator("[data-feedback-select]")).to_have_count(0)
        expect(page.locator("#notification-wrap")).to_be_hidden()
        login(page);expect(page.locator("#desktop-profile-name")).to_have_text("Friend")
        feedback(page)
        expect(page.locator("#wish-list")).to_contain_text("Legacy feedback")
        expect(page.locator("#wish-list")).not_to_contain_text("Owner-only feedback")
        expect(page.locator("#wish-list")).not_to_contain_text("Wish film")
        page.locator("#feedback-subject").fill("Screenshot test")
        page.locator("#wish-text").fill("Please look at the screenshot.")
        page.locator('[data-feedback-select="new"]').set_input_files([
            {"name":"screen.png","mimeType":"image/png","buffer":png},
            {"name":"large.png","mimeType":"image/png","buffer":large}])
        expect(page.locator('[data-feedback-files="new"]')).to_contain_text("screen.png")
        expect(page.locator('[data-feedback-files="new"]')).to_contain_text("large.webp",timeout=20000)
        expect(page.locator('[data-feedback-files="new"]')).to_contain_text("Уменьшено")
        # Preview before sending, close, then exercise a retry after failing storage.
        page.locator('[data-feedback-draft-id="new"][data-feedback-preview="1"]').click()
        expect(page.locator("#feedback-image-view img")).to_be_visible()
        assert page.locator("#feedback-image-view img").evaluate("img=>img.complete&&img.naturalWidth>0")
        page.locator("#modal [data-close]").first.click()
        fail_upload=True
        page.locator("#wish-form button[type=submit]").click()
        expect(page.locator("#toast")).to_contain_text("Хранилище вложений недоступно")
        expect(page.locator("#wish-text")).to_have_value("Please look at the screenshot.")
        page.locator("#wish-form button[type=submit]").click()
        expect(page.locator(".wish-item").filter(has_text="Screenshot test")).to_be_visible(timeout=20000)
        ticket_row=next(r for r in rows[1:] if json.loads(r[3]).get("subject")=="Screenshot test")
        ticket=ticket_row[0];body=json.loads(ticket_row[3]);assert body["type"]=="feedback" and len(body["attachments"])==2
        assert all(a["size"]<=1024*1024 for a in body["attachments"])
        assert "data:image" not in ticket_row[3]
        card=page.locator(f'[data-wish-id="{ticket}"]')
        assert len(image_reads)==0
        card.locator('[data-feedback-open]').first.click()
        expect(page.locator("#feedback-image-view img")).to_be_visible()
        assert page.locator("#feedback-image-view img").evaluate("img=>img.complete&&img.naturalWidth>0")
        page.locator("#modal [data-close]").first.click()
        assert len(image_reads)==1
        # Simulate the assistant connector's append, without real account or data.
        ref=make_ref("assistant-image","markup.png",png)
        rows.append(event("answer1","g_101",{"type":"feedback-answer","id":ticket,"text":"Preview before publishing","status":"needs_info","attachments":[ref],"link":"https://example.test/preview"}))
        page.get_by_role("button",name="Фильмотека").click()
        page.reload();expect(page.locator("#notification-count")).to_have_text("1")
        assert len(image_reads)==1
        page.locator("#notification-bell").click()
        expect(page.locator(".notification-item.feedback")).to_contain_text("Ответ на обращение")
        page.locator(".notification-item.feedback").click()
        expect(page.locator('[data-feedback-message="answer1"]')).to_be_visible()
        expect(page.locator("#notification-count")).to_be_hidden()
        assert any(json.loads(r[3]).get("type")=="notification-read" and json.loads(r[3]).get("id")=="answer1" for r in rows[1:])
        expect(page.locator('[data-feedback-message="answer1"]')).to_contain_text("Preview before publishing")
        page.locator('[data-feedback-message="answer1"] [data-feedback-open]').click()
        expect(page.locator("#feedback-image-view img")).to_be_visible()
        page.locator("#modal [data-close]").first.click()
        reply=page.locator(f'[data-feedback-reply="{ticket}"]')
        reply.locator('[data-feedback-select]').set_input_files({"name":"extra.png","mimeType":"image/png","buffer":png})
        expect(reply.locator('[data-feedback-files]')).to_contain_text("extra.png")
        reply.locator("button[type=submit]").click()
        # screenshot-only reply accepted and draft retained correctly until saved
        expect(page.locator(f'[data-wish-id="{ticket}"] .feedback-message').nth(1)).to_contain_text("extra.png")
        assert any(json.loads(r[3]).get("type")=="feedback-reply" and len(json.loads(r[3]).get("attachments",[]))==1 for r in rows[1:])
        rows.append(event("answer2","g_101",{"type":"feedback-answer","id":ticket,"text":"Done","status":"done","link":"https://example.test/done"}))
        page.locator("[data-refresh]").click()
        expect(page.locator("#notification-count")).to_have_text("1")
        page.locator("#notification-bell").click();page.locator(".notification-item.feedback").click()
        expect(page.locator(f'[data-wish-id="{ticket}"] .pill')).to_have_text("Выполнено")
        expect(page.locator("#notification-count")).to_be_hidden()
        page.locator(f'[data-feedback-reply="{ticket}"] textarea').fill("Please check again")
        page.locator(f'[data-feedback-reply="{ticket}"] button[type=submit]').click()
        expect(page.locator(f'[data-wish-id="{ticket}"] .pill')).to_have_text("Новое")
        page.reload();expect(page.locator("#desktop-profile-name")).to_have_text("Friend")
        expect(page.locator("#notification-count")).to_be_hidden()
        feedback(page)
        expect(page.locator(f'[data-wish-id="{ticket}"]')).to_contain_text("Please check again")
        assert not page.evaluate("JSON.stringify(localStorage).includes('Screenshot test')")
        owner=fresh("101",390);login(owner);expect(owner.locator("#desktop-profile-name")).to_have_text("Owner")
        feedback(owner)
        expect(owner.locator("#wish-list")).to_contain_text("Owner-only feedback")
        expect(owner.locator(f'[data-wish-id="{ticket}"]')).to_be_visible()
        expect(owner.locator(f'[data-feedback-reply="{ticket}"]')).to_have_count(0)
        expect(owner.locator("#notification-count")).to_be_hidden()
        assert owner.locator("body").evaluate("el=>el.scrollWidth<=innerWidth+2")
        page.locator("#mobile-profile-toggle").click();page.locator("#mobile-logout").click()
        expect(page.locator("#desktop-profile-name")).to_have_text("Гость")
        expect(page.locator('[data-feedback-open]')).to_have_count(0)
        assert not errors,errors
        print("Guest privacy, upload/compression/preview, retry, assistant image, unread, thread reply/reopen, restore, mobile: PASS")
        browser.close()
finally:
    proc.terminate();proc.wait(timeout=10)
