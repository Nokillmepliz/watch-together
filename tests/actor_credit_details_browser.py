"""Filmography plot and role rendering on phone/desktop, using a local synthetic module only."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import json, os, re, socket, subprocess, time, urllib.request

root = Path(__file__).resolve().parents[1]
# This fixture replaces only the data module via the test browser. It never ships as real film data.
short = "Проверка отображения короткого описания. Второе предложение тоже должно быть видно."
long = "Проверка разворачивания длинного описания. " * 20 + "Последняя строка доступна после раскрытия."
fixture = {"81987": {
    "tvmaze:2785": {"synopsis": short, "roleName": "Тестовое имя", "roleDetail": "Тестовое описание роли", "sources": [{"label": "Тестовый источник", "url": "https://example.com/fixture"}]},
    "tvmaze:36185": {"synopsis": long, "sources": [{"label": "Длинное описание", "url": "https://example.com/long"}]},
}}

with socket.socket() as sock:
    sock.bind(("127.0.0.1",0)); port = sock.getsockname()[1]
url = f"http://127.0.0.1:{port}/"
proc = subprocess.Popen(["python","-m","http.server",str(port),"--bind","127.0.0.1"],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for _ in range(50):
        try: urllib.request.urlopen(url,timeout=1).close();break
        except OSError: time.sleep(.1)
    else: raise RuntimeError("Local test server did not start")
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
        context = browser.new_context(service_workers="block")
        context.route(re.compile(r"^https://"),lambda r:r.abort())
        context.route(re.compile(r"/actor-credit-details\.js\?"),lambda r:r.fulfill(status=200,content_type="text/javascript",body="export const actorCreditDetails="+json.dumps(fixture)+";"))
        page=context.new_page(); errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        for width in [320,390,1440,1536,2560,3840]:
            page.set_viewport_size({"width":width,"height":920 if width<1550 else 1440 if width<3000 else 2160})
            page.goto(url+"#film/61812")
            page.locator('[data-actor="81987"]').click()
            shortcard=page.locator('[data-credit-key="tvmaze:2785"]')
            longcard=page.locator('[data-credit-key="tvmaze:36185"]')
            expect(shortcard.locator(".actor-credit-plot-text")).to_have_text(short)
            expect(shortcard.locator(".actor-credit-character")).to_have_text("Персонаж: Тестовое имя")
            expect(shortcard.locator(".actor-credit-role-detail")).to_have_count(0)
            expect(shortcard.locator(".actor-role-pill")).to_have_text("В основном составе")
            source_directory=page.locator(".actor-page-sources")
            citations=source_directory.locator('[data-credit-source-key="tvmaze:2785"]')
            expect(source_directory.locator(":scope > summary")).to_have_text("Источники")
            expect(citations.locator('a[href="https://example.com/fixture"]')).to_have_attribute("href","https://example.com/fixture")
            expect(citations.locator('a[href="https://example.com/fixture"]')).not_to_be_visible()
            source_directory.locator(":scope > summary").focus();source_directory.locator(":scope > summary").press("Enter")
            citations.locator("summary").focus();citations.locator("summary").press("Enter")
            expect(citations.locator('a[href="https://example.com/fixture"]')).to_be_visible()
            citations.locator("summary").press("Space")
            expect(citations.locator('a[href="https://example.com/fixture"]')).not_to_be_visible()
            source_directory.locator(":scope > summary").click()
            expect(shortcard.locator(".actor-credit-actions .actor-credit-source")).to_be_visible()
            expand=longcard.locator("details.actor-credit-plot")
            expect(expand.locator("p")).not_to_be_visible()
            expect(expand.locator(".plot-more")).to_be_visible()
            expand.locator("summary").focus();expand.locator("summary").press("Enter")
            expect(expand.locator("p")).to_have_text(long)
            expect(expand.locator("p")).to_be_visible()
            expect(expand.locator(".plot-less")).to_be_visible()
            long_citations=source_directory.locator('[data-credit-source-key="tvmaze:36185"]')
            expect(long_citations.locator('a[href="https://example.com/long"]')).to_have_attribute("href","https://example.com/long")
            expect(long_citations.locator('a[href="https://example.com/long"]')).not_to_be_visible()
            source_directory.locator(":scope > summary").click()
            long_citations.locator("summary").click()
            expect(long_citations.locator('a[href="https://example.com/long"]')).to_be_visible()
            long_citations.locator("summary").click()
            source_directory.locator(":scope > summary").click()
            expect(long_citations.locator('a[href="https://example.com/long"]')).not_to_be_visible()
            expand.locator("summary").click()
            expect(expand.locator("p")).not_to_be_visible()
            # Change the existing reading-size preference via its user-facing menu.
            sizes=[]
            for size in [14,16,18]:
                page.locator("#mobile-profile-toggle").click()
                page.locator(f'[data-description-size="{size}"]').click()
                page.keyboard.press("Escape")
                # Menu stays open after choosing an option in this version.
                if page.locator("#mobile-profile-popup").is_visible():
                    page.locator("#mobile-profile-toggle").click()
                for selector in [".actor-credit-plot-text",".actor-credit-character",".actor-biography p"]:
                    test_el=shortcard.locator(selector) if selector!=".actor-biography p" else page.locator(selector).first
                    assert test_el.evaluate("el=>getComputedStyle(el).fontSize")==f"{size}px",(width,size,selector)
                expand.locator("summary").click()
                full=expand.locator("p")
                expect(full).to_be_visible()
                assert full.evaluate("el=>getComputedStyle(el).fontSize")==f"{size}px"
                assert full.evaluate("el=>el.scrollHeight<=el.clientHeight+1")
                sizes.append(longcard.bounding_box()["height"])
                expect(longcard.locator(".actor-request-button")).to_be_visible()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
                expand.locator("summary").click()
            assert sizes[0]<=sizes[1]<=sizes[2],(width,sizes)
            # Existing collection cards have an actual stored synopsis even without researched data.
            own=page.locator('[data-credit-key="tvmaze:48104"]')
            expect(own.locator(".actor-credit-story")).to_be_visible()
            assert not page.locator("[data-credit-key] .actor-credit-poster button").count()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
            # Header/role, actions and description never overlap.
            for card in [shortcard,longcard]:
                boxes=[card.locator(x).bounding_box() for x in [".actor-credit-content",".actor-credit-actions",".actor-credit-story"]]
                c,a,s=boxes
                assert a["x"]>=c["x"] and a["x"]+a["width"]<=c["x"]+c["width"]+1
                if width>=1440:
                    assert s["x"]>=c["x"]+c["width"]-1,(width,boxes)
                else:
                    assert s["y"]>=max(c["y"]+c["height"],a["y"]+a["height"])-1,(width,boxes)
            longcard.screenshot(path=f"/tmp/watch-credit-details-{width}.png")
            if width>=2560:
                boxes=[c.bounding_box() for c in page.locator(".actor-credit").all()]
                assert sum(abs(b["y"]-boxes[0]["y"])<1 for b in boxes)>=(3 if width>=3840 else 2)
        assert not errors,errors
        browser.close()
        print("Actor work details: short/long plots, supported vs unknown roles, source links, keyboard disclosure, collection fallback, 320/390/1440/1536/2560/3840, no overlap/overflow: PASS")
finally:
    proc.terminate();proc.wait(timeout=10)
