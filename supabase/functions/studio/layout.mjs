// HTML shell shared by the editor preview and the server-side publisher.
export default `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#fbf5e9">
  <title>Vannriti — Everyday cotton from Madurai</title>
  <meta name="description" content="{{meta}}">
  <link rel="canonical" href="https://vannriti.app/">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Vannriti">
  <meta property="og:title" content="Vannriti — Bringing out the colours in you!">
  <meta property="og:description" content="{{meta}}">
  <meta property="og:url" content="https://vannriti.app/">
  <meta property="og:image" content="https://vannriti.app/assets/brand/share.jpg">
  <meta property="og:image:alt" content="{{shareAlt}}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="assets/brand/mark.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="assets/brand/vannriti.png">
  <link rel="preload" href="assets/fonts/cormorant.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="assets/fonts/cormorant-italic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="styles.css?v=7">
  <script defer src="site.js?v=6"></script>
  <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "name": "Vannriti",
      "url": "https://vannriti.app/",
      "logo": "https://vannriti.app/assets/brand/vannriti.png",
      "sameAs": ["https://www.instagram.com/{{instagram}}/"],
      "address": { "@type": "PostalAddress", "addressLocality": "Madurai", "addressRegion": "Tamil Nadu", "addressCountry": "IN" }
    }
  </script>
</head>
<body id="top">
  <a class="skip" href="#main">Skip to content</a>
  <svg class="definitions" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <symbol id="ig" viewBox="0 0 24 24">
        <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.25"/>
        <circle cx="17.5" cy="6.6" r="1.15" fill="currentColor" stroke="none"/>
      </symbol>
      <symbol id="arrow" viewBox="0 0 24 24">
        <path d="M2 12h19.5M14 4l8 8-8 8"/>
      </symbol>
      <symbol id="close" viewBox="0 0 24 24"><path d="m5 5 14 14M5 19 19 5"/></symbol>
      <symbol id="expand" viewBox="0 0 24 24"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/></symbol>
      <symbol id="ruler" viewBox="0 0 24 24"><path d="m2 16 14-14 6 6L8 22Zm3.4-3.4 2 2m1-5 3.3 3.3m0-6.5 2 2"/></symbol>
      <symbol id="save" viewBox="0 0 24 24"><path d="M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5"/></symbol>
      <symbol id="share" viewBox="0 0 24 24"><path d="M12 15V2m-5 5 5-5 5 5M7 10H4v11h16V10h-3"/></symbol>
      <symbol id="samples" viewBox="0 0 28 28">
        <path d="M4.5 20.5V3h8v17.5a4 4 0 1 1-8 0ZM12.5 12l7-7 5.5 5.5-13.7 12.8m7.4-6.8H25v8H8.5M5 15h7"/>
        <use href="#flower" x="5.1" y="5.5" width="6.8" height="6.8"/>
        <circle cx="8.5" cy="20.5" r="1" fill="currentColor"/>
      </symbol>
      <symbol id="flower" viewBox="-20 -20 40 40" fill="currentColor" stroke="none">
        <path id="petal" d="M0-5C-8-11-5-19 0-19S8-11 0-5Z"/>
        <use href="#petal" transform="rotate(45)"/><use href="#petal" transform="rotate(90)"/>
        <use href="#petal" transform="rotate(135)"/><use href="#petal" transform="rotate(180)"/>
        <use href="#petal" transform="rotate(225)"/><use href="#petal" transform="rotate(270)"/>
        <use href="#petal" transform="rotate(315)"/><circle r="3.6"/>
      </symbol>
      <clipPath id="arch" clipPathUnits="objectBoundingBox">
        <path id="arch-path" transform="scale(.001)" d="M0 1000V335C0 303 17 278 46 267C24 218 58 169 107 168C101 115 155 85 200 99C212 50 265 38 306 59C333 14 383 12 418 32Q471 26 500 0Q529 26 582 32C617 12 667 14 694 59C735 38 788 50 800 99C845 85 899 115 893 168C942 169 976 218 954 267C983 278 1000 303 1000 335V1000Z"/>
      </clipPath>
    </defs>
  </svg>

  <a class="announcement" href="{{announcementLink}}">{{announcement}}</a>
  <header class="header">
    <div class="header-inner wrap">
      <a href="#top" class="brand" aria-label="Vannriti home">
        <img src="assets/brand/wordmark.svg" alt="Vannriti" width="922" height="164">
      </a>
      <nav class="nav" id="navigation" aria-label="Main">
        <a href="#collection">Collection</a>
        {{shopLink}}
        {{reviewsLink}}
        <a href="#story">Our story</a>
        <a href="{{chart}}" data-size-guide>Size guide</a>
      </nav>
      <a class="social-link" href="https://www.instagram.com/{{instagram}}/" aria-label="Vannriti on Instagram" rel="noopener noreferrer" target="_blank">
        <svg class="icon" aria-hidden="true"><use href="#ig"/></svg><span>Instagram</span>
        <svg class="icon diagonal" aria-hidden="true"><use href="#arrow"/></svg>
      </a>
      <button class="menu-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="navigation"><span></span><span></span></button>
    </div>
  </header>

  <main id="main">
    <section class="hero paper" aria-labelledby="title">
      <div class="hero-inner wrap">
        <div class="welcome">
          <p class="eyebrow origin">{{origin}}</p>
          <h1 id="title">{{headline}}</h1>
          <p class="intro">{{intro}}</p>
          <div class="hero-actions">
            <a class="button" href="#collection"><span>Explore <span class="article-word">the </span>collection</span><svg class="icon down" aria-hidden="true"><use href="#arrow"/></svg></a>
            <button class="text-link find-print" type="button" aria-haspopup="dialog" hidden>
              <svg class="icon" aria-hidden="true"><use href="#samples"/></svg>Find my print
            </button>
          </div>
        </div>
        <div class="showcase" role="region" aria-roledescription="carousel" aria-label="Featured looks">
          <div class="portal">
            <svg class="arch-outline" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none">
              <use href="#arch-path" transform="scale(1000)"/>
            </svg>
            <div class="portal-window">
              {{featured}}
              <div class="photo-controls">
                <button class="round prev" type="button" aria-label="Previous look"><svg class="icon left" aria-hidden="true"><use href="#arrow"/></svg></button>
                <div class="photo-label" aria-live="polite" aria-atomic="true">{{slideLabel}}</div>
                <button class="round next" type="button" aria-label="Next look"><svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></button>
              </div>
            </div>
            <div class="butterfly" aria-hidden="true">
              <svg viewBox="0 0 150 90" fill="none"><path d="M2 76C55 65 24 26 14 53C6 80 74 94 111 5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="3 6"/></svg>
              <img src="assets/art/butterfly.webp" alt="" width="220" height="220">
            </div>
            <img src="assets/art/chintz.webp" class="sprig" alt="">
          </div>
        </div>
      </div>
    </section>
    <div class="selvedge" aria-hidden="true"></div>

    <section id="collection" aria-labelledby="collection-label">
      <div class="collection-intro reveal">
        <p class="eyebrow centerpiece"><svg aria-hidden="true"><use href="#flower"/></svg> The collection</p>
        <h2 id="collection-label">{{collectionTitle}}</h2>
      </div>
      <nav class="swatches" aria-label="Choose a print">{{swatches}}</nav>

      <div class="lookbook">
        <div class="stack"></div>
        <div class="chapters">{{chapters}}</div>
      </div>
    </section>

    {{reviews}}
    <section class="story paper" id="story" aria-labelledby="story-title">
      <div class="story-copy reveal">
        <p class="eyebrow centerpiece"><svg aria-hidden="true"><use href="#flower"/></svg> Our story</p>
        <h2 id="story-title">Vannam <span>+</span> <em>Riti</em></h2>
        {{story}}
      </div>
      <img class="skyline" src="assets/art/madurai.webp" width="2172" height="724" alt="An illustrated temple tank, gopuram and palm trees in Madurai" loading="lazy">
    </section>
    <div class="selvedge" aria-hidden="true"></div>
    <section id="online" class="online paper" aria-labelledby="online-title">
      <img class="sprig left-sprig" src="assets/art/chintz.webp" alt="" loading="lazy">
      <div class="launch-copy reveal">{{launch}}</div>
      <img class="sprig right-sprig" src="assets/art/chintz.webp" alt="" loading="lazy">
    </section>
  </main>
  <footer>
    <div class="wrap footer-inner">
      <a class="brand" href="#top" aria-label="Vannriti home"><img src="assets/brand/wordmark.svg" alt="Vannriti" width="922" height="164"></a>
      <small>© <span id="year">2026</span> Vannriti · Madurai, India</small>
      <div class="footer-links">
        <a href="{{chart}}" data-size-guide>Size guide</a>
        <a href="https://www.instagram.com/{{instagram}}/" data-info>Shipping &amp; returns</a>
        <a href="#top" class="back-top" aria-label="Back to top"><svg class="icon up" aria-hidden="true"><use href="#arrow"/></svg></a>
      </div>
    </div>
  </footer>

  <dialog {{finder}}id="find-my-print" class="panel finder" aria-label="Find my print">
    <button class="round close" type="button" aria-label="Close print finder" autofocus><svg class="icon" aria-hidden="true"><use href="#close"/></svg></button>
    <button class="round finder-back" type="button" aria-label="Previous question" hidden><svg class="icon left" aria-hidden="true"><use href="#arrow"/></svg></button>
    <div class="finder-step" data-step="cut">
      <div class="eyebrow"><svg aria-hidden="true"><use href="#flower"/></svg> 01 / 02 <svg aria-hidden="true"><use href="#flower"/></svg></div>
      <h2 tabindex="-1">Pick a <em>silhouette</em></h2>
      <div class="choices">
        <button type="button" data-options="{{fullIds}}"{{hideFull}}>
          <span class="sample">
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <path class="garment" d="M61 23 38 32Q31 35 29 45L10 124 30 129 47 69Q53 81 51 91L45 136Q79 142 115 136L109 91Q107 81 113 69L130 129 150 124 131 45Q129 35 122 32L99 23Q99 29 99 38C93 34 85 37 80 45 75 37 67 34 61 38Z"/>
              <path d="M61 23Q80 31 99 23M38 32Q49 43 47 69M122 32Q111 43 113 69M13 116 32 121M147 116 128 121M50 79 57 84 50 89 55 94 50 98M110 79 103 84 110 89 105 94 110 98M49 99C34 86 34 111 49 99Q41 110 42 119M111 99C126 86 126 111 111 99Q119 110 118 119"/>
              <path class="seam" d="M47 131Q80 137 113 131M58 25V42Q71 35 80 50Q89 35 102 42V25"/>
              <use href="#flower" x="71" y="69" width="18" height="18"/>
            </svg>
          </span>
          <strong>{{fullLabel}}</strong><small>{{fullDetail}}</small>
        </button>
        <button type="button" data-options="{{sleevelessIds}}"{{hideSleeveless}}>
          <span class="sample">
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <path class="garment" d="M64 23V17Q80 13 96 17V23L115 30Q108 59 120 70C112 92 117 110 124 135Q111 139 88 139L80 99 72 139Q49 139 36 135C43 110 48 92 40 70Q52 59 45 30Z"/>
              <path d="M64 17Q63 26 77 28V36L80 44 83 36V28Q97 26 96 17M64 23 77 36M96 23 83 36M77 38V99L69 139M83 38V99L91 139"/>
              <path class="seam" d="M50 30Q57 61 43 73M110 30Q103 61 117 73M38 131Q55 134 70 134M122 131Q105 134 90 134"/>
              <circle cx="80" cy="51" r="2"/><circle cx="80" cy="65" r="2"/><circle cx="80" cy="79" r="2"/><circle cx="80" cy="93" r="2"/>
              <use href="#flower" x="91" y="49" width="14" height="14"/>
            </svg>
          </span>
          <strong>{{sleevelessLabel}}</strong><small>{{sleevelessDetail}}</small>
        </button>
      </div>
    </div>
    <div class="finder-step" data-step="colour" hidden>
      <div class="eyebrow"><svg aria-hidden="true"><use href="#flower"/></svg> 02 / 02 <svg aria-hidden="true"><use href="#flower"/></svg></div>
      <h2 tabindex="-1">Choose a <em>colour</em></h2>
      <div class="choices">
        {{printChoices}}
      </div>
    </div>
    <div class="finder-step" data-step="result" hidden>
      <h2 class="eyebrow" tabindex="-1"><svg aria-hidden="true"><use href="#flower"/></svg> Your print <span class="sr-only"></span> <svg aria-hidden="true"><use href="#flower"/></svg></h2>
      <img class="postcard" width="1080" height="1350" alt="">
      <div class="result-actions">
        <a class="button see-match"><span></span><svg class="icon down" aria-hidden="true"><use href="#arrow"/></svg></a>
        <a class="text-link save-card" download><svg class="icon" aria-hidden="true"><use href="#save"/></svg>Save card</a>
      </div>
      <button type="button" class="restart">Start again</button>
    </div>
  </dialog>

  <dialog class="panel size-panel" aria-labelledby="size-title">
    <button class="round close" aria-label="Close size guide" autofocus><svg class="icon" aria-hidden="true"><use href="#close"/></svg></button>
    <svg class="bloom" aria-hidden="true"><use href="#flower"/></svg>
    <h2 id="size-title">Size <em>guide</em></h2>
    <div class="units" role="group" aria-label="Measurement units">
      <button type="button" aria-pressed="true" data-unit="in">Inches</button>
      <button type="button" aria-pressed="false" data-unit="cm">Centimetres</button>
    </div>
    <table>
      <caption class="sr-only" aria-live="polite">Vannriti measurements in inches</caption>
      <thead><tr><th scope="col">Size</th><th scope="col">Bust</th><th scope="col">Waist</th><th scope="col">Hip</th></tr></thead>
      <tbody>{{sizes}}</tbody>
    </table>
    <p class="measure-note">{{measurements}}</p>
    {{originalChart}}
  </dialog>

  <dialog class="panel info-panel" aria-labelledby="info-title">
    <button class="round close" aria-label="Close shipping and returns" autofocus><svg class="icon" aria-hidden="true"><use href="#close"/></svg></button>
    <svg class="bloom" aria-hidden="true"><use href="#flower"/></svg>
    <h2 id="info-title">Shipping <em>&amp; returns</em></h2>
    <p>{{shipping}}</p>
    <a class="text-link" href="https://www.instagram.com/{{instagram}}/" target="_blank" rel="noopener noreferrer">Questions? Find us on Instagram <svg class="icon diagonal" aria-hidden="true"><use href="#arrow"/></svg></a>
  </dialog>

  <dialog class="gallery" aria-labelledby="gallery-title">
    <div class="gallery-top">
      <h2 id="gallery-title" aria-live="polite"></h2>
      <a class="gallery-action save-card" download aria-label="Save lookbook card" title="Save lookbook card"><svg class="icon" aria-hidden="true"><use href="#save"/></svg><span>Save card</span></a>
      <button type="button" class="gallery-action share-look" aria-label="Share look" title="Share look"><svg class="icon" aria-hidden="true"><use href="#share"/></svg><span>Share look</span></button>
      <button type="button" class="round close" aria-label="Close photos" autofocus><svg class="icon" aria-hidden="true"><use href="#close"/></svg></button>
    </div>
    <div class="share-status" role="status"></div>
    <input class="share-url" type="url" aria-label="Copy this link to share the look" readonly hidden>
    <div class="gallery-stage">
      <button type="button" class="round prev" aria-label="Previous photo"><svg class="icon left" aria-hidden="true"><use href="#arrow"/></svg></button>
      <button type="button" class="gallery-frame" aria-label="Zoom in on the garment" aria-pressed="false"></button>
      <button type="button" class="round next" aria-label="Next photo"><svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></button>
    </div>
    <div class="gallery-footer">
      <span class="gallery-label" aria-live="polite"></span>
      <a class="text-link" href="{{chart}}" data-size-guide><svg class="icon" aria-hidden="true"><use href="#ruler"/></svg>Size guide</a>
    </div>
  </dialog>
</body>
</html>
`;
