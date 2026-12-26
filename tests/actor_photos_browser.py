"""Actor header and image viewer; remote image requests are mocked, never downloaded."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw
import re, json, os, socket, subprocess, time, urllib.request

root = Path(__file__).resolve().parents[1]
actors = json.loads((root / "actor-data.js").read_text().split("export const pilotActors = ", 1)[1].split(";\n", 1)[0])
assert len(actors) == 4
catalog = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", "import {catalog} from './catalog.js';console.log(JSON.stringify(catalog.map(f=>({id:f.id,title:f.title,preview:f.poster,full:f.imageSources?.poster||f.poster}))));"], cwd=root, text=True))
poster_urls = {f["full"] for f in catalog}


def placeholder(width, height, color, label):
    im = Image.new("RGB", (width, height), color)
    draw = ImageDraw.Draw(im)
    draw.rectangle((8, 8, width - 9, height - 9), outline="white", width=5)
    draw.text((20, 20), label, fill="white")
    data = BytesIO()
    im.save(data, format="PNG")
    return data.getvalue()

portrait = placeholder(500, 700, "#574775", "PORTRAIT MOCK")
role = placeholder(800, 500, "#4b7560", "ROLE PHOTO MOCK")

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
url = f"http://127.0.0.1:{port}/"
proc = subprocess.Popen(["python", "-m", "http.server", str(port), "--bind", "127.0.0.1"], cwd=root,
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

try:
    for _ in range(50):
        try:
            urllib.request.urlopen(url, timeout=1).close()
            break
        except OSError:
            time.sleep(.1)
    else:
        raise RuntimeError("Local test server did not start")

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
        context = browser.new_context(viewport={"width": 1440, "height": 1000}, service_workers="block")
        # No live website or private Google data. Only synthetic samples for original picture URLs.
        def mock_external(route):
            uri = route.request.url
            if any(uri == a["portrait"] for a in actors):
                route.fulfill(status=200, content_type="image/png", body=portrait)
            elif any(uri == a["rolePhoto"] for a in actors):
                route.fulfill(status=200, content_type="image/png", body=role)
            elif uri in poster_urls:
                route.fulfill(status=200, content_type="image/png", body=portrait)
            else:
                route.abort()
        context.route(re.compile(r"^https://"), mock_external)
        page = context.new_page()
        errors = []
        popups = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("popup", lambda popup: popups.append(popup))
        out = Path(os.environ.get("SCREENSHOT_DIR", "/tmp/watch-actor-photos-screens"))
        out.mkdir(parents=True, exist_ok=True)

        for width in [320, 390, 1440, 1536, 2560, 3840]:
            page.set_viewport_size({"width": width, "height": 1000 if width < 1550 else 1440})
            for a in actors:
                page.goto(url + "#film/61812")
                film_hero_height=page.locator(".detail-hero").bounding_box()["height"]
                page.locator(f'[data-actor="{a["id"]}"]').click()
                expect(page.locator(".actor-summary h1")).to_have_text(a["name"])
                bio = page.locator(".actor-biography")
                expect(bio).to_be_visible()
                expect(bio.locator("p")).to_have_text(a["biography"]["paragraphs"])
                assert bio.locator("a").count() == 0
                profile_urls=page.locator(".actor-profile-source-links a").evaluate_all("els=>els.map(e=>e.getAttribute(\"href\"))")
                assert all(src["url"] in profile_urls for src in a["biography"]["sources"])
                assert bio.bounding_box()["y"] < page.locator(".actor-filmography").bounding_box()["y"]
                # Every pilot work must have a plot or a transparent source-checked gap.
                works=page.locator(".actor-credit")
                expect(works).to_have_count(len(a["credits"]))
                expect(works.locator(".actor-credit-story h4")).to_have_count(len(a["credits"]))
                assert all(x.strip() for x in works.locator(".actor-credit-story").all_text_contents())
                assert works.evaluate_all("""els=>els.every(el=>{
                    const gap=el.querySelector('.actor-credit-plot-unavailable');
                    return gap ? gap.textContent==='Сюжет не подтверждён в доступных источниках.' : el.querySelectorAll('.actor-credit-plot-text,.actor-credit-plot').length===1
                })""")
                # Explicit lead from an official source can be highlighted; main-cast alone cannot.
                if a["id"]=="81987":
                    expect(page.locator('[data-credit-key="kofic:20194501"] .actor-role-pill')).to_have_text("Главная роль")
                    expect(page.locator('[data-credit-key="tvmaze:2785"] .actor-role-pill')).to_have_text("В основном составе")
                    expect(works.first.locator(".actor-role-pill")).to_have_text("Главная роль")
                cards = page.locator(".actor-photo-card")
                buttons = page.locator("button[data-actor-photo]")
                expect(cards).to_have_count(2)
                expect(buttons).to_have_count(2)
                expect(cards.locator("figcaption")).to_have_text(["Портрет", "В роли в «Скандале Евы»"])
                images = buttons.locator("img")
                expect(images.nth(0)).to_have_attribute("src", a["portrait"])
                expect(images.nth(1)).to_have_attribute("src", a["rolePhoto"])
                page.wait_for_function("Array.from(document.querySelectorAll('.actor-photo-card img')).every(i=>i.complete&&i.naturalWidth>0)")
                r1, r2 = buttons.nth(0).bounding_box(), buttons.nth(1).bounding_box()
                for key in ["y", "width", "height"]:
                    assert abs(r1[key] - r2[key]) <= 1, (a["name"], width, key, r1, r2)
                assert r1["width"] >= 100
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), (a["name"], width)
                assert images.nth(0).evaluate("e => getComputedStyle(e).objectFit") == "cover"
                assert images.nth(1).evaluate("e => getComputedStyle(e).objectFit") == "cover"
                assert cards.nth(1).locator("figcaption").bounding_box()["y"] >= r2["y"] + r2["height"]
                expect(page.locator(".actor-profile-source-links a", has_text="Оригинал портрета")).to_have_attribute("href", a["portrait"])
                expect(page.locator(".actor-profile-source-links a", has_text="Оригинал образа в сериале")).to_have_attribute("href", a["rolePhoto"])
                if width >= 1440:
                    hero = page.locator(".actor-hero").bounding_box()
                    group = page.locator(".actor-portraits").bounding_box()
                    top = group["y"] - hero["y"]
                    bottom = hero["y"] + hero["height"] - (group["y"] + group["height"])
                    assert abs(top - bottom) <= 2 and max(top, bottom) <= 30, (a["name"], width, top, bottom)
                    assert r1["width"] > 240
                    assert abs(hero["height"]-film_hero_height) <= max(100,film_hero_height*.25), (width, hero["height"], film_hero_height)

                original_route = page.url
                # Both actual controls open the site's own dialog, not a new tab.
                for i, original in enumerate([a["portrait"], a["rolePhoto"]]):
                    trigger = buttons.nth(i)
                    trigger.focus()
                    expect(trigger).to_be_focused()
                    trigger.press("Enter")
                    dialog = page.get_by_role("dialog", name="Фотографии актёра")
                    expect(dialog).to_be_visible()
                    expect(dialog).to_have_class("actor-photo-lightbox")
                    expect(page.locator("#large-image")).to_have_attribute("src", original)
                    expect(page.locator("#image-count")).to_have_text(f"{i + 1} / 2")
                    assert page.locator("#large-image").evaluate("e=>getComputedStyle(e).objectFit") == "contain"
                    assert page.url == original_route and not popups
                    expect(dialog.get_by_role("button", name="Закрыть фото")).to_be_focused()
                    if i == 0:
                        dialog.press("ArrowRight")
                        expect(page.locator("#large-image")).to_have_attribute("src", a["rolePhoto"])
                        expect(page.locator("#image-count")).to_have_text("2 / 2")
                        if a["id"] == "81987":
                            dialog.screenshot(path=str(out / f"viewer-{width}.png"))
                        page.keyboard.press("Escape")
                    else:
                        # Outside the centered actor dialog, including on narrow phones.
                        dialog_box = dialog.bounding_box()
                        assert dialog_box["x"] > 3 and dialog_box["y"] > 3
                        page.mouse.click(2, 2)
                    expect(page.locator("#lightbox")).not_to_be_visible()
                    expect(trigger).to_be_focused()
                    expect(page.locator("#lightbox")).to_have_attribute("aria-label", "Просмотр кадров")
                if a["id"] == "81987":
                    page.locator(".actor-hero").screenshot(path=str(out / f"actor-header-{width}.png"))
                    credits = page.locator(".actor-credit")
                    first = credits.first
                    pbox = first.locator(".actor-credit-poster").bounding_box()
                    info = first.locator(".actor-credit-content").bounding_box()
                    actions = first.locator(".actor-credit-actions").bounding_box()
                    assert pbox["width"] >= 112 and pbox["x"] < info["x"], (width,pbox,info)
                    assert abs(pbox["height"]/pbox["width"]-1.5)<.02,(width,pbox)
                    img=first.locator(".actor-credit-poster img")
                    if img.count():
                        expectCover=img.evaluate("e=>e.classList.contains('credit-poster-landscape')||(innerWidth>=1900&&e.classList.contains('credit-poster-near-fit'))")
                        assert img.evaluate("e=>getComputedStyle(e).objectFit")==("cover" if expectCover else "contain")
                    assert not first.locator("button[data-actor-photo],button[data-detail-poster]").count()
                    if width >= 1440:
                        assert actions["x"] >= info["x"] and actions["x"]+actions["width"] <= info["x"]+info["width"]+1
                    if width >= 2560:
                        boxes = [credits.nth(i).bounding_box() for i in range(credits.count())]
                        assert sum(abs(b["y"]-boxes[0]["y"])<1 for b in boxes) >= (3 if width>=3840 else 2)
                    page.locator(".actor-credit-grid").screenshot(path=str(out / f"filmography-{width}.png"))
            # Ordinary film gallery uses its unchanged mode and controls.
            page.goto(url + "#film/61812")
            shot = page.locator(".shots button[data-shot]").first
            expect(shot).to_be_visible()
            shot.click()
            expect(page.get_by_role("dialog", name="Просмотр кадров")).to_be_visible()
            expect(page.locator("#lightbox")).not_to_have_class("actor-photo-lightbox")
            expect(page.locator("[data-close-image]")).to_have_attribute("aria-label", "Закрыть кадр")
            page.keyboard.press("Escape")
            expect(page.locator("#lightbox")).not_to_be_visible()
            expect(shot).to_be_focused()

        # Every detailed card, including shows, uses the same local poster dialog.
        page.set_viewport_size({"width":1440,"height":1000})
        for f in catalog:
            page.goto(url+"#film/"+f["id"])
            poster=page.locator('[data-detail-poster="'+f["id"]+'"]')
            expect(poster).to_be_visible()
            poster.click()
            dialog=page.get_by_role("dialog",name="Просмотр постера")
            expect(dialog).to_be_visible()
            expect(page.locator("#large-image")).to_have_attribute("src",f["full"])
            expect(page.locator("#image-count")).to_have_text("1 / 1")
            expect(dialog.locator(".gallery-arrow").first).not_to_be_visible()
            assert page.locator("#large-image").evaluate("e=>getComputedStyle(e).objectFit")=="contain"
            page.keyboard.press("Escape")
            expect(dialog).not_to_be_visible()
            expect(poster).to_be_focused()
        # Switching page while the actor viewer is open also dismisses it.
        page.goto(url + "#actor/81987")
        page.locator("button[data-actor-photo]").first.click()
        expect(page.locator("#lightbox")).to_be_visible()
        page.evaluate("location.hash='#film/61812'")
        expect(page.locator("#lightbox")).not_to_be_visible()
        expect(page.locator(".detail-summary h1")).to_have_text("Скандал Евы")
        assert not errors, errors
        assert not popups, popups
        browser.close()
        print("Actor photos: all 4 profiles × 320/390/1440/1536/2560/3840, 149 detail posters, equal aligned cards, captions, external sources unchanged, local full-image gallery, arrows, Escape/backdrop/focus, normal film gallery unaffected, no popups or errors: PASS")
finally:
    proc.terminate()
    proc.wait(timeout=10)
