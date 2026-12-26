"""Personal actor favourite UI using only synthetic Google accounts and sheet rows."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import json, os, socket, subprocess, time, urllib.request

root = Path(__file__).resolve().parents[1]
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
url = f"http://127.0.0.1:{port}/"
proc = subprocess.Popen(["python", "-m", "http.server", str(port), "--bind", "127.0.0.1"], cwd=root,
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
mock = """
window.oauthCalls = 0;
window.pickerCalls = 0;
window.gapi = {load:(_,opts)=>opts.callback()};
window.google = {
 accounts:{oauth2:{
  hasGrantedAllScopes:()=>true,
  initTokenClient:({callback})=>({requestAccessToken:()=>{
   window.oauthCalls++;
   setTimeout(()=>callback({access_token:'synthetic-token',expires_in:3600}),30);
  }})
 }},
 picker:{
  ViewId:{SPREADSHEETS:'sheet'}, Action:{PICKED:'picked',CANCEL:'cancel'},
  DocsView:class{setMimeTypes(){}},
  PickerBuilder: class {
   addView(){return this} setDeveloperKey(){return this} setAppId(){return this} setOAuthToken(){return this}
   setCallback(cb){this.cb=cb;return this} build(){return this}
   setVisible(visible){
    if(!visible){document.querySelector('#mock-picker')?.remove();return}
    window.pickerCalls++;
    const div=document.createElement('div');div.id='mock-picker';
    div.style='position:fixed;inset:10%;z-index:999999;background:white;color:black;padding:30px';
    div.innerHTML='<button id="pick-sheet">Watch Together · Select</button><button id="cancel-picker">Cancel</button>';
    div.querySelector('#pick-sheet').onclick=()=>{div.remove();this.cb({action:'picked',docs:[{id:'synthetic-sheet'}]})};
    div.querySelector('#cancel-picker').onclick=()=>{div.remove();this.cb({action:'cancel'})};
    document.body.append(div);
   }
  }
 }
};
"""

rows=[["watch-together-v1","actor","time","event"],
      ["join1","g_101","2026-12-22T12:00:00Z",json.dumps({"type":"join","name":"Owner"})],
      ["join2","g_102","2026-12-22T12:00:00Z",json.dumps({"type":"join","name":"Friend"})]]
posts=[]
def sheet(route):
    req=route.request
    if req.method=="POST":
        values=req.post_data_json["values"]
        posts.extend(values);rows.extend(values);route.fulfill(json={})
    elif "WatchTogether" in req.url:route.fulfill(json={"values":rows})
    else:route.fulfill(json={"values":[]})
try:
    for _ in range(50):
        try:urllib.request.urlopen(url,timeout=1).close();break
        except OSError:time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
        errors=[]
        def fresh(actor="102",width=1440):
            context=browser.new_context(viewport={"width":width,"height":920},service_workers="block")
            context.add_init_script(mock)
            context.route("https://**",lambda r:r.abort())
            context.route("https://openidconnect.googleapis.com/**",lambda r:r.fulfill(json={"sub":actor}))
            context.route("https://sheets.googleapis.com/**",sheet)
            page=context.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(url+"#actor/81987")
            return page

        def visit(page,actor):
            page.goto(url+"#actor/"+actor)
            expect(page.locator("[data-actor-favorite]")).to_have_attribute("data-actor-favorite",actor)
        def heart(page):return page.locator("[data-actor-favorite]")
        def credit(page,key):return page.locator('[data-credit-favorites="'+key+'"]')
        def check_count(page,key,count):
            cast=credit(page,key)
            expect(cast.locator(':scope > .actor-credit-cast-list > .actor-credit-cast-person .actor-favorite-mark')).to_have_count(count)
            if count:expect(cast.locator('.actor-credit-cast-count > span:last-child')).to_have_text('1 любимый актёр' if count==1 else f'{count} любимых актёра')
            else:expect(cast.locator('.actor-credit-cast-count')).to_have_count(0)
        def connect(page,name):
            page.locator("#mobile-profile-toggle").click()
            page.locator("#mobile-drive-button").click()
            expect(page.locator("[data-drive-connect]")).to_be_enabled()
            page.locator("[data-drive-connect]").click()
            page.locator("#pick-sheet").click()
            expect(page.locator("#desktop-profile-name")).to_have_text(name)
            expect(page.locator("#modal")).to_be_hidden()
        page=fresh("101")
        expect(page.locator("#desktop-profile-name")).to_have_text("Гость")
        expect(heart(page)).to_have_attribute("aria-pressed","false")
        heart(page).click();expect(heart(page)).to_have_attribute("aria-pressed","true")
        assert heart(page).evaluate("(b)=>getComputedStyle(b).color")=="rgb(243, 90, 112)"
        check_count(page,"tvmaze:61812",1)
        expect(credit(page,"tvmaze:61812")).to_contain_text("Со Е Джи")
        visit(page,"113858");heart(page).click()
        check_count(page,"tvmaze:61812",2)
        check_count(page,"tvmaze:28689",2)
        expect(credit(page,"tvmaze:28689")).to_contain_text("не обязательно в одном эпизоде")
        assert len(posts)==0
        page.goto(url+"#film/61812")
        expect(page.locator(".favorite-cast-count > span:last-child")).to_have_text("2 любимых актёра")
        expect(page.locator('[data-actor="81987"] .actor-favorite-mark')).to_have_count(1)
        expect(page.locator('[data-actor="113858"] .actor-favorite-mark')).to_have_count(1)
        expect(page.locator('[data-actor="107469"] .actor-favorite-mark')).to_have_count(0)
        expect(page.locator("[data-actor-favorite]")).to_have_count(0)
        page.goto(url+"#film/48104")
        expect(page.locator(".favorite-cast-count > span:last-child")).to_have_text("1 любимый актёр")
        expect(page.locator("[data-actor='81987'] .actor-favorite-mark")).to_have_count(1)
        page.goto(url+"#film/65502")
        expect(page.locator(".favorite-cast-badge")).to_have_count(0)
        visit(page,"81987");page.reload();expect(heart(page)).to_have_attribute("aria-pressed","true")
        connect(page,"Owner")
        # No guest favourites imported on sign-in, same browser.
        expect(heart(page)).to_have_attribute("aria-pressed","false")
        check_count(page,"tvmaze:61812",0);assert len(posts)==0
        visit(page,"107469");heart(page).click()
        expect(heart(page)).to_have_attribute("aria-pressed","true")
        check_count(page,"tvmaze:61812",1)
        visit(page,"81987");expect(heart(page)).to_have_attribute("aria-pressed","false")
        expect(credit(page,"tvmaze:61812")).to_contain_text("Пак Пён Ын")
        heart(page).click();check_count(page,"tvmaze:61812",2)
        check_count(page,"tvmaze:28708",2)
        expect(credit(page,"tvmaze:28708")).to_contain_text("не обязательно в одном эпизоде")
        assert len(posts)==2
        page.reload();expect(heart(page)).to_have_attribute("aria-pressed","true")
        check_count(page,"tvmaze:61812",2);assert len(posts)==2
        # The second account doesn't see the owner's favourites.
        other=fresh("102",390);connect(other,"Friend")
        expect(heart(other)).to_have_attribute("aria-pressed","false")
        check_count(other,"tvmaze:61812",0)
        visit(other,"84623");heart(other).click();check_count(other,"tvmaze:61812",1)
        expect(credit(other,"tvmaze:61812")).to_contain_text("Ли Сан Ёп")
        expect(credit(other,"tvmaze:61812").locator(".actor-credit-cast-person",has_text="Пак Пён Ын").locator(".actor-favorite-mark")).to_have_count(0)
        assert other.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        other.goto(url+"#film/61812")
        expect(other.locator(".favorite-cast-count > span:last-child")).to_have_text("1 любимый актёр")
        expect(other.locator('[data-actor="84623"] .actor-favorite-mark')).to_have_count(1)
        expect(other.locator('[data-actor="81987"] .actor-favorite-mark')).to_have_count(0)
        # Another browser for the owner gets the owner's list from the Sheet.
        owner2=fresh("101",2560);connect(owner2,"Owner")
        expect(heart(owner2)).to_have_attribute("aria-pressed","true")
        check_count(owner2,"tvmaze:61812",2)
        expect(credit(owner2,"tvmaze:61812").locator(".actor-credit-cast-person",has_text="Ли Сан Ёп").locator(".actor-favorite-mark")).to_have_count(0)
        assert owner2.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        owner2.goto(url+"#film/9586047")
        expect(owner2.locator(".favorite-cast-count > span:last-child")).to_have_text("1 любимый актёр")
        expect(owner2.locator("[data-actor='107469'] .actor-favorite-mark")).to_have_count(1)
        # Toggle off in owner2, then restore in owner1; guest list unchanged.
        visit(owner2,"107469");heart(owner2).click();expect(heart(owner2)).to_have_attribute("aria-pressed","false")
        check_count(owner2,"tvmaze:61812",1)
        page.reload();check_count(page,"tvmaze:61812",1)
        assert page.evaluate("JSON.parse(localStorage.getItem('watch-together-guest-actor-favorites-v1'))")==["81987","113858"]
        page.locator("#mobile-profile-toggle").click();page.locator("#mobile-logout").click()
        expect(page.locator("#desktop-profile-name")).to_have_text("Гость")
        expect(heart(page)).to_have_attribute("aria-pressed","true");check_count(page,"tvmaze:61812",2)
        visit(page,"107469");expect(heart(page)).to_have_attribute("aria-pressed","false")
        # Switch accounts in the SAME browser after logout; guest/owner choices must remain separate.
        page.context.route("https://openidconnect.googleapis.com/**",lambda r:r.fulfill(json={"sub":"102"}))
        visit(page,"84623");connect(page,"Friend")
        expect(heart(page)).to_have_attribute("aria-pressed","true");check_count(page,"tvmaze:61812",1)
        expect(credit(page,"tvmaze:61812").locator(".actor-credit-cast-person",has_text="Со Е Джи").locator(".actor-favorite-mark")).to_have_count(0)
        assert page.evaluate("JSON.parse(localStorage.getItem('watch-together-guest-actor-favorites-v1'))")==["81987","113858"]
        # Four writes only, with explicit account and desired value.
        assert [(r[1],json.loads(r[3])) for r in posts]==[
            ("g_101",{"type":"actor-favorite","actorId":"107469","favorite":True}),
            ("g_101",{"type":"actor-favorite","actorId":"81987","favorite":True}),
            ("g_102",{"type":"actor-favorite","actorId":"84623","favorite":True}),
            ("g_101",{"type":"actor-favorite","actorId":"107469","favorite":False})]
        assert not errors,errors
        print("Actor favourites: guest local only, two accounts, tab restore and cross-browser sync, exact credits, anthology caveat, film badge, mobile/desktop: PASS")
        browser.close()
finally:
    proc.terminate();proc.wait(timeout=10)
