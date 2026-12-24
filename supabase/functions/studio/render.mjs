import layout from './layout.mjs';
import {escape as e, originals, tones, normalize, publicCatalog, defaultSizes} from './catalog.mjs';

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
function chapter(l,i,all,chart) {
  const name = e(l.name);
  const extra = l.extra.map(p => `<a class="extra-photo" href="${p.src}" data-alt="${e(p.alt || l.name)}" hidden></a>`).join('');
  const status = {soon:'Coming soon',sold:'Sold out'}[l.status];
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
                <a href="${l.photo}" class="button open-look">View the look ${icon('arrow','diagonal')}</a>
                <a href="${chart}" data-size-guide class="text-link">${icon('ruler')}Size guide</a>
              </div>
              ${social}
            </div>
          </article>`;
}
function reviewsSection(reviews,looks) {
  if (!reviews.length) return '';
  return `<section class="reviews paper" id="reviews" aria-labelledby="reviews-title">
      <p class="eyebrow centerpiece">${flower} Customer reviews</p>
      <h2 id="reviews-title">In your <em>words.</em></h2>
      <div class="review-strip" tabindex="0" role="region" aria-label="Customer screenshots">
        ${reviews.map((r,i)=>{
          const dress=looks.find(l=>l.id===r.look);
          const label = e([r.label, dress?.name].filter(Boolean).join(' · ') || 'Vannriti customer');
          return `<figure><a href="${r.image}" aria-label="Enlarge review ${i+1}"><img loading="lazy" src="${r.image}" alt="${e(r.text || 'Customer review '+(i+1))}">${icon('expand')}</a>
          <figcaption>${label}</figcaption>${r.text?'<details><summary>Read review</summary><p>'+e(r.text)+'</p></details>':''}</figure>`;
        }).join('\n        ')}
      </div>
      ${reviews.length>1 ? `<div class="review-controls"><button type="button" class="round prev" aria-label="Previous review">${icon('arrow','left')}</button><button type="button" class="round next" aria-label="Next review">${icon('arrow')}</button></div>` : ''}
    </section>
    <dialog class="review-viewer" aria-label="Customer review"><button type="button" class="round close" aria-label="Close review" autofocus>${icon('close')}</button><div></div></dialog>`;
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
  Object.assign(fields,{
    meta:e('Discover '+looks.slice(0,5).map(l=>l.name).join(', ')+'. '+s.intro.replace(/\n/g,' ')+' '+s.announcement+'.'),
    shareAlt:'Vannriti — '+name,
    announcement:flower+' '+e(s.announcement)+' '+flower, origin:flower+' '+e(s.origin),
    headline:e(s.headline)+'<br><em>'+e(s.headlineEm)+'</em>',
    intro:e(s.intro).replaceAll('\n','<br> '),
    featured:`<a id="featured" href="#${first.id}" aria-label="Discover ${name}">${photo(first,true)}</a>`,
    slideLabel:`<span class="look-count">01 / ${count(looks.length)}</span><span class="look-name">${name}</span>`,
    collectionTitle:e(s.collectionTitle)+' <em>'+e(s.collectionEm)+'</em>',
    swatches,chapters:looks.map((l,i)=>chapter(l,i,looks,chart)).join('')+'\n        ',
    reviews:reviewsSection(reviews,looks),
    story:'<p>'+e(s.story).replace(/\b(vannam|riti)\b/g,'<em>$1</em>')+'</p>'+(s.storyEnd?'<p>'+e(s.storyEnd)+'</p>':''),
    launch:`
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
