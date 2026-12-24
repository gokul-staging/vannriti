"""Studio workflow regression test with an isolated, throwaway in-memory publisher."""
import argparse
import json
from pathlib import Path
from subprocess import Popen, PIPE
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'previews'
OUT.mkdir(exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument('--axe', type=Path)
parser.add_argument('--port', type=int, default=4196)
parser.add_argument('--browser', choices=['chromium','webkit','firefox'], default='chromium')
args = parser.parse_args()
url = 'http://127.0.0.1:' + str(args.port)
server = Popen(['node', 'scripts/preview-studio.mjs', str(args.port)], cwd=ROOT, stdout=PIPE, text=True)


def live():
    with urlopen(url + '/catalog.json', timeout=5) as res:
        return json.load(res)


def test(page):
    errors = []
    page.set_default_timeout(6500)
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: errors.append(msg.text[:220]) if msg.type == 'error' else None)
    page.on('dialog', lambda dialog: dialog.accept())
    dom = page.locator
    act = lambda a: dom('[data-act="' + a + '"]').first.click()
    field = lambda path: dom('[data-field="' + path + '"]')
    nav = lambda name: dom('[data-nav="' + name + '"]').click()

    def shot(name):
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(150)
        prefix = '' if args.browser == 'chromium' else args.browser + '-'
        page.screenshot(path=OUT / (prefix + 'studio-' + name + '.png'), animations='disabled')

    def checkwidth():
        excess = page.evaluate('document.documentElement.scrollWidth - innerWidth')
        assert excess <= 1, (page.title(), page.viewport_size, excess)

    def axe(name):
        if not args.axe:
            return
        # Test the settled colors, not a partially transparent frame of a reveal.
        if name == 'published':
            page.evaluate('document.fonts.ready')
            page.wait_for_function("""() => [...document.querySelectorAll('.reveal.in-view, .welcome > *')]
                .every(el => getComputedStyle(el).opacity === '1')""")
        if not page.evaluate('!!window.axe'):
            page.evaluate(args.axe.read_text())
        result = page.evaluate("""async () => (await window.axe.run(document,{
          runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},
          resultTypes:['violations']
        })).violations.map(v=>[v.id, v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])])""")
        if result:
            print('Accessibility issue in ' + name, result, flush=True)
            errors.append('Accessibility ' + name)

    def upload(path, file, mode, screenshot=''):
        page.locator('[data-act="file:' + path + ':' + mode + '"]').first.click()
        dom('#filePicker').set_input_files(str(ROOT/'docs/assets'/file))
        dom('#modal[open] .apply-crop').wait_for()
        checkwidth()
        key = 0 if mode != 'extra' else 1
        value = '120' if mode in ['model', 'fabric'] else '12'
        dom('[data-slider="'+str(key)+'"]').fill(value)
        if screenshot:
            shot(screenshot)
            axe(screenshot)
        dom('.apply-crop').click()
        dom('.crop-dialog[open]').wait_for(state='hidden')
        dom('[data-drop="'+path+'"] .drop img').wait_for()
        assert dom('[data-drop="'+path+'"] .drop img').get_attribute('src').startswith('blob:')

    def save():
        act('save')
        dom('.sync').filter(has_text='Draft saved').wait_for()
        dom('#progress').wait_for(state='hidden')

    def start():
        page.goto(url + '/admin/')
        act('local')
        dom('.tiles').wait_for()

    def preview():
        act('preview')
        iframe = page.frame_locator('iframe')
        iframe.locator('h1').first.wait_for()
        iframe.locator('.find-print').wait_for()
        return iframe

    def publish():
        act('publish')
        dom('dialog[open]').wait_for(state='hidden')
        dom('.tiles').wait_for()
        dom('#notice').filter(has_text='has been updated').wait_for()

    try:
        page.goto(url+'/admin/')
        axe('preview-login')
        start()
        original = live()
        assert len(original['looks']) == 4
        n = len(original['reviews'])
        path = 'reviews.'+str(n)+'.'
        messages = [r for r in original['reviews'] if r.get('kind')!='photo']
        photos = [r for r in original['reviews'] if r.get('kind')=='photo']
        axe('overview')
        for key in ['collection','inventory','media','website','sizes','history','access','reviews']:
            nav(key)
            dom('h1').wait_for()
            dom('#progress').wait_for(state='hidden')
            checkwidth()
            axe(key)
        assert dom('.review-tile').count()==n
        shot('reviews-list')
        if len(messages)>1 and photos:
            initial = [r['image'] for r in messages]
            act('move-note:0:1')
            assert dom('.review-open img').first.get_attribute('src').endswith(initial[1])
            act('move-note:0:1')
            act('review:0')
            assert field('reviews.0.text').input_value()==messages[0]['text']
            shot('message-edit')
            nav('reviews')
            firstPhoto = original['reviews'].index(photos[0])
            act('review:'+str(firstPhoto))
            assert field('reviews.'+str(firstPhoto)+'.text').input_value()==photos[0]['text']
            shot('photo-edit')
            nav('reviews')
        act('new-review')
        upload(path+'image', 'brand/size-chart.png', 'review', 'crop')
        field(path+'label').fill('Local test')
        field(path+'text').fill('Example screenshot for testing only.')
        field(path+'look').select_option('panithuli')
        assert field(path+'visible').is_disabled()
        field(path+'confirmed').check()
        field(path+'visible').check()
        field(path+'confirmed').uncheck()
        assert field(path+'visible').is_disabled() and not field(path+'visible').is_checked()
        field(path+'confirmed').check()
        field(path+'visible').check()
        act('crop:'+path+'image:review')
        dom('.apply-crop').click()
        dom('.crop-dialog[open]').wait_for(state='hidden')
        assert not field(path+'confirmed').is_checked()
        assert not field(path+'visible').is_checked()
        save()
        assert live() == original
        start()
        f = preview()
        assert f.locator('.customer-note').count() == len(messages)
        act('close')
        nav('reviews')
        act('review:'+str(n))
        assert field(path+'label').input_value() == 'Local test'
        field(path+'confirmed').check()
        field(path+'visible').check()
        print('Private review, consent, recropping and draft reload passed', flush=True)

        nav('collection')
        act('new')
        field('looks.4.name').fill('Studio test')
        field('looks.4.colour').fill('Rose')
        field('looks.4.description').fill('This is an isolated local example.')
        field('looks.4.features').fill('Short sleeves' + chr(10) + 'Printed cotton')
        field('looks.4.status').select_option('soon')
        upload('looks.4.photo', 'looks/aazhi.webp', 'model', 'frame')
        upload('looks.4.detail', 'looks/manjal-detail.webp', 'fabric')
        upload('looks.4.extra.0.src', 'looks/kumkum.webp', 'extra')
        field('looks.4.extra.0.alt').fill('Test gallery photo')
        act('feature:4')
        nav('sizes')
        field('sizes.0.1').fill('30-32')
        nav('website')
        field('site.announcement').fill('TEST ONLY')
        nav('collection')
        assert dom('.piece-main strong').first.inner_text() == 'Studio test'
        f = preview()
        assert f.locator('#reviews').count() == 1 and f.locator('.look').count() == 5
        assert f.locator('#collection-label').text_content() == 'Five colours, five stories.'
        assert f.locator('.availability').inner_text() == 'Coming soon'
        assert f.locator('#featured img').first.get_attribute('src').startswith('blob:')
        f.locator('.find-print').click()
        f.locator('[data-options]').first.click()
        f.locator('[data-print]').first.click()
        f.locator('.postcard').wait_for()
        assert f.locator('.postcard').get_attribute('src').startswith('blob:')
        assert f.locator('.postcard').evaluate('img=>img.decode().then(()=>img.naturalWidth)') == 1080
        f.locator('.finder .close').click()
        f.locator('.open-look').first.click()
        f.locator('.gallery .next').click()
        f.locator('.gallery .next').click()
        assert f.locator('.gallery-frame img').get_attribute('alt') == 'Test gallery photo'
        f.locator('.gallery .close').click()
        assert f.locator('.customer-note').count() == len(messages)+1
        f.locator('.review-strip .message-image').first.click()
        f.locator('.review-viewer[open]').wait_for()
        f.locator('.review-viewer .close').click()
        assert live() == original
        publish()
        updated = live()
        assert len(updated['looks']) == 5 and len(updated['reviews']) == n+1
        assert updated['sizes'][0][1] == '30–32'
        print('New dress, generated card, gallery, review lightbox, sizing and publishing passed', flush=True)
        page.goto(url+'/')
        dom('.review-strip').scroll_into_view_if_needed()
        assert dom('.message-image img').first.evaluate('e=>e.decode().then(()=>e.naturalWidth)') > 0
        assert dom('.size-panel [download]').count() == 0
        assert dom('.look').count() == 5
        assert dom('#featured img').evaluate('e=>e.decode().then(()=>e.naturalWidth)') > 0
        axe('published')
        shot('public-review')
        start()
        nav('access')
        dom('input[name="editor"]').fill('example@example.test')
        dom('#invite button').click()
        assert not dom('[data-act^="remove-editor:"]').count()
        act('access:1')
        dom('text=Access revoked').wait_for()
        page.set_viewport_size({'width':320,'height':730})
        checkwidth()
        shot('revoked-editor')
        act('access:1')
        dom('text=Access revoked').wait_for(state='hidden')
        assert not dom('[data-act^="remove-editor:"]').count()
        act('access:1')
        act('remove-editor:1')
        dom('text=example@example.test').wait_for(state='hidden')
        assert dom('.person').count()==1
        page.set_viewport_size({'width':1376,'height':920})
        dom('input[name="editor"]').fill('example@example.test')
        dom('#invite button').click()
        dom('text=example@example.test').wait_for()
        assert dom('.person').count()==2
        nav('history')
        act('restore:1')
        dom('.tiles').wait_for()
        f = preview()
        assert f.locator('.customer-note').count() == len(messages) and f.locator('.look').count() == 4
        publish()
        assert live() == original
        print('Static site, editor grant/revoke/restore/removal/reinvite and history restore passed', flush=True)
        for w in [320, 360, 375, 390, 430, 520, 540, 680, 768, 850, 920, 1024, 1061, 1280, 1440]:
            page.set_viewport_size({'width':w, 'height':844})
            def section(key):
                if w <= 1060:
                    dom('.hamburger').click()
                nav(key)
                dom('#progress').wait_for(state='hidden')
                checkwidth()
            for key in ['overview', 'collection', 'inventory', 'website', 'sizes', 'history', 'access', 'reviews']:
                section(key)
            section('overview')
            act('edit:0')
            checkwidth()
            if w == 390:
                shot('mobile-dress')
                axe('mobile-dress')
                act('crop:looks.0.photo:model')
                dom('.apply-crop').wait_for()
                checkwidth()
                shot('mobile-crop')
                act('close')
            section('overview')
        print('15 Studio widths and phone cropping passed',flush=True)
        assert not errors, errors
    except Exception:
        print('Browser errors', errors, flush=True)
        print('Message',dom('.toast').inner_text(),flush=True)
        shot('workflow-failure')
        raise


try:
    assert url in server.stdout.readline()
    with sync_playwright() as p:
        flags = ['--no-zygote','--single-process','--disable-gpu'] if args.browser == 'chromium' else []
        browser=getattr(p,args.browser).launch(headless=True,args=flags)
        try:
            test(browser.new_page(viewport={'width':1376,'height':920}, has_touch=True))
        finally:
            browser.close()
finally:
    server.terminate()
    server.wait(timeout=5)
