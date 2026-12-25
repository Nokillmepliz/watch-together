"""Google Picker + Sheets mocked, no live data. Counts, migration and durable result notification."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json,os,subprocess,socket,time,urllib.request

root=Path(__file__).resolve().parents[1]
with socket.socket() as sock:
    sock.bind(("127.0.0.1",0));port=sock.getsockname()[1]
url=f"http://127.0.0.1:{port}/"
proc=subprocess.Popen(["python","-m","http.server",str(port),"--bind","127.0.0.1"],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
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
old="2026-12-24T11:00:00Z";recent="2026-12-25T14:27:15Z";later="2026-12-25T15:00:00Z"
def event(id,actor,action,stamp=old):
    return [id,actor,stamp,json.dumps(action,ensure_ascii=False)]
def completion(id,ticket,stamp=recent):
    return event(id,"g_101",{"type":"wish-state","id":ticket,"state":"done","result":{"added":["62357"],"existing":["16150"]}},stamp)
rows=[["watch-together-v1","actor","time","event"],
      event("j1","g_101",{"type":"join","name":"Owner"}),
      event("j2","g_102",{"type":"join","name":"Visitor"}),
      event("owner","g_101",{"type":"wish","text":"Owner wish"}),
      event("friend","g_102",{"type":"wish","text":"Visitor wish"}),
      event("old-q","g_101",{"type":"wish-clarify","id":"friend","text":"Old clarification"}),
      completion("done1","friend"),
      event("old-read","g_102",{"type":"notification-read","id":"done1"},recent),
      event("feedback","g_102",{"type":"feedback","text":"Feedback only"})]
def sheet(route):
    req=route.request
    if req.method=="POST":
        assert "WatchTogether" in req.url
        rows.extend(req.post_data_json["values"]);route.fulfill(json={})
    elif "WatchTogether" in req.url:route.fulfill(json={"values":rows})
    else:route.fulfill(json={"values":[]})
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
        def counts(page,pending,done):
            expect(page.locator('[data-wish-filter="pending"]')).to_have_text(f"Ожидают ({pending})")
            expect(page.locator('[data-wish-filter="done"]')).to_have_text(f"Готово ({done})")
        def mark_poll(page):
            # Real Drive poller listens to visibility changes and schedules an
            # immediate visible refresh; test update without relying on 30s sleep.
            page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        page=fresh()
        page.get_by_role("button",name="Пожелания").click()
        expect(page.locator(".wish-followup-form")).to_have_count(0)
        login(page);expect(page.locator("#desktop-profile-name")).to_have_text("Visitor")
        expect(page.locator('[data-wish-id="owner"] .wish-followup-form')).to_have_count(0)
        page.locator('[data-wish-filter="done"]').click()
        old_card=page.locator('[data-wish-id="friend"]')
        expect(old_card.locator("[data-current-wish-result] a")).to_have_count(2)
        expect(old_card.locator(".wish-question")).to_contain_text("Old clarification")
        visitor_form=old_card.locator(".wish-followup-form")
        expect(visitor_form).to_be_visible()
        visitor_form.locator("textarea").fill("Visitor requests more")
        visitor_form.locator("button[type=submit]").click()
        expect(page.locator('[data-wish-filter="pending"]')).to_have_attribute("aria-pressed","true")
        counts(page,2,0)
        expect(old_card.locator(".wish-followup-message")).to_contain_text("Visitor requests more")
        expect(old_card.locator(".wish-result-history a")).to_have_count(2)
        expect(old_card.locator(".wish-question")).to_contain_text("Old clarification")
        expect(old_card.locator(".wish-reply-form")).to_have_count(0)
        expect(page.locator("#notification-count")).to_be_hidden()
        visitor_event=next(r for r in rows[1:] if json.loads(r[3]).get("text")=="Visitor requests more")
        assert json.loads(visitor_event[3])["type"]=="wish-followup" and visitor_event[1]=="g_102"
        # Admin can continue this other participant's pending wish. Preserve the visitor's message.
        owner=fresh("101",390);login(owner);expect(owner.locator("#desktop-profile-name")).to_have_text("Owner")
        owner.get_by_role("button",name="Пожелания").click()
        owner_form=owner.locator('[data-wish-id="friend"] .wish-followup-form')
        expect(owner_form).to_be_visible()
        owner_form.locator("textarea").fill("Owner also requests details")
        owner_form.locator("button[type=submit]").click()
        expect(owner.locator('[data-wish-id="friend"] .wish-followup-message')).to_have_count(2)
        admin_event=next(r for r in rows[1:] if json.loads(r[3]).get("text")=="Owner also requests details")
        assert admin_event[1]=="g_101" and json.loads(admin_event[3])["type"]=="wish-followup"
        mark_poll(page)
        expect(old_card.locator(".wish-followup-message")).to_have_count(2)
        rows.append(event("q2","g_101",{"type":"wish-clarify","id":"friend","text":"New question","followup":admin_event[0]},later))
        mark_poll(page)
        expect(page.locator("#notification-count")).to_have_text("1")
        expect(old_card.locator(".wish-reply-form")).to_have_count(1)
        expect(old_card.locator(".wish-question")).to_have_count(2)
        old_card.locator(".wish-reply-form textarea").fill("Yes")
        old_card.locator(".wish-reply-form button[type=submit]").click()
        expect(page.locator("#notification-count")).to_be_hidden()
        rows.append(event("done2","g_101",{"type":"wish-state","id":"friend","state":"done","result":{"added":["62357"],"existing":[]},"followup":admin_event[0]},later))
        mark_poll(page);counts(page,1,1)
        expect(page.locator("#notification-count")).to_have_text("1")
        page.locator("#notification-bell").click();page.locator(".notification-item.wish-done").click()
        expect(old_card.locator("[data-current-wish-result]")).to_be_focused()
        expect(old_card.locator(".wish-result-history a")).to_have_count(2)
        expect(old_card.locator("[data-current-wish-result] a")).to_have_count(1)
        expect(old_card.locator(".wish-followup-message")).to_have_count(2)
        expect(page.locator("#notification-count")).to_be_hidden()
        page.reload();expect(page.locator("#desktop-profile-name")).to_have_text("Visitor")
        expect(page.locator("#notification-count")).to_be_hidden()
        page.get_by_role("button",name="Пожелания").click()
        page.locator('[data-wish-filter="done"]').click()
        expect(old_card.locator(".wish-followup-message")).to_have_count(2)
        expect(old_card.locator(".wish-result-history a")).to_have_count(2)
        # Admin may reopen the completed wish again without changing old results.
        mark_poll(owner)
        owner.locator('[data-wish-filter="done"]').click()
        owner_form=owner.locator('[data-wish-id="friend"] .wish-followup-form')
        expect(owner_form).to_be_visible()
        owner_form.locator("textarea").fill("One more detail")
        owner_form.locator("button[type=submit]").click()
        expect(owner.locator('[data-wish-id="friend"] .wish-result-history')).to_have_count(2)
        expect(owner.locator('[data-wish-id="friend"] .wish-followup-message')).to_have_count(3)
        owner.get_by_role("button",name="Обратная связь",exact=True).click()
        expect(owner.locator(".wish-followup-form")).to_have_count(0)
        assert not errors,errors
        print("Guest/read-only guard, author/admin followup, prior results and clarification preserved, poll, fresh completion/read: PASS")
        browser.close()
finally:
    proc.terminate();proc.wait(timeout=10)
