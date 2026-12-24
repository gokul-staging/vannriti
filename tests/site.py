"""Run with the docs/ preview at http://127.0.0.1:4173 and Playwright installed."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / "previews"
URL = "http://127.0.0.1:4173/"
NAMES = ["Panithuli", "Kumkum", "Aazhi", "Manjal"]
SIZES = [
    ["XS", "32–34", "30–32", "34–36"],
    ["S", "34–36", "32–34", "36–38"],
    ["M", "36–38", "34–36", "38–40"],
    ["L", "38–40", "36–38", "40–42"],
    ["XL", "40–42", "38–40", "42–44"],
]


def scan(page, axe_file, label):
    if not axe_file:
        return []
    if not page.evaluate("!!window.axe"):
        page.add_script_tag(path=str(axe_file))
    result = page.evaluate("""async () => (await axe.run(document, {
        runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']},
        resultTypes: ['violations']
    })).violations.map(v => [v.id, v.nodes.slice(0,4).map(n => [n.target, n.failureSummary])])""")
    print("Accessibility", label, result or "passed", flush=True)
    return result


def swipe(page, surface, toward):
    rect = page.locator(surface).bounding_box()
    start = int(rect['x'] + rect['width'] * (.75 if toward == "left" else .25))
    y = int(rect['y'] + rect['height'] * .5)
    delta = int(rect['width'] * .5) * (-1 if toward == "left" else 1)
    session = page.context.new_cdp_session(page)
    for event, x in [("touchStart", start), ("touchMove", start + int(delta / 2)),
                     ("touchMove", start + delta), ("touchEnd", None)]:
        session.send('Input.dispatchTouchEvent', {'type': event,
                     'touchPoints': [] if x is None else [{'x': x, 'y': y}]})
    session.detach()
    page.wait_for_timeout(200)


def go(page, selector):
    page.locator(selector).evaluate("el => el.scrollIntoView({block:'start', behavior:'instant'})")
    page.wait_for_timeout(110)


def geometry(page):
    dims = page.evaluate("""() => ({
      scroll: document.body.scrollWidth,
      width: document.documentElement.clientWidth,
      heading: document.querySelector('h1').scrollWidth,
      intro: document.querySelector('.welcome').clientWidth,
      actions: document.querySelector('.hero-actions').offsetHeight,
      hero: document.querySelector('.portal').getBoundingClientRect().height,
      images: Array.from(document.images, el=>el.complete && el.naturalWidth === 0 ? el.src : '').filter(Boolean)
    })""")
    assert dims["scroll"] <= dims["width"] + 1, dims
    assert dims["heading"] <= dims["intro"] + 1, dims
    assert dims["actions"] <= 60, dims
    assert dims["hero"] > 220, dims
    assert not dims["images"], dims
    assert page.locator(".header").bounding_box()["height"] >= 50


def check_finder(page, args, label):
    issues = []
    finder = page.locator(".finder")
    page.locator(".find-print").click()
    assert finder.locator('[data-step=cut]').is_visible()
    issues += scan(page, args.axe, label + " print finder")
    for i, name in enumerate(NAMES):
        slug = name.lower()
        finder.locator("[data-options]").nth(i // 2).click()
        options = finder.locator("[data-print]:visible")
        assert options.count() == 2
        assert options.locator("small").all_text_contents() == NAMES[i // 2 * 2:i // 2 * 2 + 2]
        options.locator("img").evaluate_all("imgs => Promise.all(imgs.map(img => img.decode()))")
        if i == 0:
            issues += scan(page, args.axe, label + " fabric choices")
            finder.locator(".finder-back").click()
            assert finder.locator('[data-step=cut]').is_visible()
            finder.locator("[data-options]").first.click()
        finder.locator(f"[data-print={slug}]").click()
        card = finder.locator(".postcard")
        assert card.is_visible()
        card.evaluate("img => img.decode()")
        assert card.evaluate("img => [img.naturalWidth, img.naturalHeight]") == [1080, 1350]
        assert finder.locator(".see-match").get_attribute("href") == "#" + slug
        assert finder.locator(".save-card").get_attribute("href").endswith("/" + slug + ".jpg")
        assert finder.evaluate("el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight")
        if i == 0:
            issues += scan(page, args.axe, label + " matched look")
            with page.expect_download() as download:
                finder.locator(".save-card").click()
            assert download.value.suggested_filename == f"Vannriti-{name}.jpg"
            assert download.value.path().read_bytes() == (OUT.parent / f"docs/assets/cards/{slug}.jpg").read_bytes()
            finder.locator(".finder-back").click()
            assert finder.locator('[data-step=colour]').is_visible()
            finder.locator(f"[data-print={slug}]").click()
        if i < 3:
            finder.locator(".restart").click()
        else:
            finder.locator(".see-match").click()
            assert not finder.is_visible()
            page.wait_for_function("() => document.querySelector('#manjal').classList.contains('active')")
            assert page.url.endswith("#manjal")
            page.wait_for_timeout(500)
            go(page, "#top")
    page.locator(".find-print").click()
    page.keyboard.press("Escape")
    assert page.locator(".find-print").evaluate("el => el === document.activeElement")
    print(label, "four matches, save, back, reset, deep link and focus passed", flush=True)
    return issues


def check_sharing(page):
    # Record browser API calls locally. No external share dialog or OS clipboard writes.
    page.evaluate("""() => {
        Object.defineProperty(navigator, 'share', {configurable: true, value: async data => window.shared = data});
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async s => window.copied = s}});
    }""")
    share = page.locator(".share-look")
    share.click()
    assert page.evaluate("window.shared") == {"title": "Panithuli by Vannriti", "url": "https://vannriti.app/#panithuli"}
    page.evaluate("""() => Object.defineProperty(navigator, 'share', {value: async () => {
        throw new DOMException('Share cancelled', 'AbortError');
    }})""")
    share.click()
    assert not page.evaluate("window.copied")
    page.evaluate("() => Object.defineProperty(navigator, 'share', {value: undefined})")
    share.click()
    assert page.evaluate("window.copied") == "https://vannriti.app/#panithuli"
    assert page.locator(".share-status").inner_text() == "Panithuli link copied"
    page.evaluate("() => Object.defineProperty(navigator, 'clipboard', {value: undefined})")
    share.click()
    assert page.locator(".share-url").input_value() == "https://vannriti.app/#panithuli"
    assert page.locator(".share-url").is_visible()
    page.locator(".gallery .next").click()
    assert not page.locator(".share-url").is_visible()
    page.locator(".gallery .prev").click()
    page.evaluate("() => { delete navigator.clipboard; delete navigator.share; delete window.copied; delete window.shared; }")


def check_links(page, url):
    for width, height, setting in [(1280, 800, "reduce"), (1440, 900, "no-preference"), (390, 844, "no-preference")]:
        page.set_viewport_size({"width": width, "height": height})
        page.emulate_media(reduced_motion=setting)
        for name in NAMES:
            # Open from a fresh document to mimic arriving from a shared link.
            page.goto("about:blank")
            page.goto(url.split("#")[0] + "#" + name.lower())
            page.evaluate("document.fonts.ready")
            page.wait_for_function("name => document.querySelector('.swatches [aria-current]').innerText.trim() === name", arg=name)
            page.wait_for_timeout(250)
            target = page.locator("#" + name.lower())
            top = target.bounding_box()["y"]
            bars = sum(page.locator(selector).bounding_box()["height"] for selector in [".header", ".swatches"])
            print(width, setting, name, "top", round(top), "header", round(bars), flush=True)
            assert abs(top - bars) < 6, (name, top, bars)
    page.goto("about:blank")
    page.goto(url.split("#")[0] + "#find-my-print")
    assert page.locator(".finder [data-step=cut]").is_visible()
    page.locator("[data-options]").first.click()
    page.locator("[data-print=panithuli]").click()
    page.locator(".see-match").click()
    page.wait_for_function("location.hash === '#panithuli'")
    assert not page.locator(".finder").is_visible()
    page.goto(url.split("#")[0] + "#find-my-print")
    page.locator(".finder .close").click()
    page.wait_for_function("!location.hash")
    page.goto(url.split("#")[0] + "#find-my-print")
    page.locator("[data-options]").last.click()
    page.locator("[data-print=aazhi]").click()
    page.locator(".see-match").click()
    page.wait_for_function("location.hash === '#aazhi'")
    page.go_back()
    page.locator(".finder [data-step=cut]").wait_for(state="visible")
    page.keyboard.press("Escape")
    page.wait_for_function("!location.hash && !document.querySelector('.finder').open")
    print("Shared links open directly to each print", flush=True)


def check_sizes(page):
    panel = page.locator('.size-panel')
    assert panel.is_visible()
    assert panel.locator("table").evaluate("t=>t.scrollWidth<=t.parentElement.clientWidth")
    for i, expected in enumerate(SIZES):
        assert panel.locator("tbody tr").nth(i).locator("th,td").all_text_contents() == expected
    panel.get_by_text("Centimetres", exact=True).click()
    for i, row in enumerate(SIZES):
        expected = ["–".join(f"{int(x) * 2.54:.1f}" for x in s.split("–")) for s in row[1:]]
        assert panel.locator("tbody tr").nth(i).locator("td").all_text_contents() == expected
    panel.get_by_text("Inches", exact=True).click()
    assert panel.locator("td").first.inner_text() == "32–34"


def run(page, args):
    issues = []
    page.goto(args.url)
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(900)
    assert page.locator('main').count() == 1
    assert page.locator('h1').count() == 1
    assert page.locator("article h3").all_text_contents() == NAMES
    assert page.evaluate("""() => Array.from(document.links).every(link =>
        !link.hash || document.getElementById(link.hash.slice(1)))""")
    assert page.evaluate("() => document.fonts.check('500 18px Cormorant') && document.fonts.check('500 18px \"DM Sans\"')")
    for width, height in [(320,568), (360,800), (375,667), (390,844), (430,932), (540,720),
                          (720,900), (760,1024), (768,1024), (844,390), (912,1368),
                          (1024,768), (1280,720), (1366,768), (1440,900), (1920,1080), (2560,1440)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(70)
        geometry(page)
        if width == 320:
            page.locator(".menu-toggle").click()
            assert page.locator(".nav a").first.evaluate("el => el === document.activeElement")
            page.keyboard.press("Escape")
            assert page.locator(".menu-toggle").evaluate("el => el === document.activeElement")
            page.locator(".menu-toggle").click()
            page.locator(".nav [data-size-guide]").click()
            check_sizes(page)
            page.keyboard.press('Escape')
            assert not page.locator('.nav').is_visible()
    print("17 responsive layouts, chart and conversions passed", flush=True)
    for width, height, label in [(1440,900,"desktop"), (390,844,"mobile")]:
        page.set_viewport_size({"width": width, "height": height})
        go(page, "#top")
        issues += scan(page, args.axe, label)
        issues += check_finder(page, args, label)
        for i in range(4):
            assert page.locator(".look-name").inner_text() == NAMES[i]
            assert page.locator("#featured").get_attribute("href") == "#" + NAMES[i].lower()
            page.locator("#featured img.current").evaluate("img => img.decode()")
            if args.shots:
                page.wait_for_timeout(730)
                page.screenshot(path=OUT / f"{label}-hero-{i}.png")
            page.locator(".showcase .next").click()
        assert page.locator(".look-name").inner_text() == NAMES[0]
        page.keyboard.press("ArrowLeft")
        assert page.locator(".look-name").inner_text() == NAMES[-1]
        page.keyboard.press("ArrowRight")
        if label == "mobile":
            swipe(page, ".portal-window", "left")
            assert page.locator(".look-name").inner_text() == NAMES[1]
            swipe(page, ".portal-window", "right")
            assert page.locator(".look-name").inner_text() == NAMES[0]
        page.locator('.welcome .button').click()
        page.wait_for_timeout(1100)
        assert page.url.endswith("#collection")
        for i, name in enumerate(NAMES):
            target = "#" + name.lower()
            page.locator('.swatches a').nth(i).click()
            page.wait_for_timeout(1140)
            assert page.url.endswith(target)
            assert page.locator(".swatches [aria-current]").inner_text().strip() == name
            visible = page.locator(".portraits.active")
            assert visible.count() == 1 and visible.bounding_box()["y"] > 105
            assert visible.evaluate("el => +getComputedStyle(el).opacity > .94")
            if label == "desktop":
                assert visible.evaluate("el => el.parentElement.classList.contains('stack')")
            else:
                assert visible.evaluate("el => el.parentElement.id === '" + name.lower() + "'")
            if args.shots and i == 0 and label == "desktop":
                page.evaluate("window.scrollBy({top: document.querySelector('.look').offsetHeight*.5,behavior:'instant'})")
                page.wait_for_timeout(140)
                page.screenshot(path=OUT / "desktop-between.png")
                go(page, target)
            if i == 0:
                page.locator(target + ' .open-look').click()
                assert page.locator("dialog.gallery").is_visible()
                assert page.locator("#gallery-title").inner_text() == name
                page.locator('.gallery-frame').click()
                assert page.locator('.gallery-frame').get_attribute('aria-pressed') == 'true'
                page.locator('.gallery-frame').click()
                page.locator('.gallery [data-size-guide]').click()
                check_sizes(page)
                issues += scan(page, args.axe, label + " size guide")
                page.keyboard.press("Escape")
                assert page.locator("dialog.gallery").is_visible()
                issues += scan(page, args.axe, label + " gallery")
                check_sharing(page)
                if label == 'mobile':
                    swipe(page, ".gallery-stage", "left")
                    assert page.locator(".gallery-frame.closeup").count() == 1
                    swipe(page, ".gallery-stage", "right")
                for j in range(8):
                    assert page.locator("#gallery-title").inner_text() == NAMES[j//2]
                    assert page.locator(".gallery .save-card").get_attribute("download") == f"Vannriti-{NAMES[j//2]}.jpg"
                    page.locator(".gallery-frame img").evaluate("img => img.decode()")
                    if args.shots and (j % 2 or j == 0):
                        page.wait_for_timeout(340)
                        page.screenshot(path=OUT / f"{label}-photo-{j}.png")
                    page.keyboard.press("ArrowRight")
                assert page.locator("#gallery-title").inner_text() == NAMES[0]
                page.keyboard.press("Escape")
                assert page.locator("dialog[open]").count() == 0
                assert page.locator(target + ' .open-look').evaluate("el => document.activeElement===el")
        page.locator("footer [data-info]").click()
        assert page.locator(".info-panel").is_visible()
        page.locator(".info-panel .close").click()
        print(label, "carousel, navigation, gallery, keyboard, dialogs and focus passed", flush=True)
    page.emulate_media(reduced_motion="reduce")
    go(page, '#kumkum')
    page.set_viewport_size({"width": 1280, "height": 800})
    assert page.locator(".stack .portraits").count() == 0
    assert page.locator(".look .portraits").count() == 4
    assert page.evaluate("getComputedStyle(document.documentElement).scrollBehavior") == "auto"
    assert not page.evaluate("document.getAnimations().length")
    print("Reduced motion passed", flush=True)
    assert not issues, issues


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default=URL, help="local or deployed site address")
    parser.add_argument("--browser", choices=["chromium","webkit","firefox"], default="chromium")
    parser.add_argument("--links-only", action="store_true")
    parser.add_argument("--shots", action="store_true")
    parser.add_argument("--axe", type=Path, help="optional path to a local axe.min.js")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        flags = ["--no-zygote","--single-process","--disable-gpu"] if args.browser == "chromium" else []
        browser = getattr(p,args.browser).launch(headless=True, args=flags)
        page = browser.new_page(has_touch=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda res: errors.append(str(res.status) + " " + res.url) if res.status >= 400 else None)
        page.set_default_timeout(5500)
        try:
            if not args.links_only:
                run(page, args)
            check_links(page, args.url)
            assert not errors, errors
        except Exception:
            page.screenshot(path=OUT / "failure.png")
            print("Errors", errors, "URL", page.url)
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
