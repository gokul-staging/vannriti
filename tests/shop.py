"""Exercise Studio's stock controls, the static shop and the Instagram handoff, offline."""
import argparse
import json
from pathlib import Path
from subprocess import Popen, PIPE
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'previews'
OUT.mkdir(exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('--axe',type=Path)
parser.add_argument('--port',type=int,default=4197)
args=parser.parse_args()
base=f'http://127.0.0.1:{args.port}'
server=Popen(['node','scripts/preview-studio.mjs',str(args.port)],cwd=ROOT,stdout=PIPE,text=True)
errors=[]
widths=[320,360,375,390,430,520,610,700,701,755,761,800,850,941,1024,1061,1152,1280,1440,1920]


def data(path):
    with urlopen(base+path,timeout=5) as response:
        return json.load(response)


def axe(page,label):
    if not args.axe:
        return
    if not page.evaluate('!!window.axe'):
        page.evaluate(args.axe.read_text())
    found=page.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',
      values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},resultTypes:['violations']})).violations
      .map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])])""")
    if found:
        print('Accessibility',label,found,flush=True)
        errors.append('Accessibility '+label)


def shot(page,name):
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(120)
    page.screenshot(path=OUT/(name+'.png'),animations='disabled')


def sizing(page,name):
    for w in widths:
        page.set_viewport_size({'width':w,'height':850 if w<1000 else 940})
        page.wait_for_timeout(50)
        problems=page.evaluate("""() => [document.documentElement,...document.querySelectorAll(
         'dialog[open],.selection,.size-options,.stock-row,.preview-bar,.product-copy,.sizes,.filter,.cta,.masthead'
        )].filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.clientWidth,el.scrollWidth])""")
        assert not problems,(name,w,problems)
        if w in [390,1440]:
            shot(page,name+'-'+str(w))
        if name=='open-lookbook':
            assert page.locator('.header-inner').evaluate("""el=>{
              const bounds=Array.from(el.children,c=>c.getBoundingClientRect()).filter(r=>r.width&&r.height)
              return bounds.every((r,i)=>r.right<=innerWidth+1 && (!i||r.left>=bounds[i-1].right-1))
            }"""),('header',w)
    page.set_viewport_size({'width':1440,'height':950})


def observe(page):
    page.set_default_timeout(5000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
    page.on('dialog',lambda d:d.accept())
    page.emulate_media(reduced_motion='reduce')


def run(b):
    ctx=b.new_context(viewport={'width':1440,'height':950},has_touch=True)
    # The browser never contacts Instagram and never touches a person's clipboard.
    ctx.route('https://**',lambda route:route.fulfill(body='<title>External link stub</title>',content_type='text/html'))
    ctx.add_init_script("""Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText:text=>{window.tapped=navigator.userActivation.isActive;
        if(window.denied)return Promise.reject(new Error('NotAllowedError'));
        window.copied=text; return Promise.resolve();}}});
      document.addEventListener('click',ev=>{const a=ev.target.closest('.direct');
        if(a){ev.preventDefault(); window.opened=a.href;}},true);
    """)
    admin=ctx.new_page()
    client=ctx.new_page()
    observe(admin)
    observe(client)
    dom=admin.locator
    el=client.locator
    frame=admin.frame_locator('iframe')
    act=lambda a:dom('[data-act="'+a+'"]').first.click()
    field=lambda p:dom('[data-field="'+p+'"]')
    navigation=lambda name:dom('[data-nav="'+name+'"]').click()
    def start():
        admin.goto(base+'/admin/')
        act('local')
        navigation('inventory')
    def publish():
        act('preview')
        frame.locator('.piece').first.wait_for()
        act('publish')
        dom('.tiles').first.wait_for()
        dom('#notice').filter(has_text='has been updated').wait_for()
    def shop(path=''):
        client.goto(base+'/shop/'+path)
        client.wait_for_load_state('load')
    def click_size(size):
        el('.size[data-size="'+size+'"]').click()
    def close_piece():
        el('.product>.close').click()
        client.wait_for_function("location.hash===''")
    try:
        original=data('/catalog.json')
        start()
        # Use only isolated localhost publications, even if tests run after launch.
        if field('site.ordersOpen').is_checked():
            field('site.ordersOpen').uncheck()
        for b in dom('.size-options [aria-pressed=true]').all():
            b.click()
        if not dom('[data-act=save]').is_disabled():
            publish()
            navigation('inventory')
        shop()
        assert el('.piece').count()==4 and el('.prepare, .product, .direct, script').count()==0
        assert not data('/shop/stock.json')['open']
        assert not field('site.ordersOpen').is_checked()
        assert dom('.size-options button[aria-pressed=true]').count()==0
        axe(client,'closed')
        # Different stock per garment, including a whole dress override.
        for i,j in [(0,0),(0,2),(0,3),(1,1),(1,2),(2,4)]:
            act(f'stock:{i}:{j}')
        act('edit:1')
        assert dom('[data-act="stock:1:2"]').get_attribute('aria-pressed')=='true'
        act('stock:1:3')
        shot(admin,'shop-dress-edit')
        navigation('inventory')
        assert dom('[data-act="stock:1:3"]').get_attribute('aria-pressed')=='true'
        act('edit:2')
        field('looks.2.status').select_option('soon')
        assert dom('.stock-override').is_visible()
        navigation('inventory')
        act('save')
        dom('.sync').filter(has_text='Draft saved').wait_for()
        start()
        assert dom('.size-options button[aria-pressed=true]').count()==7
        assert not data('/shop/stock.json')['items']
        axe(admin,'inventory')
        sizing(admin,'studio-inventory')
        act('test-shop')
        frame.locator('[data-piece=kumkum] a').click()
        frame.locator('[data-size=M]').click()
        frame.locator('.prepare').click()
        frame.locator('.message').wait_for()
        assert 'Collection: Kumkum' in frame.locator('.message').input_value()
        assert frame.locator('.direct').is_visible()
        assert frame.locator('body').evaluate("()=>window.opened")=='https://ig.me/m/vannriti'
        assert frame.locator('body').evaluate("()=>window.copied") == frame.locator('.message').input_value()
        assert dom('[data-act=publish]').count()==0
        assert not data('/shop/stock.json')['open']
        shot(admin,'studio-test-order')
        act('close')
        assert not field('site.ordersOpen').is_checked()
        field('site.ordersOpen').check()
        act('preview')
        frame.locator('.piece').first.wait_for()
        dom('.preview-switch').click()
        frame.locator('#kumkum .shop-dress').click()
        frame.locator('.product[open]').wait_for()
        assert frame.locator('#piece-title').text_content()=='Kumkum'
        frame.locator('[data-size=M]').click()
        frame.locator('.prepare').click()
        frame.locator('.message').wait_for()
        assert frame.locator('.direct').is_hidden()
        assert frame.locator('body').evaluate("()=>!window.opened && !window.copied")
        act('phone')
        shot(admin,'studio-shop-preview')
        act('desktop')
        act('publish')
        dom('.tiles').first.wait_for()
        dom('#notice').filter(has_text='has been updated').wait_for()
        assert [x['sizes'] for x in data('/shop/stock.json')['items']]==[['XS','M','L'],['S','M','L']]
        print('Studio inventory, per-dress control, save/reopen, private simulation and publication passed.',flush=True)

        client.goto(base+'/')
        assert el('.shop-dress').count()==2 and el('.open-look').count()==4
        assert el('.shop-dress').first.get_attribute('href')=='https://shop.vannriti.app/#panithuli'
        assert 'coming soon' not in el('.announcement').inner_text().lower()
        assert el('.availability').all_text_contents()==['Coming soon','Sold out']
        sizing(client,'open-lookbook')
        axe(client,'lookbook')
        el('#kumkum').scroll_into_view_if_needed()
        shot(client,'lookbook-order')
        el('#kumkum .open-look').click()
        assert 'Kumkum' in el('#gallery-title').text_content()
        el('.gallery .close').click()
        shop()
        assert el('.badge').all_text_contents()==['Coming soon','Sold out']
        sizing(client,'shop-grid')
        axe(client,'collection')
        el('.piece-link').nth(2).click()
        assert el('.product[open] .size:disabled').count()==5 and el('.product .prepare').count()==0
        close_piece()
        el('.piece-link').last.click()
        assert el('.product[open] .size:disabled').count()==5 and el('.product .prepare').count()==0
        client.keyboard.press('Escape')
        client.wait_for_function("location.hash===''")
        el('.filter select').select_option('XL')
        assert el('.piece:visible').count()==0 and el('.empty').is_visible()
        el('.empty button').click()
        assert el('.piece:visible').count()==4
        el('.filter select').select_option('S')
        assert el('.piece:visible').count()==1
        el('[data-piece=kumkum] a').click()
        assert el('[data-size=S]').get_attribute('aria-pressed')=='true'
        close_piece()
        el('.filter select').select_option('')
        el('[data-piece=kumkum] a').click()
        assert el('.prepare').is_disabled() and el('[data-size=XL]').is_disabled()
        el('.thumbs button').last.click()
        assert el('.product-image img').get_attribute('src').endswith('kumkum-print.webp')
        el('.thumbs button').first.click()
        click_size('M')
        el('.stepper button').last.click()
        assert el('output').text_content()=='2'
        el('.product .guide').click()
        el('.units button').last.click()
        assert el('td').first.inner_text()=='81.3–86.4'
        axe(client,'size chart')
        client.keyboard.press('Escape')
        assert el('.product').is_visible() and el('.chart').is_hidden()
        sizing(client,'shop-selection')
        axe(client,'product')
        el('.prepare').click()
        client.wait_for_function('window.opened')
        assert client.evaluate('window.tapped && window.opened')=='https://ig.me/m/vannriti'
        success=client.evaluate('window.copied')
        assert success==el('.message').input_value()
        for part in ['Hi Vannriti! ❤️','🌸 Collection: Kumkum','📏 Size: M','🎨 Colour: Deep red','🛍️ Quantity: 2','availability and pricing?']:
            assert part in success,part
        shot(client,'shop-order-copied')
        axe(client,'copied')
        click_size('L')
        assert el('.handoff').is_hidden() and el('.message').input_value()==''
        client.set_viewport_size({'width':390,'height':844})
        client.evaluate("window.denied=true;window.opened=''")
        el('.prepare').click()
        el('.direct').wait_for()
        assert client.evaluate("window.opened===''")
        assert el('.message').evaluate('t=>t.selectionEnd-t.selectionStart===t.value.length')
        assert el('.direct').evaluate('a=>a.getBoundingClientRect().bottom<=innerHeight')
        shot(client,'shop-copy-blocked-mobile')
        assert 'Size: L' in el('.message').input_value()
        assert el('.profile-help a').get_attribute('href')=='https://www.instagram.com/vannriti/'
        sizing(client,'shop-manual')
        axe(client,'manual')
        el('.direct').click()
        assert client.evaluate('window.opened')=='https://ig.me/m/vannriti'
        close_piece()
        shop('#panithuli')
        el('.product[open]').wait_for()
        assert el('#piece-title').text_content()=='Panithuli'
        assert el('[data-size=S]').is_disabled() and not el('[data-size=XS]').is_disabled()
        print('Size filter, dress deep links, gallery, chart, quantity, clipboard success and denied fallback passed.',flush=True)

        start()
        act('stock:0:2')
        publish()
        click_size('M')
        client.evaluate("window.opened=''")
        el('.prepare').click()
        el('.refresh').wait_for()
        assert not client.evaluate('window.opened') and el('.direct').is_hidden()
        el('.refresh').click()
        el('.product[open]').wait_for()
        assert el('[data-size=M]').is_disabled()
        click_size('L')
        client.route('**/stock.json',lambda route:route.fulfill(body='{}',status=200))
        el('.prepare').click()
        el('.refresh').wait_for()
        assert not client.evaluate('window.opened')
        client.unroute('**/stock.json')
        client.reload()
        el('.product[open]').wait_for()
        click_size('L')
        client.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined})")
        el('.prepare').click()
        el('.direct').wait_for()
        assert not client.evaluate('window.opened')
        start()
        navigation('sizes')
        field('sizes.0.0').fill('XXS')
        act('remove:sizes:3')
        navigation('inventory')
        assert dom('.size-options button[aria-pressed=true]').count()==3
        field('site.ordersOpen').uncheck()
        publish()
        after=data('/catalog.json')
        assert after['looks'][0]['availableSizes']==[] and after['looks'][1]['availableSizes']==['S','M']
        assert not data('/shop/stock.json')['open']
        assert after['reviews']==original['reviews']
        shop()
        client.reload()
        assert not el('.product').count()
        print(f'Stale stock blocked, missing clipboard, label changes, pause and {len(widths)} responsive widths passed.',flush=True)
        assert not errors,errors
    except Exception:
        print(errors,flush=True)
        shot(admin,'inventory-failure')
        shot(client,'shop-failure')
        raise
    finally:
        ctx.close()


try:
    assert base in server.stdout.readline()
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--no-zygote','--single-process','--disable-gpu'])
        try:
            run(browser)
        finally:
            browser.close()
finally:
    server.terminate()
    server.wait(timeout=5)
