"""Capture each Vannriti print as a shareable 1080 x 1350 lookbook card."""
from pathlib import Path
from playwright.sync_api import sync_playwright

DEST = Path(__file__).resolve().parents[1] / 'docs/assets/cards'
DEST.mkdir(exist_ok=True)

CARD_STYLE = """
.card {
  position: fixed; z-index: 100; inset: 0; text-align: center;
  background: color-mix(in srgb, var(--tint) 70%, var(--milk));
  display: flex; flex-direction: column; align-items: center;
}
.card .selvedge { height: 22px }
.card .brand { width: 174px; padding: 0; margin: 26px auto 24px }
.card .portal { width: 317px; height: 354px; aspect-ratio: auto; flex: none }
.card .portal-window::after { display: none }
.card .portal .sprig { right: -29%; width: 44%; bottom: -10% }
.card .arch-outline { stroke: var(--accent); stroke-width: 2.6px }
.card .butterfly { width: 17%; left: -9%; top: 12% }
.card .butterfly svg { width: 150%; right: 40% }
.card .model { transform: scale(var(--scale)) }
.card.aazhi .model { object-position: 50% 71% }
.card .detail {
  bottom: 3%; left: -17%; right: auto; transform: rotate(-9deg);
  width: 39%; border: 6px solid var(--milk);
}
.card h3 { font-size: 68px; margin: 24px 0 9px; line-height: 1 }
.card .subtitle { font-size: 14px; font-weight: 500; line-height: 1.2; color: var(--muted) }
.card .footer {
  display: flex; justify-content: center; align-items:center; gap: 12px;
  color: var(--rust); margin: auto auto 25px; letter-spacing: .15em;
  text-transform: uppercase; font-size: 11px; font-weight: 600;
}
.card .footer svg { width: 17px; height: 17px }
"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True, args=["--no-zygote","--single-process","--disable-gpu"])
    page = browser.new_page(viewport={"width":540, "height":675}, device_scale_factor=2, reduced_motion='reduce')
    page.goto("http://127.0.0.1:4173/")
    page.add_style_tag(content=CARD_STYLE)
    for slug in page.locator('.look').evaluate_all('looks => looks.map(l => l.id)'):
        page.evaluate("""async slug => {
          document.querySelector('.card')?.remove();
          const look = document.getElementById(slug);
          const card = document.createElement('section');
          card.className = 'card paper ' + slug;
          const copy = selector => document.querySelector(selector).cloneNode(true);
          const photo = copy('.showcase .portal');
          const model = look.querySelector('.model').cloneNode();
          const detail = look.querySelector('.detail').cloneNode(true);
          model.removeAttribute('srcset');
          model.loading = 'eager';
          detail.querySelector('img').loading = 'eager';
          photo.querySelector('.portal-window').replaceChildren(model);
          photo.append(detail);
          const features = look.querySelectorAll('.features li');
          const subtitle = document.createElement('p');
          subtitle.className = 'subtitle';
          subtitle.innerText = ['Soft cotton', features[0].innerText, features[2].innerText].join('   ·   ');
          const footer = document.createElement('p');
          footer.className = 'footer';
          footer.innerHTML = 'Made in Madurai <svg><use href="#flower"/></svg> @vannriti';
          card.append(copy('.selvedge'), copy('header .brand'), photo, look.querySelector('h3').cloneNode(true),
                      subtitle, footer, copy('.selvedge'));
          document.body.append(card);
          await Promise.all(Array.from(card.querySelectorAll('img'), img => img.decode()));
          await document.fonts.ready;
        }""", slug)
        page.screenshot(type="jpeg", quality=92, path=DEST / f"{slug}.jpg", animations="disabled")
    browser.close()
