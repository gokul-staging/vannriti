"""Review the real messages, photo roll and original-file viewer at common screen sizes."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse
import json

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'previews'
OUT.mkdir(exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:4173/')
parser.add_argument('--axe',type=Path)
args = parser.parse_args()
catalog = json.loads((ROOT/'docs/catalog.json').read_text())
notes = [r for r in catalog['reviews'] if r.get('kind')!='photo']
photos = [r for r in catalog['reviews'] if r.get('kind')=='photo']
errors = []
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--no-zygote','--single-process','--disable-gpu'])
    page=browser.new_page(viewport={'width':1440,'height':955},has_touch=True)
    page.set_default_timeout(6500)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:170]) if m.type=='error' else None)
    el=page.locator
    def shot(name):
        page.wait_for_timeout(170)
        page.screenshot(path=OUT/('reviews-'+name+'.png'),animations='disabled')
    def top(selector):
        el(selector).evaluate("el=>el.scrollIntoView({block:'start',behavior:'instant'})")
        page.wait_for_timeout(170)
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert el('.header').evaluate("""header=>{
          const items=[...header.querySelectorAll('.brand,.nav,.social-link,.menu-toggle')].map(x=>x.getBoundingClientRect())
          .filter(r=>r.width&&r.height).sort((a,b)=>a.left-b.left);
          return items.every((r,i)=>r.left>=0 && r.right<=innerWidth && (!i||r.left>=items[i-1].right-1))}""")
    def swipe(selector,direction):
        bounds=el(selector).bounding_box()
        client=page.context.new_cdp_session(page)
        y=int(bounds['y']+bounds['height']/2)
        for event,amount in [('touchStart',-.25),('touchMove',0),('touchMove',.25),('touchEnd',0)]:
            x=int(bounds['x']+bounds['width']*(.5+amount*direction))
            client.send('Input.dispatchTouchEvent', {'type':event,'touchPoints':[] if event=='touchEnd' else [{'x':x,'y':y}]})
        client.detach()
        page.wait_for_timeout(220)
    def accessible(where):
        if not args.axe:return
        if not page.evaluate('!!window.axe'):
            page.evaluate(args.axe.read_text())
        issues=page.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},
          resultTypes:['violations']})).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])])""")
        if issues: errors.append([where,issues])
    try:
        page.goto(args.url.rstrip('/')+'/#reviews')
        el('.review-heading').wait_for()
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(400)
        assert el('.nav [href="#reviews"]').count()==1
        assert el('.customer-note').count()==len(notes)
        assert el('.snapshot').count()==len(photos)
        if notes:
            for width,height in [(1440,955),(1280,800),(1024,768),(800,1000),(768,1024),(390,844),(360,740),(320,690),(430,932)]:
                page.set_viewport_size({'width':width,'height':height})
                top('#reviews')
                fits()
                if width in [1440,390,768,320,1280]: shot(str(width))
                top('.customer-album')
                if width in [1440,390]: shot('photos-'+str(width))
                print('Layout',width,round(el('.review-book').bounding_box()['height']),flush=True)
            for width in (1440,390):
                page.set_viewport_size({'width':width,'height':940 if width>800 else 844})
                top('#reviews')
                if len(notes)>1 and width==390:
                    swipe('.review-strip',-1)
                    assert el('.customer-note:visible .message-image img').get_attribute('src')==notes[1]['image']
                    swipe('.review-strip',1)
                control_positions=[]
                for i,review in enumerate(notes):
                    card = el('.customer-note:visible')
                    img = card.locator('.message-image img')
                    img.evaluate('img=>img.decode()')
                    assert img.get_attribute('src')==review['image']
                    assert img.evaluate("img=>getComputedStyle(img).objectFit")=='contain'
                    assert card.locator('blockquote').inner_text() in review['text']
                    assert card.locator('.note-print').get_attribute('href')=='#'+review['look']
                    if i in (1,3) and width==390:
                        top('#reviews')
                        shot(str(width)+'-'+str(i))
                    if len(notes)>1:
                        control_positions.append(el('.review-controls').evaluate('e=>e.getBoundingClientRect().top+scrollY'))
                        el('.review-controls .next').click()
                if control_positions:
                    print('Arrow movement in pixels',width,round(max(control_positions)-min(control_positions)),flush=True)
                    assert max(control_positions)-min(control_positions)<2
                top('#reviews')
                accessible(str(width)+' notes')
                el('.customer-note:visible .message-image').click()
                image=el('.review-full img')
                image.evaluate('img=>img.decode()')
                assert image.get_attribute('src')==notes[0]['image']
                shot('original-'+str(width))
                accessible(str(width)+' original')
                if len(notes)>1:
                    page.keyboard.press('ArrowRight')
                    assert image.get_attribute('src')==notes[1]['image']
                    if width==390:
                        swipe('.review-full',1)
                        assert image.get_attribute('src')==notes[0]['image']
                page.keyboard.press('Escape')
                assert not el('.review-viewer').is_visible()
                if photos:
                    top('.customer-album')
                    el('.snapshot [data-view]').first.click()
                    for item in photos:
                        image.evaluate('img=>img.decode()')
                        assert image.get_attribute('src')==item['image']
                        assert image.evaluate('img=>img.getBoundingClientRect().bottom<=innerHeight')
                        if len(photos)>1: el('.viewer-actions .next').click()
                    el('.review-viewer .close').click()
                    if el('.album-arrows .next').is_visible():
                        el('.album-arrows .next').click()
                        page.wait_for_timeout(800)
                        assert el('.photo-roll').evaluate("e=>e.scrollLeft>10")
        assert not errors, errors
        print('Messages, dress links, gallery, keyboard and viewers passed',flush=True)
    except Exception:
        print('Browser errors',errors,flush=True)
        shot('failure')
        raise
    finally:
        browser.close()
