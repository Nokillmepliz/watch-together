"""Regression: Google Picker must be clickable and the first-time name step must survive it.
All identities, OAuth tokens, and sheet rows are synthetic; no real Google data is changed."""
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
rows = [["watch-together-v1", "actor", "time", "event"],
        ["j1", "g_101", "2026-12-22T12:00:00Z", json.dumps({"type":"join","name":"Owner"})]]
joins=[]
try:
    for _ in range(50):
        try:
            urllib.request.urlopen(url,timeout=1).close();break
        except OSError: time.sleep(.1)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"), args=["--no-sandbox"])
        def fresh(width=1280):
            context=browser.new_context(viewport={"width":width,"height":800},service_workers="block")
            context.add_init_script(mock)
            context.route("https://openidconnect.googleapis.com/**",lambda route:route.fulfill(json={"sub":"102"}))
            def sheet(route):
                request=route.request
                if request.method=="POST":
                    values=request.post_data_json["values"]
                    joins.extend(values);rows.extend(values)
                    route.fulfill(json={})
                elif "WatchTogether" in request.url:
                    route.fulfill(json={"values":rows})
                else:
                    route.fulfill(json={"values":[]})
            context.route("https://sheets.googleapis.com/**", sheet)
            page=context.new_page()
            page.goto(url)
            expect(page.locator("#desktop-profile-name")).to_have_text("Гость")
            return page
        def start(page):
            page.locator("#mobile-profile-toggle").click()
            page.locator("#mobile-drive-button").click()
            expect(page.locator("[data-drive-connect]")).to_be_enabled()
            page.locator("[data-drive-connect]").click()
            expect(page.locator("#mock-picker")).to_be_visible()
            # Before the patch the native dialog is above this simulated Picker.
            assert not page.locator("#modal").evaluate("(el)=>el.open"),"Google Picker is blocked by native modal"
        page=fresh()
        start(page)
        page.locator("#cancel-picker").click()
        expect(page.locator("#modal")).to_be_visible()
        expect(page.locator("#drive-error")).to_contain_text("отменён")
        expect(page.locator("[data-drive-connect]")).to_be_enabled()
        page.locator("[data-drive-connect]").click()
        page.locator("#pick-sheet").click()
        expect(page.locator("#drive-name")).to_be_visible()
        page.locator("#drive-join-form [data-close]").click()
        expect(page.locator("#modal")).to_be_hidden()
        assert len(joins)==0
        start(page)
        page.locator("#pick-sheet").click()
        expect(page.locator("#drive-name")).to_be_focused()
        page.locator("#drive-name").fill("Second")
        page.locator("#drive-join-form button[type=submit]").click()
        expect(page.locator("#desktop-profile-name")).to_have_text("Second")
        expect(page.locator("#modal")).to_be_hidden()
        assert len(joins)==1 and page.evaluate("window.oauthCalls")==3
        assert not page.locator("main").evaluate("(el)=>el.inert")
        page.reload()
        expect(page.locator("#desktop-profile-name")).to_have_text("Second")
        assert page.evaluate("window.oauthCalls")==0
        assert len(joins)==1
        # A registered member on a new browser chooses the sheet once and enters
        # automatically, without profile form or another token request.
        other=fresh(390)
        start(other)
        other.locator("#pick-sheet").click()
        expect(other.locator("#desktop-profile-name")).to_have_text("Second")
        expect(other.locator("#modal")).to_be_hidden()
        assert other.evaluate("window.oauthCalls")==1 and len(joins)==1
        print("Picker top layer, cancellation, first nickname, existing member, tab restore: PASS")
        browser.close()
finally:
    proc.terminate();proc.wait(timeout=10)
