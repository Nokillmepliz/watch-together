"""Actor pilot and show participant UI, using synthetic Google identities and rows."""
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
            page.goto(url+"#film/61812")
            return page
        page=fresh()
        expect(page.locator(".actor-link[data-actor]")).to_have_count(4)
        page.locator('[data-actor="81987"]').click()
        expect(page.locator(".actor-summary h1")).to_have_text("Со Е Джи")
        expect(page.locator("#actor-credits .actor-credit")).to_have_count(18)
        expect(page.locator('[data-credit-key="tvmaze:48104"] .actor-open-card')).to_be_visible()
        page.locator('[data-actor-filter="movie"]').click()
        expect(page.locator("#actor-credits .actor-credit")).to_have_count(8)
        page.locator('[data-actor-filter="library"]').click()
        expect(page.locator("#actor-credits .actor-credit")).to_have_count(2)
        page.locator('[data-credit-key="tvmaze:48104"] .actor-open-card').click()
        expect(page.locator(".detail-summary h1")).to_have_text("Псих, но всё в порядке")
        page.goto(url+"#film/61812");page.locator('[data-actor="81987"]').click();page.locator('[data-actor-filter="all"]').click()
        page.locator('[data-credit-key="tvmaze:36185"] [data-actor-request]').click()
        expect(page.locator("#modal")).to_be_visible()
        assert len(posts)==0
        page.locator("[data-drive-connect]").click();page.locator("#pick-sheet").click()
        expect(page.locator("#desktop-profile-name")).to_have_text("Friend")
        page.locator('[data-credit-key="tvmaze:36185"] [data-actor-request]').click()
        expect(page.locator('[data-credit-key="tvmaze:36185"] .actor-request-queued')).to_have_text("✓ В пожеланиях")
        assert len(posts)==1
        a=json.loads(posts[0][3]);assert a["type"]=="wish" and "Lawless Lawyer (2018)" in a["text"] and "tvmaze.com/shows/36185/" in a["text"]
        page.reload();expect(page.locator('[data-credit-key="tvmaze:36185"] .actor-request-queued')).to_be_visible()
        other=fresh("101",390);other.locator('[data-actor="81987"]').click()
        other.locator('[data-credit-key="tvmaze:36185"] [data-actor-request]').click()
        other.locator("[data-drive-connect]").click();other.locator("#pick-sheet").click()
        expect(other.locator("#desktop-profile-name")).to_have_text("Owner")
        expect(other.locator('[data-credit-key="tvmaze:36185"] .actor-request-queued')).to_be_visible();assert len(posts)==1
        for actor_id,expected in [("81987",18),("107469",46),("113858",32),("84623",29)]:
            other.goto(url+"#actor/"+actor_id);expect(other.locator("#actor-credits .actor-credit")).to_have_count(expected)
            assert other.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        other.goto(url+"#film/66547")
        expect(other.locator("[data-show-participants]")).to_be_visible()
        other.locator("[data-show-participants]").click()
        expect(other.locator("#show-participant-list")).to_be_focused()
        expect(other.locator(".participant-group")).to_have_count(2)
        assert other.locator(".participant-group").nth(0).locator("li").count()==100
        assert other.locator(".participant-group").nth(1).locator("li").count()==100
        assert other.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        other.goto(url+"#film/65502")
        expect(other.locator('[data-actor="81862"]')).to_have_count(1)
        assert not errors,errors
        print("Actor pilot: four profiles, credits/filters, existing cards, Google login, exact single wish, reload, second account, mobile, show participants: PASS")
        browser.close()
finally:
    proc.terminate();proc.wait(timeout=10)
