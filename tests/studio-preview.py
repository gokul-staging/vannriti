"""Render the isolated studio demo and the real sign-in page."""
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(__file__).resolve().parents[1]/'previews'
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--no-zygote','--single-process','--disable-gpu'])
    page=browser.new_page(viewport={'width':1440,'height':930},has_touch=True)
    page.set_default_timeout(5500)
    page.on("pageerror",lambda e:print("Browser error",e,flush=True))
    page.on("console",lambda m:print("Console",m.text[:220],flush=True) if m.type=="error" else None)
    def shot(name):
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(250)
        page.screenshot(path=out/('studio-'+name+'.png'),animations='disabled')
        print(name,page.title(),page.evaluate('document.body.scrollWidth'),flush=True)
    try:
        page.goto('http://127.0.0.1:4175/admin/')
        page.locator('[data-act=local]').click()
        page.locator('.tiles').wait_for()
        shot('home')
        page.locator('[data-act=preview]').click()
        frame=page.frame_locator('iframe')
        frame.locator('h1').first.wait_for()
        def measure(expected):
            bounds=page.locator('iframe').bounding_box()
            print('Preview dimensions',bounds,flush=True)
            assert abs(bounds['width']-expected)<2 and bounds['height']>page.viewport_size['height']-90
        measure(1440)
        shot('desktop-preview')
        page.locator('[data-act=phone]').click()
        measure(390)
        shot('phone-preview')
        page.locator('[data-act=desktop]').click()
        page.set_viewport_size({'width':390,'height':844})
        measure(390)
        shot('mobile-preview')
        page.locator('[data-act=close]').click()
        page.set_viewport_size({'width':1440,'height':930})
        page.locator('.tile[data-act="edit:0"]').click()
        shot('dress')
        page.locator('[data-nav=reviews]').click()
        page.locator('.heading [data-act=new-review]').click()
        shot('review')
        page.locator('[data-nav=overview]').click()
        page.set_viewport_size({'width':390,'height':844})
        shot('mobile')
        page.goto('http://127.0.0.1:4173/admin/')
        page.locator('.login').wait_for()
        shot('login-mobile')
        page.set_viewport_size({'width':1440,'height':900})
        shot('login')
    except Exception:
        shot('failure')
        raise
    finally:
        browser.close()
