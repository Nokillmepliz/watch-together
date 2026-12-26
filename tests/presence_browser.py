"""Synthetic Google browser E2E; no actual API or user records."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from urllib.parse import unquote
import json,os,subprocess,socket,time,urllib.request,re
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

rows=[["watch-together-v1","actor","time","event"]]+[[f"j{i}",f"g_{i}","2026-12-25T13:00:00Z",json.dumps({"type":"join","name":name})] for i,name in [(101,"Owner"),(102,"Friend")]]
presence=None
calls=[]
unavailable=False
def sheet(route):
 global presence
 rq=route.request;u=unquote(rq.url);actor=rq.headers.get("authorization","")
 calls.append((actor,rq.method,u))
 if "?fields=sheets.properties" in u:
  if unavailable:route.fulfill(status=503,json={});return
  route.fulfill(json={"sheets":[{"properties":{"title":"Presence"}}] if presence else []});return
 if ":batchUpdate" in u:
  assert presence is None
  requests=rq.post_data_json["requests"];assert requests[0]["addSheet"]["properties"]["title"]=="Presence"
  presence=[[next(iter(c["userEnteredValue"].values())) for c in r["values"]] for r in requests[1]["updateCells"]["rows"]]
  route.fulfill(json={});return
 if "Presence" in u:
  if rq.method=="PUT":
   r=re.search(r"![BC]([23])",u);idx=int(r[1])-1;values=rq.post_data_json["values"][0]
   if len(values)==2:presence[idx][1:]=values
   else:presence[idx][2]=values[0]
   route.fulfill(json={});return
  route.fulfill(json={"values":presence});return
 if "WatchTogether" in u:route.fulfill(json={"values":rows});return
 route.fulfill(json={"values":[]})
try:
 for _ in range(50):
  try:urllib.request.urlopen(url,timeout=1).close();break
  except OSError:time.sleep(.1)
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
  errors=[]
  def fresh(actor,width):
   context=browser.new_context(viewport={"width":width,"height":850},service_workers="block")
   context.add_init_script(mock.replace("synthetic-token","synthetic-token-"+actor));context.route("https://openidconnect.googleapis.com/**",lambda r:r.fulfill(json={"sub":actor}))
   context.route("https://sheets.googleapis.com/**",sheet);page=context.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
   page.on("dialog",lambda d:d.accept());page.goto(url);expect(page.locator("#desktop-profile-name")).to_have_text("Гость");return page
  def login(page):
   page.locator("#mobile-profile-toggle").click();page.locator("#mobile-drive-button").click()
   expect(page.locator("[data-drive-connect]")).to_be_enabled();page.locator("[data-drive-connect]").click();page.locator("#mock-picker").click()
   expect(page.locator("#desktop-profile-name")).not_to_have_text("Гость")
  def menu(page):
   if not page.locator("#mobile-profile-popup").is_visible():page.locator("#mobile-profile-toggle").click()
  def toggle(page,label):
   menu(page);expect(page.locator("#presence-consent")).to_have_text(label);page.locator("#presence-consent").click()
  def update(page):
   page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
  owner=fresh("101",1440);guest=fresh("999",390);friend=fresh("102",390)
  expect(guest.locator("#partner-presence")).to_be_hidden();menu(guest);expect(guest.locator("#presence-setting")).to_be_hidden()
  assert not any("Presence" in u or "?fields=sheets.properties" in u for _,_,u in calls)
  login(owner);login(friend);menu(owner);expect(owner.locator("#presence-consent")).to_have_text("Включить");assert presence is None
  owner.evaluate("window.__actualConfirm=window.confirm;window.confirm=()=>false")
  toggle(owner,"Включить");assert presence is None;expect(owner.locator("#partner-presence")).to_be_hidden()
  owner.evaluate("window.confirm=window.__actualConfirm")
  # Only explicit consent creates the private tab.
  toggle(owner,"Включить");expect(owner.locator("#partner-presence")).to_have_attribute("data-status","unknown");assert presence[1][1]
  assert not presence[2][1];expect(friend.locator("#partner-presence")).to_be_hidden()
  toggle(friend,"Включить");expect(friend.locator("#partner-presence")).to_have_attribute("data-status","online")
  update(owner);expect(owner.locator("#partner-presence")).to_have_attribute("data-status","online")
  for page,other in [(owner,"Friend"),(friend,"Owner")]:
   expect(page.locator("#partner-presence")).to_have_attribute("aria-label",other+" · В сети")
   bounds=page.locator("#partner-presence").bounding_box();own=page.locator("#mobile-profile-toggle").bounding_box();assert bounds["x"]+bounds["width"]<=own["x"]+1
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  friend.set_viewport_size({"width":320,"height":700})
  assert friend.evaluate("document.documentElement.scrollWidth<=innerWidth")
  assert friend.locator("#partner-presence").bounding_box()["x"]>=0
  friend.set_viewport_size({"width":390,"height":850})
  # Additional tab with same saved session; no second charge to heartbeat.
  other=owner.context.new_page();other.add_init_script("sessionStorage.setItem('watch-together-google-tab-v1',"+json.dumps(owner.evaluate("sessionStorage.getItem('watch-together-google-tab-v1')"))+");")
  other.goto(url);expect(other.locator("#partner-presence")).to_have_attribute("data-status","online")
  friend.reload();expect(friend.locator("#partner-presence")).to_have_attribute("data-status","online")
  presence[1][2]=1;update(friend);expect(friend.locator("#partner-presence")).to_have_attribute("data-status","offline")
  unavailable=True;update(friend);expect(friend.locator("#partner-presence")).to_have_attribute("data-status","unknown");unavailable=False
  toggle(owner,"Выключить");expect(owner.locator("#partner-presence")).to_be_hidden();assert presence[1][1:]==[False,0]
  update(other);expect(other.locator("#partner-presence")).to_be_hidden()
  update(friend);expect(friend.locator("#partner-presence")).to_have_attribute("data-status","unknown")
  menu(friend);friend.locator("#mobile-logout").click();expect(friend.locator("#partner-presence")).to_be_hidden();menu(friend);expect(friend.locator("#presence-setting")).to_be_hidden()
  assert not errors,errors;assert len(rows)==3;assert len(presence)==3
  print("Presence browser: guest isolation, explicit mutual consent, desktop/mobile, reload/two tabs, stale/unknown, revoke and logout passed")
finally:
 proc.terminate();proc.wait()
