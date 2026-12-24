import {escape as e, publicCatalog, normalize, orderable, originals, shopOrigin} from '../supabase/functions/studio/catalog.mjs';

export const lookbook='https://vannriti.app/';
const paths={
  arrow:'M3 12h18m-7-7 7 7-7 7',back:'M21 12H3m7-7-7 7 7 7',
  diagonal:'M5 19 19 5M6 5h13v13',close:'M5 5l14 14M19 5 5 19',
  ruler:'M2 16 16 2l6 6L8 22zM7 11l3 3m0-6 2 2m1-5 3 3',
  instagram:'M8 3h8q5 0 5 5v8q0 5-5 5H8q-5 0-5-5V8q0-5 5-5zm8 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0m1-5h.05',
  check:'M5 12l4.5 4.5L19 7',copy:'M9 8h10q2 0 2 2v10q0 2-2 2H9q-2 0-2-2V10q0-2 2-2ZM3 16H2V4q0-2 2-2h11v2',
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
const guide=`<button type="button" class="guide" data-guide aria-haspopup="dialog">${icon('ruler')}Size guide</button>`;
function sizeGuide(sizes,s){
  return `<dialog class="chart" aria-labelledby="chart-title">
    <button type="button" class="circle close" aria-label="Close size guide" autofocus>${icon('close')}</button>
    <h2 id="chart-title">Size <em>guide</em></h2>
    <div class="units" role="group" aria-label="Measurement units"><button type="button" aria-pressed="true">Inches</button><button type="button" aria-pressed="false">Centimetres</button></div>
    <div class="table-scroll"><table>
      <caption class="visually-hidden" aria-live="polite">Measurements in inches</caption>
      <thead><tr><th scope="col">Size</th><th scope="col">Bust</th><th scope="col">Waist</th><th scope="col">Hip</th></tr></thead>
      <tbody>${sizes.map(([size,...values])=>`<tr><th scope="row">${e(size)}</th>${values.map(v=>'<td>'+e(v)+'</td>').join('')}</tr>`).join('')}</tbody>
    </table></div>
    <p>${e(s.measurements)}</p>
  </dialog>`;
}
function orderPreview(s){
  return `<dialog class="order-preview" aria-labelledby="order-title" aria-describedby="order-help">
    <button type="button" class="circle close" aria-label="Close order preview">${icon('close')}</button>
    <div class="order-body">
      <div class="order-heading">
        <span class="copy-check" hidden>${icon('check')}</span>
        <h2 id="order-title" tabindex="-1" aria-live="polite">Your message</h2>
      </div>
      <p class="copy-help" role="status" hidden></p>
      <div class="message-card">
        <div class="message-tools">
          <span>${icon('instagram')}@${e(s.instagram)}</span>
          <button type="button" class="recopy">${icon('copy')}<span>Copy again</span></button>
        </div>
        <textarea class="message" rows="9" readonly aria-label="Your Instagram order message"></textarea>
      </div>
      <p class="order-error" role="alert" hidden></p>
      <button type="button" class="cta order" data-chat="https://ig.me/m/${e(s.instagram)}" aria-describedby="order-help">${icon('instagram')}Order in Instagram</button>
      <p class="explain" id="order-help"><strong>Paste</strong> the message in chat and tap <strong>Send</strong>.</p>
      <p class="profile-help" hidden>If the chat doesn’t open, choose Message on <a href="${profile(s)}" target="_blank" rel="noopener noreferrer">@${e(s.instagram)}</a>.</p>
      <button type="button" class="edit-order">${icon('back')}Edit order</button>
    </div>
  </dialog>`;
}
function selection(l,sizes,s){
  const unavailable=status(l),enabled=orderable(l);
  const photos=[{src:l.photo,alt:l.photoAlt||l.name},{src:l.detail,alt:l.detailAlt||l.name+' fabric'},...l.extra];
  const buttons=sizes.map(([size])=>{
    const available=enabled&&l.availableSizes.includes(size);
    const label=size+(available?', available':l.status==='soon'?', coming soon':', sold out');
    return `<button type="button" class="size" aria-pressed="false" data-size="${e(size)}" aria-label="${e(label)}" ${available?'':'disabled'}>${e(size)}</button>`;
  }).join('');
  return `<template>
    <div class="selection tone-${l.tone}" data-id="${l.id}" data-name="${e(l.name)}" data-colour="${e(l.colour)}">
      <div class="product-art">
        <a class="picture product-image ${nameClass(l)}" href="${l.photo}" target="_blank" rel="noopener noreferrer" aria-label="Open full image in a new tab">
          <img src="${l.photo}" alt="${e(l.photoAlt||l.name)}" width="600" height="800"><span class="enlarge">${icon('diagonal')}</span>
        </a>
        <div class="thumbs" role="group" aria-label="Product photos">
          ${photos.map((p,i)=>`<button type="button" class="picture ${i===0?nameClass(l):''}" data-image="${p.src}" data-alt="${e(p.alt||l.name)}" aria-pressed="${i===0}" aria-label="${i===0?'Model photo':i===1?'Fabric detail':'Photo '+(i+1)}"><img src="${i===0?thumbnail(l):p.src}" alt=""></button>`).join('')}
        </div>
      </div>
      <section class="product-copy" aria-labelledby="piece-title">
        <div class="kicker">${flower}${e(l.type)}</div>
        <h2 id="piece-title">${e(l.name)}</h2>
        <p class="colour">${e(l.colour)}</p>
        <div class="size-head"><strong>${unavailable||'Choose your size'}</strong>${guide}</div>
        <div class="sizes" role="group" aria-label="Size">${buttons}</div>
        ${enabled?`<div class="quantity-row"><strong>Quantity</strong>
          <div class="stepper"><button type="button" aria-label="Decrease quantity" disabled>${icon('minus')}</button><output aria-label="Quantity">1</output><button type="button" aria-label="Increase quantity">${icon('plus')}</button></div>
        </div>
        <button type="button" class="cta review-order" aria-haspopup="dialog" aria-describedby="review-help" disabled>Review order ${icon('arrow')}</button>
        <p class="review-help" id="review-help">We’ll copy your message for Instagram.</p>
        <p class="feedback" role="status" hidden></p>
        <button type="button" class="refresh" hidden>Refresh availability</button>`:`<p class="inactive">${l.status==='soon'?'Follow us for the release date.':'Follow us for restock updates.'}</p>${social(s)}`}
        <details><summary>About this piece</summary><p>${e(l.description)}</p>
          <ul>${l.features.map(feature=>'<li>'+e(feature)+'</li>').join('')}</ul>
        </details>
        <details><summary>Shipping &amp; returns</summary><p>${e(s.shipping)}</p></details>
      </section>
      ${enabled?orderPreview(s):''}
    </div>
  </template>`;
}
function card(l,i,s,sizes){
  const open=s.ordersOpen;
  const state=open?status(l):'';
  return `<article class="piece tone-${l.tone}" data-piece="${l.id}">
    <a href="${open?'':lookbook}#${l.id}" class="piece-link" ${open?'aria-haspopup="dialog"':''} aria-label="${open?'View ':'View in lookbook, '}${e(l.name)}${state?', '+state:''}">
      <div class="picture ${nameClass(l)}">
        <img src="${thumbnail(l)}" alt="${e(l.photoAlt||l.name)}" ${i<2?'fetchpriority="high"':'loading="lazy"'} width="600" height="800">
        ${state?'<span class="badge">'+state+'</span>':''}
      </div>
      <div class="caption"><div><h2>${e(l.name)}</h2><p>${e(l.type)}</p></div><span class="circle">${icon('diagonal')}</span></div>
    </a>
    ${open&&!state?`<p class="stock-line"><span class="visually-hidden">Available sizes </span>${l.availableSizes.map(e).join(' · ')}</p>`:''}
    ${open?selection(l,sizes,s):''}
  </article>`;
}
export function renderShop(input,{preview=false,initial='',test=false}={}){
  const {site:s,looks,sizes}=publicCatalog(normalize(input));
  const open=s.ordersOpen;
  const message=!open?'Orders open soon. Explore the prints in our lookbook while you wait.':
    looks.some(orderable)?'Choose a piece and your size. We’ll confirm the price and availability on Instagram.':'Follow us on Instagram for restocks and new releases.';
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
  <link rel="stylesheet" href="assets/shop/shop.css?v=3">
  ${open?'<script src="assets/shop/shop.js?v=4" defer></script>':''}
</head>
<body data-handle="${e(s.instagram)}"${preview?' data-preview data-initial="'+e(initial)+'"':''}${preview&&test?' data-test-chat':''}>
  <a class="skip" href="#collection">Skip to the collection</a>
  <header><div class="wrap masthead">
    <a href="${lookbook}" class="back">${icon('back')}Lookbook</a>
    <a href="${lookbook}" class="brand"><img src="assets/brand/wordmark.svg" width="922" height="164" alt="Vannriti home"></a>
    ${open?guide:social(s)}
  </div></header>
  <main class="wrap">
    <div class="intro">
      <img src="assets/art/chintz.webp" alt="" class="left-sprig">
      <img src="assets/art/chintz.webp" alt="" class="right-sprig">
      <div class="kicker">${flower}${e(s.origin)}${flower}</div>
      <h1>The <em>collection.</em></h1>
      <p>${preview&&test?'You’re testing draft sizes. The button opens Instagram. Only you can tap Send.':message}</p>
    </div>
    <section id="collection" aria-label="Shop the collection">
      ${open?`<div class="filter" hidden>
        <div role="status" class="count"></div>
        <label>Show<select aria-label="Filter by available size"><option value="">All sizes</option>${sizes.map(([size])=>`<option value="${e(size)}">Size ${e(size)}</option>`).join('')}</select></label>
      </div>
      <noscript>Enable JavaScript to choose a size, or visit our <a href="${lookbook}">lookbook</a>.</noscript>
      <p class="empty" hidden>No pieces are available in that size. <button type="button">Show all sizes</button></p>`:''}
      <div class="pieces">${looks.map((l,i)=>card(l,i,s,sizes)).join('\n')}</div>
    </section>
  </main>
  <footer><div class="wrap"><span>© Vannriti · Madurai, India</span>${social(s)}</div></footer>
  ${open?`<dialog class="product" aria-labelledby="piece-title">
    <button type="button" class="circle close" aria-label="Close piece" autofocus>${icon('close')}</button>
    <div class="sheet"></div>
  </dialog>
  ${sizeGuide(sizes,s)}`:''}
</body>
</html>
`;
}
