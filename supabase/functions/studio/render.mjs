import layout from './layout.mjs';
import {escape as e, originals, tones, normalize, publicCatalog, defaultSizes, shopOrigin, orderable} from './catalog.mjs';

const count = n => String(n).padStart(2, '0');
const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#${name}"/></svg>`;
const flower = '<svg aria-hidden="true"><use href="#flower"/></svg>';
const external = 'target="_blank" rel="noopener noreferrer"';
const idClass = l => 'print-' + l.id;
const original = (l, key) => l[key] === 'assets/looks/' + originals[l.id]?.[key === 'photo' ? 0 : 1] + '.webp';
const style = l => {
  const [accent,tint] = tones[l.tone];
  return `--accent:${accent};--tint:${tint}`;
};
const classes = l => idClass(l) + (originals[l.id] ? ' ' + l.id : '') +
  (!original(l,'photo') ? ' cropped-model' : '') + (!original(l,'detail') ? ' cropped-fabric' : '');
function photo(l,hero=false) {
  const attrs = original(l,'photo') ? `width="${originals[l.id][2]}" height="${originals[l.id][3]}"` : 'width="1200" height="1500"';
  const responsive = l.photo === 'assets/looks/panithuli.webp' ?
      ' srcset="assets/looks/panithuli-small.webp 780w, assets/looks/panithuli.webp 1440w" sizes="(max-width: 760px) 96vw, 55vw"' : '';
  return `<img class="model${hero?' '+classes(l)+' current':''}" src="${l.photo}"${responsive} alt="${e(l.photoAlt || l.name)}" ${hero?'fetchpriority="high"':'loading="lazy" decoding="async"'} ${attrs}>`;
}
function chapter(l,i,all,chart,open) {
  const name = e(l.name);
  const extra = l.extra.map(p => `<a class="extra-photo" href="${p.src}" data-alt="${e(p.alt || l.name)}" hidden></a>`).join('');
  const status = {soon:'Coming soon',sold:'Sold out'}[l.status] || (open&&!orderable(l)?'Sold out':'');
  const shop = open && orderable(l);
  const social = l.instagram ? `<a class="source" href="${e(l.instagram)}" ${external}>View ${name} on Instagram ${icon('arrow','diagonal')}</a>` : '';
  const copy = l.name.length > 13 ? ' long-name':'';
  return `
          <article class="look ${classes(l)}${copy}" id="${l.id}" data-card="${l.card}" style="${style(l)}" aria-labelledby="title-${l.id}">
            <figure class="portraits ${classes(l)}" style="${style(l)}">
              <a class="portrait" href="${l.photo}" aria-label="Enlarge ${name}">
                ${photo(l)}
                <span>${icon('expand')}</span>
              </a>
              <a class="detail" href="${l.detail}" aria-label="See ${name} up close">
                <img loading="lazy" decoding="async" src="${l.detail}" alt="${e(l.detailAlt || l.name+' fabric')}">
              </a>${extra}
            </figure>
            <div class="look-copy">
              <p class="eyebrow">${count(i+1)} / ${count(all.length)} <span></span> ${e(l.type)}</p>
              <h3 id="title-${l.id}">${name}</h3>
              ${status ? '<p class="availability">'+status+'</p>':''}
              <p class="storyline">${e(l.description)}</p>
              <ul class="features">${l.features.map(f=>'<li>'+e(f)+'</li>').join('')}</ul>
              <div class="look-links">
                ${shop?`<a href="${shopOrigin}/#${l.id}" class="button shop-dress" aria-label="Choose size for ${name}">Choose size ${icon('arrow','diagonal')}</a>`:
                  `<a href="${l.photo}" class="button open-look">View the look ${icon('arrow','diagonal')}</a>`}
                <a href="${chart}" data-size-guide class="text-link">${icon('ruler')}Size guide</a>
              </div>
              ${shop?`<div class="more-links"><a href="${l.photo}" class="source open-look">View the look ${icon('expand')}</a>${social}</div>`:social}
            </div>
          </article>`;
}
function reviewsSection(reviews,looks) {
  if(!reviews.length) return '';
  const notes=reviews.filter(r=>r.kind==='message'), photos=reviews.filter(r=>r.kind==='photo');
  const dress=r=>looks.find(l=>l.id===r.look);
  const dims=r=>r.width&&r.height?`width="${r.width}" height="${r.height}"`:'';
  const arrows=(prev,next)=>`<button type="button" class="round prev" aria-label="${prev}">${icon('arrow','left')}</button>
    <button type="button" class="round next" aria-label="${next}">${icon('arrow')}</button>`;
  const expand=`<span class="review-expand">${icon('expand')}</span>`;
  function note(r,i) {
    const look=dress(r), name=e(look?.name||'Vannriti');
    const quote=r.excerpt|| (r.text.length>175?r.text.slice(0,171).replace(/\s+\S*$/,'')+'…':r.text);
    const swatch=look?`<a class="note-print" href="#${look.id}">
      <span class="sample closeup ${classes(look)}"><img loading="lazy" src="${look.detail}" alt=""></span>${name} ${icon('arrow','diagonal')}</a>`:'';
    return `<article class="customer-note" aria-label="Review ${i+1} of ${notes.length}" style="${look?style(look):''}">
      <div class="message-paper">
        <img class="note-sprig" loading="lazy" src="assets/art/chintz.webp" alt="">
        <a class="message-image" data-view="message" href="${r.image}" aria-label="Open original message ${i+1}" data-title="${name}">
          <img loading="lazy" decoding="async" src="${r.image}" ${dims(r)} alt="${e(r.text||'A customer message about '+(look?.name||'Vannriti'))}">${expand}
        </a>
      </div>
      <div class="note-copy${quote.length>100?' long-note':''}">
        <div class="note-glyph" aria-hidden="true">“</div>
        ${quote?`<blockquote>${e(quote)}</blockquote>`:`<h3>${name}</h3>`}
        ${r.label?`<p class="note-credit">${e(r.label)}</p>`:''}
        <div class="note-meta">${swatch}<a class="text-link read-note" href="${r.image}" aria-label="View original review ${i+1}">View message ${icon('expand')}</a></div>
      </div>
    </article>`;
  }
  function snapshot(r,i) {
    const look=dress(r);
    const label=[look?.name,r.label].filter(Boolean).join(' · ')||'Vannriti';
    return `<figure class="snapshot">
      <a data-view="photo" href="${r.image}" data-title="${e(label)}" aria-label="Enlarge customer photo ${i+1} of ${e(label)}">
        <img loading="lazy" decoding="async" src="${r.image}" ${dims(r)} alt="${e(r.text||label)}">
      </a><figcaption>${look?`<a href="#${look.id}">${e(label)} ${icon('arrow','diagonal')}</a>`:e(label)}${flower}</figcaption>
    </figure>`;
  }
  return `<section class="reviews paper" id="reviews" aria-labelledby="reviews-title">
    <div class="review-heading reveal">
      <p class="eyebrow centerpiece">${flower} ${notes.length?'Customer reviews':'Customer photos'}</p>
      <h2 id="reviews-title">${notes.length?'In your <em>words.</em>':'Through your <em>lens.</em>'}</h2>
    </div>
    ${notes.length?`<div class="review-book wrap" role="region" aria-roledescription="carousel" aria-label="Customer messages">
      <div class="review-strip">${notes.map(note).join('\n      ')}</div>
      ${notes.length>1?`<div class="review-controls" hidden>
        ${arrows('Previous review','Next review')}
        <div class="review-progress" aria-live="polite" aria-atomic="true"><span class="sr-only">Review </span><b>01</b><span class="progress-thread" aria-hidden="true">${flower}</span><span class="sr-only"> of </span>${count(notes.length)}</div>
      </div>`:''}
    </div>`:''}
    ${photos.length?`<div class="customer-album">
      <div class="album-top wrap">
        ${notes.length?'<h3>Through your <em>lens.</em></h3>':'<span></span>'}
        <div class="album-arrows" hidden>${arrows('Previous customer photo','Next customer photo')}</div>
      </div>
      <div class="photo-roll" role="region" aria-label="Customer photos" tabindex="0">${photos.map(snapshot).join('\n        ')}</div>
    </div>`:''}
  </section>
  <dialog class="review-viewer" aria-label="Customer review">
    <div class="review-viewer-top">
      <span class="viewer-title"></span>
      <a class="original-link" target="_blank" rel="noopener noreferrer" aria-label="Open original in a new tab">Original ${icon('arrow','diagonal')}</a>
      <button type="button" class="round close" aria-label="Close review" autofocus>${icon('close')}</button>
    </div>
    <div class="review-full"></div>
    <div class="viewer-actions">${arrows('View previous','View next')}<span role="status"></span></div>
  </dialog>`;
}

export function renderSite(input) {
  const {site:s, sizes, looks, reviews} = publicCatalog(normalize(input));
  const first=looks[0];
  const originalChart = JSON.stringify(sizes)===JSON.stringify(defaultSizes);
  const chart = originalChart ? 'assets/brand/size-chart.png' : '#size-title';
  const swatches = looks.map((l,i) => {
    const fabric=original(l,'detail')?'':`;--swatch:50% 50%;--fabric:url('${l.detail}');--fabric-size:170%`;
    return `<a class="${classes(l)}" style="${style(l)}${fabric}" href="#${l.id}"${i===0?' aria-current="true"':''}><span></span>${e(l.name)}</a>`;
  }).join('\n        ');
  const fullIds=looks.filter(l=>l.cut==='full').map(l=>l.id).join(' ');
  const sleevelessIds=looks.filter(l=>l.cut==='sleeveless').map(l=>l.id).join(' ');
  const fields = Object.fromEntries(Object.entries(s).map(([k,value])=>[k,e(value)]));
  const name = e(first.name);
  const profile='https://www.instagram.com/'+s.instagram+'/';
  const announcement=s.ordersOpen?'Shop the collection · Order on Instagram':s.announcement;
  Object.assign(fields,{
    meta:e('Discover '+looks.slice(0,5).map(l=>l.name).join(', ')+'. '+s.intro.replace(/\n/g,' ')+' '+announcement+'.'),
    shareAlt:'Vannriti — '+name,
    announcementLink:s.ordersOpen?shopOrigin+'/':'#online',
    shopLink:s.ordersOpen?`<a class="shop-link" href="${shopOrigin}/">Shop ${icon('arrow','diagonal')}</a>`:'',
    announcement:flower+' '+e(announcement)+' '+flower, origin:flower+' '+e(s.origin),
    headline:e(s.headline)+'<br><em>'+e(s.headlineEm)+'</em>',
    intro:e(s.intro).replaceAll('\n','<br> '),
    featured:`<a id="featured" href="#${first.id}" aria-label="Discover ${name}">${photo(first,true)}</a>`,
    slideLabel:`<span class="look-count">01 / ${count(looks.length)}</span><span class="look-name">${name}</span>`,
    collectionTitle:e(s.collectionTitle)+' <em>'+e(s.collectionEm)+'</em>',
    swatches,chapters:looks.map((l,i)=>chapter(l,i,looks,chart,s.ordersOpen)).join('')+'\n        ',
    reviews:reviewsSection(reviews,looks),
    reviewsLink:reviews.length?'<a href="#reviews">Reviews</a>':'',
    story:'<p>'+e(s.story).replace(/\b(vannam|riti)\b/g,'<em>$1</em>')+'</p>'+(s.storyEnd?'<p>'+e(s.storyEnd)+'</p>':''),
    launch:s.ordersOpen?`
        <svg class="bloom" aria-hidden="true"><use href="#flower"/></svg>
        <h2 id="online-title">Shop the<br><em>collection.</em></h2>
        <p>Choose your size, then send us a message on Instagram.<br class="wide-only"> We’ll confirm the price and availability with you.</p>
        <a href="${shopOrigin}/" class="button">Explore the shop ${icon('arrow','diagonal')}</a>
      `:`
        <svg class="bloom" aria-hidden="true"><use href="#flower"/></svg>
        <h2 id="online-title">${e(s.online)}<br><em>${e(s.onlineEm)}</em></h2>
        <p>${e(s.onlineNote).replace(' drops and ', ' drops<br class="wide-only"> and ')}</p>
        <a href="${profile}" ${external} class="button">${icon('ig')}Follow @${e(s.instagram)} ${icon('arrow','diagonal')}</a>
      `,
    chart,originalChart:originalChart ? `<a class="text-link" href="${chart}" download="Vannriti-Size-Chart.png">Download the original chart ${icon('arrow','down')}</a>` : '',
    finder:s.finder?'':'data-disabled ',fullIds,sleevelessIds,hideFull:fullIds?'':' hidden',hideSleeveless:sleevelessIds?'':' hidden',
    printChoices:looks.map(l=>`<button type="button" data-print="${l.id}" class="${classes(l)}" style="${style(l)}"><span class="sample closeup"></span><strong>${e(l.colour)}</strong><small>${e(l.name)}</small></button>`).join('\n        '),
    sizes:sizes.map(([size,...values])=>`<tr><th scope="row">${e(size)}</th>${values.map(v=>'<td>'+e(v)+'</td>').join('')}</tr>`).join('\n        ')
  });
  return layout.replace(/\{\{([a-zA-Z]+)\}\}/g,(_,key)=>{
    if(!Object.hasOwn(fields,key)) throw new Error('Unknown layout field '+key);
    return fields[key];
  }).replace(/^[ \t]+$/gm,'');
}
