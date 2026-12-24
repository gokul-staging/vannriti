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
      hero: document.querySelector('.portal').getBoundingClientRect().height,
      images: Array.from(document.images, el=>el.complete && el.naturalWidth === 0 ? el.src : '').filter(Boolean)
    })""")
    assert dims["scroll"] <= dims["width"] + 1, dims
    assert dims["heading"] <= dims["intro"] + 1, dims
    assert dims["hero"] > 220, dims
    assert not dims["images"], dims
    assert page.locator(".header").bounding_box()["height"] >= 50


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
    page.goto(URL)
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
            page.locator(".nav [data-size-guide]").click()
            check_sizes(page)
            page.keyboard.press('Escape')
            assert not page.locator('.nav').is_visible()
    print("17 responsive layouts, chart and conversions passed", flush=True)
    for width, height, label in [(1440,900,"desktop"), (390,844,"mobile")]:
        page.set_viewport_size({"width": width, "height": height})
        go(page, "#top")
        issues += scan(page, args.axe, label)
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
                if label == 'mobile':
                    swipe(page, ".gallery-stage", "left")
                    assert page.locator(".gallery-frame.closeup").count() == 1
                    swipe(page, ".gallery-stage", "right")
                for j in range(8):
                    assert page.locator("#gallery-title").inner_text() == NAMES[j//2]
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
    parser.add_argument("--shots", action="store_true")
    parser.add_argument("--axe", type=Path, help="optional path to a local axe.min.js")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--no-zygote","--single-process","--disable-gpu"])
        page = browser.new_page(has_touch=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda res: errors.append(str(res.status) + " " + res.url) if res.status >= 400 else None)
        page.set_default_timeout(5500)
        try:
            run(page, args)
            assert not errors, errors
        except Exception:
            page.screenshot(path=OUT / "failure.png")
            print("Errors", errors, "URL", page.url)
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
