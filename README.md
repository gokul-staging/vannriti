# Vannriti

[Live lookbook](https://vannriti.app/) · [Find my print](https://vannriti.app/#find-my-print) · [Instagram](https://www.instagram.com/vannriti/)

A Madurai cotton label’s single-page lookbook. Each print has a direct link, a photograph of the outfit on a model, a fabric detail and a downloadable card.

[Panithuli](https://vannriti.app/#panithuli) · [Kumkum](https://vannriti.app/#kumkum) · [Aazhi](https://vannriti.app/#aazhi) · [Manjal](https://vannriti.app/#manjal)

## Preview and publish

From the repository root, run

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory docs
```

Open [the home page](http://127.0.0.1:4173/) or [the print finder](http://127.0.0.1:4173/#find-my-print). The page uses plain HTML, CSS and JavaScript with locally hosted fonts and images. No install or build step is required.

GitHub Pages publishes `main` from `/docs`. Keep `docs/CNAME` set to `vannriti.app` and HTTPS enabled. The canonical address, structured data, sitemap and robots file are set for the same domain. The page announces the upcoming shop. It has no checkout or customer database. Print selections remain in the browser.

## Media

The site uses a hand-picked set of garment photographs and details from [Vannriti](https://www.instagram.com/vannriti/). The name comes from [the label’s introduction](https://www.instagram.com/reel/Dew48VXJFj_/). The brand’s original size chart is available from the size guide. The accompanying typefaces are Cormorant and DM Sans. Their licences are in `docs/assets/fonts`.

Keep the account export and unselected media in the ignored `archive/` folder. With Python 3.11 or later, use a JSON export containing `shortcode`, `timestamp`, `typename` and `displayUrl`. An optional tab-separated spreadsheet can cross-check the post IDs.

```sh
python3 scripts/archive_instagram.py archive/source/posts.json --sheet archive/source/posts.xls
```

The script creates `archive/instagram/posts.json`, `posts.csv` and dated folders. It reuses verified files. Public carousel slides depend on Instagram embed availability. For silent Reel visuals, use FFmpeg and an export whose media links are still valid. The visual extraction step requires servers that support byte ranges.

```sh
python3 scripts/reel_visuals.py archive/source/posts.json
python3 scripts/archive_instagram.py archive/source/posts.json --videos archive/visuals
```

To rebuild the selected WebPs from the local archive, run `node scripts/prepare-photos.mjs` with FFmpeg and `cwebp` installed. Review framing on both phones and laptops after any change.

## Browser checks

Install Playwright in a separate Python environment. Leave the preview server running in another terminal.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/site.py
python3 tests/preview.py --sections --finder
```

Use `--url https://vannriti.app/` with the site test to check production. Add `--axe /path/to/axe.min.js` for accessibility checks. Tests simulate native sharing and clipboard access. Screenshots go to the ignored `previews/` directory.

Run `python3 tests/postcards.py` to refresh the four 1080 × 1350 JPEG cards, and `python3 tests/preview.py --social` for the 1200 × 630 link preview. Review the generated images before committing them.
