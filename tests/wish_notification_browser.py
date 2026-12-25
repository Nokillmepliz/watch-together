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
      event("old","g_102",{"type":"wish","text":"Historical wish"}),
      completion("old-result","old",old),
      completion("old-duplicate","old",later),
      event("new","g_102",{"type":"wish","text":"New wish"}),
      completion("recent-result","new"),
      event("pending","g_102",{"type":"wish","text":"Pending wish"}),
      event("feedback1","g_102",{"type":"feedback","text":"Open feedback"}),
      event("feedback2","g_101",{"type":"feedback","text":"Closed feedback"}),
      event("done-feedback","g_101",{"type":"feedback-answer","id":"feedback2","text":"Done","status":"done"},old)]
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
        counts(page,1,0) # default local demo
        page.locator("#wish-text").fill("Guest suggestion")
        page.locator("#wish-form button[type=submit]").click()
        counts(page,2,0)
        login(page);expect(page.locator("#desktop-profile-name")).to_have_text("Visitor")
        counts(page,1,2)
        done=page.locator('[data-wish-filter="done"]')
        assert done.evaluate("el=>getComputedStyle(el).color")=="rgb(130, 195, 160)"
        inactive_bg=done.evaluate("el=>getComputedStyle(el).backgroundColor")
        done.click()
        expect(done).to_have_attribute("aria-pressed","true")
        assert inactive_bg!=done.evaluate("el=>getComputedStyle(el).backgroundColor")
        page.get_by_role("button",name="Обратная связь",exact=True).click()
        counts(page,1,1)
        # Shared local submission updates both counts.
        page.locator("#wish-text").fill("Another feedback")
        page.locator("#wish-form button[type=submit]").click()
        counts(page,2,1)
        recent_feedback=next(r[0] for r in rows[1:] if json.loads(r[3]).get("text")=="Another feedback")
        rows.append(event("feedback-done-new","g_101",{"type":"feedback-answer","id":recent_feedback,"text":"Closed","status":"done"},later))
        mark_poll(page);counts(page,1,2)
        # There is one completion notification from historical migration + one feedback answer.
        page.get_by_role("button",name="Фильмотека").click()
        page.locator("#notification-bell").click()
        expect(page.locator(".notification-item.wish-done")).to_have_count(1)
        expect(page.locator(".notification-item.wish-done")).to_contain_text("Необычный адвокат У Ён У")
        page.locator(".notification-item.wish-done").click()
        expect(page.locator('[data-wish-category="film"]')).to_have_attribute("aria-pressed","true")
        expect(page.locator('[data-wish-filter="done"]')).to_have_attribute("aria-pressed","true")
        counts(page,1,2)
        result=page.locator('[data-wish-id="new"] [data-current-wish-result]')
        expect(result).to_be_focused()
        expect(result.locator('a[href="#film/62357"]')).to_be_visible()
        expect(result.locator('a[href="#film/16150"]')).to_be_visible()
        expect(page.locator("#notification-count")).to_have_text("1")
        assert any(json.loads(r[3]).get("type")=="notification-read" and json.loads(r[3]).get("id")=="recent-result" for r in rows[1:])
        page.reload();expect(page.locator("#desktop-profile-name")).to_have_text("Visitor")
        page.locator("#notification-bell").click();expect(page.locator(".notification-item.wish-done")).to_have_count(0)
        page.locator("#notification-bell").click()
        # Duplicate completion after read must not create another alert.
        rows.append(completion("duplicate-after-read","new",later))
        mark_poll(page)
        expect(page.locator("#notification-count")).to_have_text("1")
        # A true reopen and second completion has a new event identity.
        rows.append(event("reopen","g_101",{"type":"wish-state","id":"new","state":"pending"},later))
        mark_poll(page);counts(page,2,1)
        rows.append(completion("second-result","new",later))
        mark_poll(page);counts(page,1,2)
        expect(page.locator("#notification-count")).to_have_text("2")
        page.locator("#notification-bell").click()
        expect(page.locator(".notification-item.wish-done")).to_have_count(1)
        page.locator(".notification-item.wish-done").click()
        expect(result).to_be_focused();expect(page.locator("#notification-count")).to_have_text("1")
        # Other participant does not get this film's result.
        owner=fresh("101",390);login(owner);expect(owner.locator("#desktop-profile-name")).to_have_text("Owner")
        owner.locator("#notification-bell").click();expect(owner.locator(".notification-item.wish-done")).to_have_count(0)
        assert not errors,errors
        print("Guest/shared counters, green inactive/active, feedback polling, migrated completion, durable read, reopen, author-only: PASS")
        browser.close()
finally:
    proc.terminate();proc.wait(timeout=10)
