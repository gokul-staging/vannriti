"""Render local previews. Start a web server for docs on port 4173 first."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / "previews"
OUT.mkdir(exist_ok=True)


def render():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            headless=True, args=["--no-zygote", "--single-process", "--disable-gpu"])
        page = browser.new_page()
        page.on("pageerror", lambda error: print("ERROR", error))
        page.on("response", lambda res: print("HTTP", res.status, res.url) if res.status >= 400 else None)
        page.goto("http://127.0.0.1:4173/", wait_until="load")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(1200)
        if "--social" in sys.argv:
            page.set_viewport_size({"width": 1200, "height": 630})
            page.add_style_tag(content="""
                .announcement,.header,.hero-actions,.photo-controls,.portal-window::after { display:none }
                .hero-inner { min-height:0; height:592px; padding:0; }
                .portal { width:426px }
                .welcome { padding-bottom:0 }
                .welcome::before { content:''; display:block; width:245px; height:45px; margin-bottom:54px;
                    background:url('assets/brand/wordmark.svg') no-repeat center / contain }
                .intro { margin-bottom:0; font-size:18px }
                .butterfly img { animation:none }
                .arch-outline { animation:none }
            """)
            page.wait_for_timeout(450)
            page.screenshot(path=OUT.parent / "docs/assets/brand/share.jpg",
                            type="jpeg", quality=90, animations="disabled")
            browser.close()
            return
        for device, width, height in [("desktop", 1440, 900), ("mobile", 390, 844), ("laptop", 1366, 768)]:
            page.set_viewport_size({"width": width, "height": height})
            page.evaluate("document.activeElement.blur()")
            page.mouse.move(1, 1)
            page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
            page.wait_for_timeout(450)
            page.screenshot(path=OUT / f"{device}.png", animations="disabled")
            print(device, page.title(), page.locator("h1").bounding_box(), page.locator(".portal").bounding_box())
            if "--finder" in sys.argv:
                for label, selector in [("cut", ".find-print"), ("colour", "[data-options]"),
                                        ("match", "[data-print='panithuli']")]:
                    page.locator(selector).first.click()
                    if label == "match":
                        page.locator(".postcard").evaluate("img => img.decode()")
                    page.wait_for_timeout(250)
                    page.screenshot(path=OUT / f"{device}-{label}.png", animations="disabled")
                page.keyboard.press("Escape")
            if "--sections" in sys.argv:
                for name in ["collection", "panithuli", "kumkum", "aazhi", "manjal", "story", "online"]:
                    page.locator("#" + name).evaluate("node=>node.scrollIntoView({behavior:'instant',block:'start'})")
                    page.wait_for_timeout(900)
                    page.screenshot(path=OUT / f"{device}-{name}.png", animations="disabled")
                page.locator("footer [data-size-guide]").click()
                page.screenshot(path=OUT / f"{device}-sizes.png", animations="disabled")
                page.keyboard.press("Escape")
        browser.close()


if __name__ == "__main__":
    render()
