"""Verify public deploy and Google hand-off without entering account details."""
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import json
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
config = json.loads((root / 'docs/admin/setup.json').read_text())
studio = 'https://vannriti.app/admin/'
origin = config['url']
out = root / 'previews'
out.mkdir(exist_ok=True)
with sync_playwright() as engine:
    browser = engine.chromium.launch(headless=True, args=['--no-zygote','--single-process','--disable-gpu'])
    page = browser.new_page(viewport={'width':1440,'height':930})
    page.set_default_timeout(12000)
    calls = []
    page.on('request',lambda req: calls.append(req.url))
    try:
        assert page.goto('https://vannriti.app/').ok
        page.locator('.find-print').wait_for()
        assert page.locator('.look').count() >= 1
        assert not any('.supabase.co' in url for url in calls)
        print('Public lookbook loads independently',flush=True)
        assert page.goto(studio.rstrip('/')).ok
        assert page.url == studio
        page.locator('[data-act=google]').wait_for()
        assert page.locator('[data-act=local]').count() == 0
        assert page.locator('[data-act=publish]').count() == 0
        page.evaluate("document.fonts.ready")
        page.screenshot(path=out/'studio-production.png')
        print('Live login page loaded with Google enabled',flush=True)
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth') == 390
        page.screenshot(path=out/'studio-production-phone.png')
        # Stop before choosing an account or giving any permissions.
        with page.expect_request("https://accounts.google.com/**") as event:
            page.locator('[data-act=google]').click(no_wait_after=True)
        query = parse_qs(urlsplit(event.value.url).query)
        auth = next(url for url in calls if url.startswith(origin + '/auth/v1/authorize?'))
        auth_params = parse_qs(urlsplit(auth).query)
        assert auth_params['provider']==['google']
        assert auth_params['redirect_to']==[studio]
        assert auth_params['code_challenge_method'][0].lower()=='s256'
        assert query['redirect_uri']==[origin+'/auth/v1/callback']
        assert query['response_type']==['code']
        print('Google hand-off, Supabase callback, PKCE and Studio return URL verified',flush=True)
        page.wait_for_url('https://accounts.google.com/**',wait_until='domcontentloaded')
        if urlsplit(page.url).hostname == 'accounts.google.com':
            body = page.locator('body').inner_text().lower()
            assert 'redirect_uri_mismatch' not in body and 'invalid_client' not in body
            assert 'access blocked' not in body and '/error' not in urlsplit(page.url).path
            print('Reached Google. The owner completes sign-in in their own browser.',flush=True)
    finally:
        browser.close()
