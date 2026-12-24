import {escape as e, publicCatalog, normalize, orderable, originals, shopOrigin} from '../supabase/functions/studio/catalog.mjs';

export const lookbook='https://vannriti.app/';
const paths={
  arrow:'M3 12h18m-7-7 7 7-7 7',back:'M21 12H3m7-7-7 7 7 7',
  diagonal:'M5 19 19 5M6 5h13v13',close:'M5 5l14 14M19 5 5 19',
  ruler:'M2 16 16 2l6 6L8 22zM7 11l3 3m0-6 2 2m1-5 3 3',
  instagram:'M8 3h8q5 0 5 5v8q0 5-5 5H8q-5 0-5-5V8q0-5 5-5zm8 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0m1-5h.05',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14'
};
const icon=name=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
const flower=' <svg class="flower" aria-hidden="true" viewBox="-20 -20 40 40">'+
  Array.from({length:8},(_,i)=>'<path d="M0-5C-8-11-5-19 0-19S8-11 0-5Z" transform="rotate('+i*45+')"/>').join('')+
  '<circle r="3"/></svg> ';
const profile=s=>'https://www.instagram.com/'+s.instagram+'/';
const social=s=>`<a class="handle" href="${profile(s)}" rel="noopener noreferrer" target="_blank">${icon('instagram')}@${e(s.instagram)}${icon('diagonal')}</a>`;
const nameClass=l=>l.photo==='assets/looks/'+originals[l.id]?.[0]+'.webp'?l.id:'';
const thumbnail=l=>l.photo==='assets/looks/panithuli.webp'?'assets/looks/panithuli-small.webp':l.photo;
const status=l=>l.status==='soon'?'Coming soon':orderable(l)?'':'Sold out';

// Only these public fields affect an Instagram enquiry. Paused shops disclose no stock.
export function shopStock({site,looks}){
  return {open:site.ordersOpen,instagram:site.instagram,
    items:site.ordersOpen?looks.filter(orderable).map(l=>({id:l.id,name:l.name,colour:l.colour,sizes:l.availableSizes})):[]};
}
function card(l,i,open){
  const state=open?status(l):'';
  return `<article class="piece tone-${l.tone}" data-piece="${l.id}">
    <a href="${open?'':lookbook}#${l.id}" class="piece-link" aria-label="${open?'View ':'View in lookbook, '}${e(l.name)}">
      <div class="picture ${nameClass(l)}">
        <img src="${thumbnail(l)}" alt="${e(l.photoAlt||l.name)}" ${i<2?'fetchpriority="high"':'loading="lazy"'} width="600" height="800">
        ${state?'<span class="badge">'+state+'</span>':''}
      </div>
      <div class="caption"><div><h2>${e(l.name)}</h2><p>${e(l.type)}</p></div><span class="circle">${icon('diagonal')}</span></div>
    </a>
    ${open&&!state?`<p class="stock-line"><span class="visually-hidden">Available sizes </span>${l.availableSizes.map(e).join(' · ')}</p>`:''}
  </article>`;
}
export function renderShop(input,{preview=false}={}){
  const {site:s,looks,sizes}=publicCatalog(normalize(input));
  const open=s.ordersOpen;
  const message=open?'Choose a piece and your size. We’ll confirm the price and availability on Instagram.':'Orders open soon. Explore the prints in our lookbook while you wait.';
  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#fbf5e9">
  <title>Shop Vannriti · Cotton from Madurai</title>
  <meta name="description" content="${message}">
  <link rel="canonical" href="${shopOrigin}/">
  <meta property="og:title" content="The Vannriti collection">
  <meta property="og:image" content="${shopOrigin}/assets/brand/share.jpg">
  <meta property="og:description" content="${message}">
  <link rel="icon" href="assets/brand/mark.svg" type="image/svg+xml">
  <link rel="preload" href="assets/fonts/cormorant.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="assets/shop/shop.css?v=1">
  ${open?'<script src="assets/shop/shop.js?v=1" defer></script>':''}
</head>
<body data-handle="${e(s.instagram)}"${preview?' data-preview':''}>
  <a class="skip" href="#collection">Skip to the collection</a>
  <header><div class="wrap masthead">
    <a href="${lookbook}" class="back">${icon('back')}Lookbook</a>
    <a href="${lookbook}" class="brand"><img src="assets/brand/wordmark.svg" width="922" height="164" alt="Vannriti home"></a>
    ${open?`<button type="button" class="guide" data-guide>${icon('ruler')}Size guide</button>`:social(s)}
  </div></header>
  <main class="wrap">
    <div class="intro">
      <img src="assets/art/chintz.webp" alt="" class="left-sprig">
      <img src="assets/art/chintz.webp" alt="" class="right-sprig">
      <div class="kicker">${flower}${e(s.origin)}${flower}</div>
      <h1>The <em>collection.</em></h1>
      <p>${message}</p>
    </div>
    <section id="collection" aria-label="Shop the collection">
      <div class="pieces">${looks.map((l,i)=>card(l,i,open)).join('\n')}</div>
    </section>
  </main>
  <footer><div class="wrap"><span>© Vannriti · Madurai, India</span>${social(s)}</div></footer>
</body>
</html>
`;
}
