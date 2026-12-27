"""Authenticated release history using only synthetic Google accounts and private sheet rows."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import json, os, socket, subprocess, time, urllib.request, re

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
   setTimeout(()=>callback({access_token:'synthetic-token',expires_in:window.mockExpirySeconds||3600}),30);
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
def attr(id,who,version,entries):
    rows.append([id,who,"2026-12-26T01:00:00Z",json.dumps({"type":"release-attribution","version":version,"initiators":[{"actorId":a,"label":l} for a,l in entries]})])
attr("release1","g_101","0.5.40",[("g_101","Участника А"),("g_102","Участника Б")])
attr("release2","g_101","0.5.39",[("g_102","Участника Б")])
attr("invalid","g_102","0.5.38",[("g_102","Неавторизованный")])
attr("withdraw","g_101","0.5.37",[])
posts=[]
permission=[True]
def sheet(route):
    req=route.request
    if not permission[0]:return route.fulfill(status=403,json={"error":"synthetic permission revoked"})
    if req.method=="POST":
        values=req.post_data_json["values"];posts.extend(values);rows.extend(values);route.fulfill(json={})
    elif "WatchTogether" in req.url:route.fulfill(json={"values":rows})
    else:route.fulfill(json={"values":[]})
try:
    for _ in range(50):
        try:urllib.request.urlopen(url,timeout=1).close();break
        except OSError:time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
        errors=[]
        def fresh(actor="101",width=1536,expires=3600):
            context=browser.new_context(viewport={"width":width,"height":920},service_workers="block")
            context.add_init_script(mock+f"window.mockExpirySeconds={expires};")
            identity=[actor]
            context.route(re.compile(r"^https://"),lambda r:r.abort())
            context.route("https://openidconnect.googleapis.com/**",lambda r:r.fulfill(json={"sub":identity[0]}))
            context.route("https://sheets.googleapis.com/**",sheet)
            page=context.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(url+"#catalog")
            return page,identity
        def button(page):return page.locator("#release-history-button")
        def dialog(page):return page.locator("#release-history-dialog")
        def assert_hidden(page):
            expect(button(page)).not_to_be_visible()
            expect(dialog(page)).not_to_be_visible()
            expect(page.locator("#release-log-body")).to_be_empty()
            assert not page.locator(".release-attribution").count()
        def connect(page,name,remember=True,choose=False):
            page.locator("#mobile-profile-toggle").click();page.locator("#mobile-drive-button").click()
            expect(page.locator("[data-drive-connect]")).to_be_enabled()
            if not remember:page.locator("#drive-remember-tab").uncheck()
            if choose:page.locator("#drive-choose").check()
            page.locator("[data-drive-connect]").click()
            page.locator("#pick-sheet").click()
            expect(page.locator("#desktop-profile-name")).to_have_text(name)
            expect(page.locator("#modal")).not_to_be_visible()
        def open_check(page):
            expect(button(page)).to_be_visible();button(page).click();expect(dialog(page)).to_be_visible()
            expect(page.locator(".release-attribution")).to_have_text(["По предложению Участника А и Участника Б","По предложению Участника Б"])
            expect(page.locator(".release-entry").filter(has_text="v0.5.38").locator(".release-attribution")).to_have_count(0)
            expect(page.locator(".release-entry").filter(has_text="v0.5.37").locator(".release-attribution")).to_have_count(0)
            version=re.search(r"\d+\.\d+\.\d+",page.locator("#footer-version").inner_text()).group(0)
            expect(page.locator(".release-version").first).to_have_text("v"+version)
            expect(page.locator(".release-entry-time")).to_have_count(100)
            expect(page.locator(".release-entry").filter(has_text="v0.5.102").locator(".release-entry-time")).to_have_text("22:15 МСК")
            expect(page.locator(".release-entry").filter(has_text="v0.1.0").locator(".release-entry-time")).to_have_text("17:12 МСК")
            assert page.locator(".release-entry-time").evaluate_all("els=>els.every(e=>/^\\d{2}:\\d{2} МСК$/.test(e.textContent))")
            declared=page.locator("html").get_attribute("data-release-version")
            if declared: assert version==declared, (version,declared)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
            assert dialog(page).evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        def logout(page):
            page.locator("#mobile-profile-toggle").click();page.locator("#mobile-logout").click()
            expect(page.locator("#desktop-profile-name")).to_have_text("Гость");assert_hidden(page)
        for width in [320,390,1536,2560]:
            page,_=fresh(width=width)
            expect(page.locator("#desktop-profile-name")).to_have_text("Гость");assert_hidden(page)
            connect(page,"Owner");open_check(page)
            page.locator(".release-entry").last.scroll_into_view_if_needed();expect(page.locator(".release-entry").last).to_contain_text("v0.1.0")
            page.keyboard.press("Escape");expect(dialog(page)).not_to_be_visible();expect(button(page)).to_be_focused();expect(page.locator("#release-log-body")).to_be_empty()
            open_check(page);page.locator("[data-release-close]").first.click();expect(dialog(page)).not_to_be_visible()
            logout(page);page.reload();assert_hidden(page)
            page.context.close()
        # Member, same-tab switch, unauthorized third identity, and no private data after logout.
        page,identity=fresh("102")
        connect(page,"Friend");open_check(page)
        page.keyboard.press("Escape");logout(page)
        identity[0]="101";connect(page,"Owner",choose=True);open_check(page)
        # Dispatch the actual logout handler while history is open; it also closes and clears the dialog.
        page.evaluate("document.querySelector('#mobile-logout').click()")
        assert_hidden(page);expect(page.locator("#desktop-profile-name")).to_have_text("Гость")
        identity[0]="103";page.locator("#mobile-profile-toggle").click();page.locator("#mobile-drive-button").click()
        page.locator("#drive-choose").check();page.locator("[data-drive-connect]").click();page.locator("#pick-sheet").click()
        expect(page.locator("#drive-error")).to_contain_text("два участника")
        assert_hidden(page);page.context.close()
        # Restore validates the actual participant, never a cached attribution in storage.
        page,_=fresh("101")
        connect(page,"Owner");open_check(page);page.keyboard.press("Escape")
        assert not page.evaluate("JSON.stringify(localStorage).includes('Участника')||JSON.stringify(sessionStorage).includes('Участника')")
        page.reload();expect(button(page)).to_be_visible();open_check(page)
        # Revoke the private sheet permission while the actual history dialog is open.
        permission[0]=False
        page.evaluate("document.querySelector('[data-refresh]').click()")
        expect(button(page)).not_to_be_visible();assert_hidden(page)
        permission[0]=True;page.context.close()
        # Auth expiry without remember-tab option also closes open history and removes names.
        page,_=fresh("101",390,expires=7);connect(page,"Owner",remember=False);open_check(page)
        expect(button(page)).not_to_be_visible(timeout=12000);assert_hidden(page)
        page.context.close()
        assert len(posts)==0,posts
        assert not errors,errors
        print("Release history: 320/390/1536/2560, guest/member/owner/outsider, owner events only, account switch, expired auth without restore, modal/scroll/Escape, no writes: PASS")
        browser.close()
finally:
    proc.terminate();proc.wait(timeout=10)
