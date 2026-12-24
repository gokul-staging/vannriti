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
         'dialog[open],.order-body,.message-card,.message-tools,.message,.selection,.size-options,.stock-row,.preview-bar,.product-copy,.sizes,.filter,.cta,.masthead,.price-row,.price-grid,.price-toolbar'
        )].filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.clientWidth,el.scrollWidth])""")
        assert not problems,(name,w,problems)
        if w in [390,1440]:
            shot(page,name+'-'+str(w))
        if name in ['shop-preview','shop-manual']:
            assert page.locator('.message').evaluate(
                'el=>el.scrollHeight<=el.clientHeight+1'
            ),('preview clipped',w)
            assert page.locator('.explain').evaluate(
                'p=>p.offsetHeight<=Math.ceil(parseFloat(getComputedStyle(p).lineHeight))'
            ),('instruction wrapped',w)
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
    opened=[]
    def intercept_chat(route):
        opened.append(route.request.url)
        # A 204 leaves the product visible, as when the mobile app handles the link.
        route.fulfill(status=204)
    ctx.route('https://ig.me/**',intercept_chat)
    def review_order(scope,success=True):
        assert not opened and scope.locator('.order').is_hidden()
        scope.locator('.review-order').click()
        scope.locator('.order-preview[open] .message').wait_for()
        scope.locator('.copy-check' if success else '.copy-help').wait_for()
        assert not opened and scope.locator('.profile-help').is_hidden()
        assert scope.locator('.order').inner_text()=='Order in Instagram'
        assert scope.locator('.explain strong').all_inner_texts()==['Paste','Send']
        assert scope.locator('.order').is_enabled()
        if success:
            assert scope.locator('#order-title').inner_text()=='Copied!'
            assert scope.locator('.message').input_value()==scope.locator('body').evaluate('()=>window.copied')
        else:
            assert scope.locator('.copy-check').is_hidden() and 'Copied' not in scope.locator('#order-title').inner_text()
    def back_to_order(scope):
        scope.locator('.edit-order').click()
        scope.locator('.order-preview').wait_for(state='hidden')
        assert scope.locator('.review-order').is_visible()
    def order_in_chat(scope):
        assert not opened,opened
        with ctx.expect_event('request',predicate=lambda r:r.url.startswith('https://ig.me/'),timeout=5000):
            scope.locator('.order').click()
        scope.locator('.profile-help').wait_for()
        assert opened==['https://ig.me/m/vannriti'],opened
        opened.clear()
    ctx.add_init_script("""Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText:text=>{window.tapped=navigator.userActivation.isActive;
        if(window.denied)return Promise.reject(new Error('NotAllowedError'));
        window.copied=text; return Promise.resolve();}}});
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
    def price(look,size):
        return dom(f'input[data-price="{look}"][data-size="{size}"]')
    def close_piece():
        if el('.order-preview[open]').count():
            el('.order-preview .close').click()
        el('.product>.close').click()
        client.wait_for_function("location.hash===''")
    try:
        original=data('/catalog.json')
        start()
        # The price list has its own version and save button. It must never
        # become part of either the shop stock or the public catalog.
        original_stock=data('/shop/stock.json')
        navigation('prices')
        dom('#price-count').filter(has_text='0 of 20').wait_for()
        assert dom('[data-act=preview]').is_hidden() and dom('[data-act=save]').is_hidden()
        assert dom('[data-act=save-prices]').is_disabled()
        price('kumkum','M').fill('10.999')
        act('save-prices')
        assert price('kumkum','M').get_attribute('aria-invalid')=='true'
        price('kumkum','M').fill('₹1,249.50')
        dom('[data-price-row="1"] .fill-prices').click()
        assert price('kumkum','M').input_value()=='1249.50'
        assert price('kumkum','XL').input_value()=='1249.50'
        assert price('manjal','XL').input_value()==''
        price('kumkum','XS').fill('999')
        price('panithuli','M').fill('789')
        price('manjal','XL').fill('795.5')
        price('aazhi','S').fill('899')
        axe(admin,'private prices')
        sizing(admin,'studio-prices')
        act('save-prices')
        dom('[data-act=save-prices][disabled]').wait_for()
        assert price('manjal','XL').input_value()=='795.50'
        assert data('/catalog.json')==original and data('/shop/stock.json')==original_stock
        start()
        dom('.stock-head [data-act="page:prices"]').click()
        assert price('kumkum','M').input_value()=='1249.50'
        assert price('kumkum','XS').input_value()=='999'
        assert price('panithuli','M').input_value()=='789'
        price('kumkum','XS').fill('')
        admin.keyboard.press('Control+s')
        dom('[data-act=save-prices][disabled]').wait_for()
        navigation('collection')
        act('move:looks:1:-1')
        act('edit:0')
        act('dress-prices:0')
        assert dom('input[data-price]').first.get_attribute('data-price')=='kumkum'
        assert price('kumkum','XS').input_value()==''
        assert price('kumkum','M').input_value()=='1249.50'
        navigation('sizes')
        field('sizes.2.0').fill('MED')
        navigation('prices')
        assert price('kumkum','MED').input_value()==''
        price('aazhi','XS').fill('850')
        act('save-prices')
        dom('[data-act=save-prices][disabled]').wait_for()
        navigation('inventory')
        assert dom('.sync').inner_text()=='Unsaved changes'
        # Reset only the in-memory unsaved catalog; private prices survive.
        start()
        navigation('prices')
        assert price('kumkum','M').input_value()=='1249.50'
        assert price('aazhi','XS').input_value()=='850'
        navigation('inventory')
        assert dom('[data-act=save]').is_disabled()
        print('Private prices, fill, currency validation, separate saves, dress order and exact size labels passed.',flush=True)
        # Use only isolated localhost publications, even if tests run after launch.
        if field('site.ordersOpen').is_checked():
            field('site.ordersOpen').uncheck()
        # Every deselection changes the indices of the remaining matches.
        stocked=dom('.size-options [aria-pressed=true]')
        for _ in range(stocked.count()):
            stocked.first.click()
        if not dom('[data-act=save]').is_disabled():
            publish()
            navigation('inventory')
        shop()
        assert el('.piece').count()==4 and el('.order, .product, script').count()==0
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
        assert frame.locator('body').evaluate("()=>!window.copied")
        review_order(frame)
        assert 'Collection: Kumkum' in frame.locator('body').evaluate("()=>window.copied")
        order_in_chat(frame)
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
        frame.locator('.review-order').click()
        frame.locator('.message').wait_for()
        assert frame.locator('#order-title').inner_text()=='Order preview'
        assert frame.locator('.order').is_disabled() and frame.locator('.recopy').is_hidden()
        assert 'Collection: Kumkum' in frame.locator('.message').input_value()
        assert not opened and frame.locator('body').evaluate("()=>!window.copied")
        act('phone')
        shot(admin,'studio-shop-preview')
        act('desktop')
        act('publish')
        dom('.tiles').first.wait_for()
        dom('#notice').filter(has_text='has been updated').wait_for()
        assert [x['sizes'] for x in data('/shop/stock.json')['items']]==[['XS','M','L'],['S','M','L']]
        assert '1249.50' not in json.dumps(data('/catalog.json')) and '124950' not in json.dumps(data('/shop/stock.json'))
        navigation('prices')
        assert price('kumkum','M').input_value()=='1249.50'
        navigation('overview')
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
        assert el('.product[open] .size:disabled').count()==5 and el('.product .order').count()==0
        close_piece()
        el('.piece-link').last.click()
        assert el('.product[open] .size:disabled').count()==5 and el('.product .order').count()==0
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
        assert not client.evaluate('window.copied') and not opened
        review_order(client)
        order_in_chat(client)
        assert 'Size: S' in client.evaluate('window.copied')
        close_piece()
        client.evaluate('window.denied=true')
        el('[data-piece=kumkum] a').click()
        review_order(client,False)
        assert not opened and 'Size: S' in el('.message').input_value()
        client.evaluate('window.denied=false')
        el('.recopy').click()
        el('.copy-check').wait_for()
        assert el('.message').input_value()==client.evaluate('window.copied') and not opened
        close_piece()
        el('.filter select').select_option('')
        el('[data-piece=kumkum] a').click()
        assert el('.review-order').is_disabled() and el('[data-size=XL]').is_disabled()
        assert el('.order').is_hidden()
        assert 'Crossed-out' not in el('.product').inner_text()
        el('.thumbs button').last.click()
        assert el('.product-image img').get_attribute('src').endswith('kumkum-print.webp')
        el('.thumbs button').first.click()
        # A previous order tap cannot launch chat after the buyer changes size.
        held=[]
        client.route('**/stock.json',lambda route:held.append(route))
        click_size('S')
        review_order(client)
        with client.expect_request('**/stock.json'):
            el('.order').click()
        assert el('.order').is_disabled()
        back_to_order(client)
        click_size('M')
        assert 'Size: S' in client.evaluate('window.copied')
        with client.expect_response('**/stock.json'):
            held.pop().fulfill(json=data('/shop/stock.json'))
        client.unroute('**/stock.json')
        assert client.evaluate('window.tapped') and not opened
        review_order(client)
        assert 'Size: M' in client.evaluate('window.copied') and 'Quantity: 1' in client.evaluate('window.copied')
        client.keyboard.press('Escape')
        el('.order-preview').wait_for(state='hidden')
        assert el('.product').is_visible() and el('[data-size=M]').get_attribute('aria-pressed')=='true'
        el('.stepper button').last.click()
        assert el('output').text_content()=='2'
        assert 'Quantity: 1' in client.evaluate('window.copied') and not opened
        el('.product .guide').click()
        el('.units button').last.click()
        assert el('td').first.inner_text()=='81.3–86.4'
        axe(client,'size chart')
        client.keyboard.press('Escape')
        assert el('.product').is_visible() and el('.chart').is_hidden()
        sizing(client,'shop-selection')
        axe(client,'product')
        review_order(client)
        sizing(client,'shop-preview')
        axe(client,'order preview')
        success=client.evaluate('window.copied')
        assert '1249' not in success and '₹' not in success
        assert el('.message').is_visible() and not opened
        for part in ['Hi Vannriti! ❤️','🌸 Collection: Kumkum','📏 Size: M','🎨 Colour: Deep red','🛍️ Quantity: 2','availability and pricing?']:
            assert part in success,part
        client.evaluate("window.copied='other text'")
        el('.recopy').click()
        el('.copy-check').wait_for()
        assert client.evaluate('window.copied')==success and not opened
        order_in_chat(client)
        shot(client,'shop-order-copied')
        axe(client,'copied')
        back_to_order(client)
        assert el('output').text_content()=='2'
        client.set_viewport_size({'width':390,'height':844})
        client.evaluate("window.denied=true")
        click_size('L')
        review_order(client,False)
        assert client.evaluate('window.copied')==success and not opened
        el('.message').click()
        assert el('.message').evaluate('t=>t.selectionEnd-t.selectionStart===t.value.length')
        el('.order').scroll_into_view_if_needed()
        shot(client,'shop-copy-blocked-mobile')
        assert 'Size: L' in el('.message').input_value()
        assert el('.profile-help a').get_attribute('href')=='https://www.instagram.com/vannriti/'
        sizing(client,'shop-manual')
        axe(client,'manual')
        order_in_chat(client)
        close_piece()
        client.evaluate('window.denied=false')
        shop('#panithuli')
        el('.product[open]').wait_for()
        assert el('#piece-title').text_content()=='Panithuli'
        assert el('[data-size=S]').is_disabled() and not el('[data-size=XS]').is_disabled()
        print('Size filter, dress deep links, gallery, chart, quantity, clipboard success and denied fallback passed.',flush=True)

        start()
        act('stock:0:2')
        publish()
        click_size('M')
        review_order(client)
        client.route('**/stock.json',lambda route:route.fulfill(body='not-json'))
        el('.order').click()
        el('.order-error').wait_for()
        assert el('.order').is_enabled() and not opened and el('.profile-help').is_hidden()
        assert el('.message').input_value()==client.evaluate('window.copied')
        client.unroute('**/stock.json')
        el('.order').click()
        el('.refresh').wait_for()
        assert not opened and el('.order').is_hidden() and el('.review-order').is_hidden()
        el('.refresh').click()
        el('.product[open]').wait_for()
        assert el('[data-size=M]').is_disabled()
        click_size('L')
        client.route('**/stock.json',lambda route:route.fulfill(body='{}',status=200))
        review_order(client)
        el('.order').click()
        el('.refresh').wait_for()
        assert not opened
        client.unroute('**/stock.json')
        client.reload()
        el('.product[open]').wait_for()
        client.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined})")
        click_size('L')
        review_order(client,False)
        assert not opened and 'Size: L' in el('.message').input_value()
        order_in_chat(client)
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
