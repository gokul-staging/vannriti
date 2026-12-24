import {escape as e, originals, tones, siteFields, stockFor, shopOrigin} from '../supabase/functions/studio/catalog.mjs';

const paths={
  home:'M3 4h7v7H3zM14 4h7v4h-7zM3 15h7v5H3zM14 12h7v8h-7z',
  dress:'M9 3c0 4 6 4 6 0l4 2-3 6 5 9c-5 2-13 2-18 0l5-9-3-6zM8 11h8',
  shop:'M5 8h14l1.5 13h-17ZM9 10V6a3 3 0 0 1 6 0v4',
  price:'M3 4h9l9 9-8 8-10-10zM8.5 8A.5.5 0 1 1 7.5 8a.5.5 0 1 1 1 0',
  reviews:'M4 4h16v13h-9l-5 4v-4H4zM8 9h8m-8 4h5',
  photo:'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M16 8a1.4 1.4 0 1 0 .01 0',
  web:'M3 4h18v16H3zM3 9h18M10 9v11M6 6.5h.2',
  ruler:'M2 16 16 2l6 6L8 22zM7 11l3 3m0-6 2 2m1-5 3 3',
  history:'M3 11a9 9 0 1 1 2.2 7M3 5v6h6M12 7v6l4 2',
  team:'M17 21v-2.2C17 15 14 14 9.5 14S2 15 2 19v2M13.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0m3-3a4 4 0 0 1 0 7m2 4c2 .5 3.5 2 3.5 4v2',
  exit:'M10 4H4v16h6m-1-8h12m-4-4 4 4-4 4',
  external:'M5 19 19 5M6 5h13v13',
  arrow:'M3 12h17m-7-7 7 7-7 7',back:'M21 12H4m7-7-7 7 7 7',
  up:'M12 20V4m-6 6 6-6 6 6',down:'M12 4v16m-6-6 6 6 6-6',
  close:'M5 5l14 14M19 5 5 19',menu:'M3 6h18M3 12h18M3 18h18',
  plus:'M4 12h16M12 4v16',check:'M4 12l5 5L20 6',
  cloud:'M7 18h-.5A4.5 4.5 0 0 1 6 9a6.5 6.5 0 0 1 12.7 1.6A3.8 3.8 0 0 1 18 18h-1m-9-3 3 3 5-6',
  eye:'M2 12S5.5 5 12 5s10 7 10 7-3.5 7-10 7S2 12 2 12m13 0a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  edit:'M14 5l5 5M4 20l5-1L21 7a2 2 0 0 0-4-4L5 15z',
  upload:'M12 16V3M6 9l6-6 6 6M4 15v5h16v-5',
  phone:'M6 2h12v20H6zM11 19h2',desktop:'M2 4h20v13H2zM8 21h8m-4-4v4',
  trash:'M3 6h18m-12 0V3h6v3M6 6l1 15h10l1-15m-8 5v5m4-5v5',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
  dots:'M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1',
  book:'M4 4h7l1 2 1-2h7v16h-7l-1 1-1-1H4zM12 6v14',
  rotate:'M5 5a9 9 0 1 1-2 9M5 1v5h5',
  mail:'M2 5h20v14H2zM3 6l9 7 9-7'
};
export const icon=(name,cls='')=>`<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='dots'?3:1.6}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
export const flower=`<svg class="flower" viewBox="-20 -20 40 40" aria-hidden="true" fill="currentColor">${Array.from({length:8},(_,i)=>'<path d="M0-5C-8-11-5-19 0-19S8-11 0-5Z" transform="rotate('+i*45+')"/>').join('')}<circle r="3.2"/></svg>`;
const brand='<img class="brand" src="../assets/brand/wordmark.svg" alt="Vannriti" width="172" height="31">';
export const btn=(act,text,symbol,cls='',attr='')=>`<button type="button" class="btn ${cls}" data-act="${e(act)}" ${attr}>${symbol?icon(symbol):''}${e(text)}</button>`;
export const tool=(act,title,symbol,attr='')=>`<button type="button" class="tool" data-act="${e(act)}" title="${e(title)}" aria-label="${e(title)}" ${attr}>${icon(symbol)}</button>`;
export const modalHead=title=>`<div class="modal-head"><h2 id="modalTitle">${e(title)}</h2>${tool('close','Close','close')}</div>`;
const pages={overview:['home','Overview'],collection:['dress','Collection'],inventory:['shop','Stock & orders'],prices:['price','Prices'],reviews:['reviews','Customer reviews'],media:['photo','Media library'],website:['web','Website'],sizes:['ruler','Size guide'],history:['history','Publish history'],access:['team','Team access']};
const carat=icon('arrow','carat');
const link=(title,cls='')=>`<a href="../" class="${cls}" target="_blank" rel="noopener">${title}${icon('external')}</a>`;
export const roles={owner:'Owner',editor:'Editor'};
export const when=value=>value?new Date(value).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'';
export const pill=status=>`<span class="pill ${status}">${({live:'Visible',hidden:'Hidden',soon:'Coming soon',sold:'Sold out'})[status]}</span>`;
export const initial=email=>e(email.charAt(0).toUpperCase());

export function login({state,error,google,email}) {
  const started=state==='sent';
  return `<main class="login">
    <section class="login-panel">
      <a class="login-brand" href="../">${brand}</a>
      <div class="login-form">
        <div class="kicker">${flower} Vannriti Studio</div>
        <h1>${started?'Check your <em>email.</em>':'Welcome <em>back.</em>'}</h1>
        ${error?`<p class="warning" role="alert">${e(error)}</p>`:''}
        ${state==='unconfigured'?'<p>Studio sign-in is being set up.</p>':
          state==='preview'?`<p>This preview saves changes on this computer. Your public site stays unchanged.</p>${btn('local','Open local studio','arrow','primary full')}`:
          state==='denied'?btn('signout','Use another account','exit','primary full'):
          started?`<p>Open the link sent to <strong>${e(email)}</strong> in this browser within 15 minutes. If you’re new, the email will ask you to confirm your address.</p>${btn('login','Use another email','back','ghost full')}`:
          `<p>Sign in to manage your collection, photos and customer reviews.</p>
          ${google?`<button type="button" class="btn google full" data-act="google"><span aria-hidden="true">G</span>Continue with Google</button><div class="or">or</div>`:''}
          <form id="signIn"><label>Email address<input name="email" type="email" required maxlength="254" placeholder="you@example.com" autocomplete="email" value="${e(email||'')}"></label>
          <button type="submit" class="btn primary full">Send sign-in link ${icon('arrow')}</button></form>`}
        <div class="private">${icon('lock')} For approved team members only</div>
      </div>
      ${link('View lookbook','login-footer')}
    </section>
    <aside class="login-art" aria-hidden="true">
      <div class="arch"><img src="../assets/looks/panithuli.webp" alt=""></div>
      <img class="sprig" src="../assets/art/chintz.webp" alt="">
      <img class="wing" src="../assets/art/butterfly.webp" alt="">
      <span>Made in Madurai ${flower}</span>
    </aside>
  </main>`;
}
export function shell(state,preview) {
  const owner=state.account.role==='owner';
  const email=state.account.email;
  return `<a class="skip" href="#workspace">Skip to editor</a>
    <button type="button" class="shade" aria-label="Close menu" data-act="menu" hidden></button>
    <aside class="sidebar" id="sidebar">
      <div class="word"><a href="#" data-act="page:overview">${brand}</a><span>${flower} Studio ${flower}</span>${tool('menu','Close navigation','close')}</div>
      <nav aria-label="Studio">${Object.entries(pages).filter(([key])=>owner||key!=='access').map(([key,[symbol,label]],i)=>
        (key==='website'?'<hr>':'')+`<button data-act="page:${key}" data-nav="${key}">${icon(symbol)}${e(label)}</button>`).join('')}</nav>
      <div class="sidebar-end">
        <img src="../assets/art/chintz.webp" alt="">
        <div class="account"><b>${initial(email)}</b><div><strong>${roles[state.account.role]}</strong><span title="${e(email)}">${e(email)}</span></div>${tool('signout','Sign out','exit')}</div>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <button class="tool hamburger" data-act="menu" aria-controls="sidebar" aria-expanded="false" aria-label="Open navigation">${icon('menu')}</button>
        <div class="crumb"><span>Studio</span> <i>/</i> <b></b></div>
        <div class="sync" role="status"></div>
        ${link('Live site','live-link')}
        <div class="actions">${btn('save','Save draft','cloud','compact')}${btn('preview','Preview','eye','compact primary')}${btn('save-prices','Save prices','lock','compact primary','hidden disabled')}</div>
      </header>
      <div class="banner" id="demo" ${preview?'':'hidden'}>Local preview · Publishing only changes this local copy</div>
      <div class="banner" id="notice" role="status" hidden></div>
      <main id="workspace" tabindex="-1"></main>
    </div>`;
}
export const heading = (a,b,note,action='')=>`<div class="heading"><div><h1>${e(a)} <em>${e(b)}</em></h1><p>${e(note)}</p></div>${action}</div>`;
export function field(label,path,value,{max=120,area=0,type='text',help='',placeholder='',attrs=''}={}) {
  const input=`data-field="${path}" maxlength="${max}" placeholder="${e(placeholder)}" ${attrs}`;
  return `<label>${e(label)}${area?`<textarea rows="${area}" ${input}>${e(value)}</textarea>`:`<input type="${type}" ${input} value="${e(value)}">`}${help?'<small>'+e(help)+'</small>':''}</label>`;
}
export function select(label,path,value,options) {
  return `<label>${e(label)}<select data-field="${path}">${Object.entries(options).map(([id,name])=>`<option value="${e(id)}" ${value===id?'selected':''}>${e(name)}</option>`).join('')}</select></label>`;
}
const tick=(label,path,value,disabled=false)=>`<label class="check"><input type="checkbox" data-field="${path}" ${value?'checked':''} ${disabled?'disabled':''}><span>${e(label)}</span></label>`;
export const panel=(title,body,extra='')=>`<section class="panel"><div class="section-heading"><h2>${e(title)}</h2>${extra}</div>${body}</section>`;
export function art(look,url,mode='thumbnail') {
  const style = look.photo === 'assets/looks/'+look.id+'.webp' && Object.hasOwn(originals,look.id) ? look.id:'';
  return `<div class="art ${mode} ${style}" style="background:${tones[look.tone][1]}">${look.photo?`<img src="${e(url(look.photo))}" alt="">`:icon('photo')}</div>`;
}
const title=l=>e(l.name||'Untitled dress');
const counts=(n,s)=>n+' '+s+(n===1?'':'es');
const navButton=(name,txt)=>btn('page:'+name,txt,'arrow','link-btn reverse');
export function dashboard(state,url) {
  const {looks,reviews}=state.catalog;
  const visible=looks.filter(l=>l.status!=='hidden');
  const lead=visible[0]||looks[0];
  const i=looks.indexOf(lead);
  const published=reviews.filter(r=>r.visible&&r.confirmed&&r.image&&(!r.look||visible.some(l=>l.id===r.look)));
  const reviewCount=published.filter(r=>r.kind!=='photo').length;
  const photoCount=published.length-reviewCount;
  return `${heading('Your','lookbook','Manage the pieces and stories on Vannriti.',btn('new','Add dress','plus','primary'))}
    <div class="overview-grid">
      <div class="feature" style="--wash:${tones[lead?.tone||'teal'][1]};--accent:${tones[lead?.tone||'teal'][0]}">
        <div class="feature-copy">
          <div class="kicker">${flower} Homepage feature</div>
          <h2>${lead?title(lead):'Vannriti'}</h2>
          <p>${lead?e([lead.colour,lead.type].filter(Boolean).join(' · ')):'Add your first dress'}</p>
          ${btn(lead?'edit:'+i:'new',lead?'Edit dress':'Add dress',lead?'edit':'plus','light')}
        </div>
        ${lead?art(lead,url,'hero-art'):''}
        <img src="../assets/art/chintz.webp" class="feature-sprig" alt="">
      </div>
      <section class="shortcuts">
        <button data-act="page:collection">${icon('dress')}<span><strong>${counts(visible.length,'dress')}</strong><small>${looks.length-visible.length} hidden</small></span>${carat}</button>
        <button data-act="page:reviews">${icon('reviews')}<span><strong>${reviewCount} review${reviewCount===1?'':'s'}</strong><small>${photoCount?photoCount+' customer photo'+(photoCount===1?'':'s'):reviews.length?'Manage screenshots':'Add a screenshot'}</small></span>${carat}</button>
        <button data-act="page:inventory">${icon('shop')}<span><strong>Stock &amp; orders</strong><small>${state.catalog.site.ordersOpen?'Orders open':'Orders paused'} · Edit sizes</small></span>${carat}</button>
      </section>
    </div>
    <div class="section-heading collection-head"><h2>Collection</h2>${navButton('collection','Manage all')}</div>
    <div class="tiles">${looks.slice(0,4).map((l,j)=>`<button class="tile" data-act="edit:${j}">
      ${art(l,url)}<span class="tile-text"><span><strong>${title(l)}</strong><small>${e(l.type)}</small></span>${icon('edit')}</span>
      ${l.status==='live'?'':pill(l.status)}
    </button>`).join('')}</div>`;
}
function reorder(group,i,n) {
  return `<div class="reorder">${tool('move:'+group+':'+i+':-1','Move up','up',i?'':'disabled')}${tool('move:'+group+':'+i+':1','Move down','down',i===n-1?'disabled':'')}</div>`;
}
export function collection({looks},url) {
  const lead=looks.findIndex(l=>l.status!=='hidden');
  return `${heading('The','collection','The first visible dress opens the homepage. Drag to reorder, or use the arrows.',btn('new','Add dress','plus','primary'))}
    <div class="panel rows">${looks.map((l,i)=>`<div class="piece" draggable="true" data-drag="${i}">
      ${icon('dots','grip')}<button class="piece-main" data-act="edit:${i}">${art(l,url,'mini')}<span><strong>${title(l)}</strong>
      <small>${e(l.type)}${i===lead?' · Homepage':''}</small></span></button>${pill(l.status)}
      ${reorder('looks',i,looks.length)}${tool('edit:'+i,'Edit '+(l.name||'dress'),'edit')}
    </div>`).join('') || '<p>Add a dress to start your collection.</p>'}</div>`;
}
export function sizeOptions(catalog,i){
  const l=catalog.looks[i], active=stockFor(l,catalog.sizes);
  return `<div class="size-options" role="group" aria-label="${title(l)} availability">${catalog.sizes.map(([value],j)=>{
    const size=value.trim(),on=active.includes(size);
    return `<button type="button" data-act="stock:${i}:${j}" aria-pressed="${on}" aria-label="${title(l)} size ${e(size)} available" ${size?'':'disabled'}>
      <strong>${e(size||'—')}</strong><span>${on?'Available':'Sold out'}</span></button>`;
  }).join('')}</div>
  <p class="stock-override" ${l.status==='live'?'hidden':''}>Only dresses marked Visible can take orders. These sizes will be saved for later.</p>`;
}
export function inventory(catalog,url){
  const {looks,site:s}=catalog;
  return heading('Stock','& orders','Tap a size to switch between available and sold out. Publish to update the shop.',
    btn('test-shop','Test shop','eye','ghost'))+
    `<section class="panel shop-switch">
      <div><h2>Instagram orders</h2><p id="order-help">${orderHelp(s.ordersOpen)}</p>
      <a class="text-original" target="_blank" rel="noopener noreferrer" href="${shopOrigin}/">shop.vannriti.app ${icon('external')}</a></div>
      <label class="order-toggle"><input type="checkbox" role="switch" aria-describedby="order-help" data-field="site.ordersOpen" ${s.ordersOpen?'checked':''}><span>Open orders</span></label>
    </section>
    <div class="section-heading collection-head stock-head"><h2>Availability by size</h2><div>${btn('page:prices','Prices','price','link-btn')}${navButton('sizes','Size guide')}</div></div>
    <div class="stock-list panel">${looks.map((l,i)=>`<section class="stock-row">
      <button class="piece-main" data-act="edit:${i}">${art(l,url,'mini')}<span><strong>${title(l)}</strong><small>${l.status==='live'?e(l.colour):pill(l.status)}</small></span></button>
      <div class="size-settings">${sizeOptions(catalog,i)}</div>
    </section>`).join('')||'<p>Add a dress in Collection first.</p>'}</div>
    <p class="hint">Customers send a request to @${e(s.instagram)}. Confirm availability and pricing in the DM. When a size sells out, mark it here and publish.</p>`;
}
export const orderHelp=open=>open?'Publishing will enable requests for available sizes and show shop links in the lookbook.':'Orders are paused in this draft. Mark a size available and use Test shop to open Instagram privately. Turn this on and publish when ready.';
function photoInput(label,path,src,url,mode) {
  return `<div class="upload ${mode}" data-drop="${path}" data-mode="${mode}">
    <strong>${e(label)}</strong>
    <button type="button" class="drop" data-act="file:${path}:${mode}" aria-label="${e('Upload '+label)}">
      ${src?`<img src="${e(url(src))}" alt="">`:`<span>${icon('upload')}Upload image</span>`}
    </button>
    <div class="upload-actions">${src?btn('file:'+path+':'+mode,'Replace','upload','link-btn')+tool('crop:'+path+':'+mode,'Crop '+label,'edit'):'<small>JPEG, PNG or WebP</small>'}
    ${mode==='extra'?tool('remove-photo:'+path,'Remove extra photo','trash'):''}</div>
  </div>`;
}
export function dress(catalog,i,url) {
  const l=catalog.looks[i], p='looks.'+i+'.';
  const f=(label,key,opts)=>field(label,p+key,l[key],opts);
  return `<div class="return">${btn('page:collection','Collection','back','link-btn')}</div>
    ${heading('Edit',l.name||'new dress','Changes stay private until you publish.',btn('page:collection','Done','check','primary'))}
    <div class="columns">
      <div class="column">
      ${panel('Size availability',`<div class="size-settings">${sizeOptions(catalog,i)}</div><div class="price-shortcut"><p>Tap a size to change its status.</p>${btn('dress-prices:'+i,'Edit prices','price','link-btn')}</div>`,navButton('inventory','All stock'))}
      ${panel('Dress details',`<div class="form-grid">
        ${f('Dress name','name',{max:32})}
        ${select('Visibility',p+'status',l.status,{live:'Visible',hidden:'Hidden',soon:'Coming soon',sold:'Sold out'})}
        ${f('Garment type','type',{max:32,placeholder:'Short kurti'})}
        ${select('Silhouette',p+'cut',l.cut,{full:catalog.site.fullLabel,sleeveless:catalog.site.sleevelessLabel})}
        ${f('Print colour','colour',{max:28,placeholder:'Ivory & blue'})}
        ${select('Page palette',p+'tone',l.tone,Object.fromEntries(Object.keys(tones).map(k=>[k,k[0].toUpperCase()+k.slice(1)])))}
      </div>
      ${f('Description','description',{max:450,area:4})}
      ${field('Details, one per line',p+'features',l.features.join('\n'),{area:4,max:450,help:'Up to six details. The first and last appear on the lookbook card.'})}
      ${f('Instagram post or Reel (optional)','instagram',{type:'url',max:1024,placeholder:'https://www.instagram.com/p/…',help:'Sharing parameters are removed automatically.'})}
      <div class="between">${btn('feature:'+i,'Feature on homepage','home','link-btn',l.status==='hidden'?'disabled':'')}
      ${btn('remove:looks:'+i,'Remove dress','trash','link-btn danger')}</div>`)}
      </div>
      <div class="column">
        ${panel('Dress photos',`<div class="picture-grid">
          ${photoInput('Model photo',p+'photo',l.photo,url,'model')}
          ${photoInput('Fabric detail',p+'detail',l.detail,url,'fabric')}
        </div>
        ${f('Describe the model photo','photoAlt',{max:220})}
        ${f('Describe the fabric detail','detailAlt',{max:220})}
        <p class="hint">Your photos also update the print finder and the downloadable dress card.</p>`)}
        ${panel('More gallery photos',`<div class="picture-grid">${l.extra.map((x,j)=>`<div>${photoInput('Photo '+(j+1),p+'extra.'+j+'.src',x.src,url,'extra')}${field('Image description',p+'extra.'+j+'.alt',x.alt,{max:220})}</div>`).join('')}</div>
        ${l.extra.length<8?btn('file:'+p+'extra.'+l.extra.length+'.src:extra','Add gallery photo','plus','ghost'):''}`)}
      </div>
    </div>`;
}
export function reviews(catalog,url) {
  const list=catalog.reviews;
  const groups=[['message','In your words','Add review','new-review'],['photo','Through your lens','Add photo','new-photo']];
  const actions=`<div class="review-tools">${btn('new-review','Add review','plus','primary')}${btn('new-photo','Add photo','photo','ghost')}</div>`;
  return heading('Customer','reviews','Messages and customer photos appear separately on the website. The arrows change their order.',actions)+
    groups.map(([kind,group,add,action])=>{
      const rows=list.map((r,i)=>({r,i})).filter(({r})=>(r.kind||'message')===kind);
      const isPhoto=kind==='photo';
      const title=`<div class="section-heading collection-head"><h2>${e(group)}</h2><small>${rows.length} ${isPhoto?'photo':'message'}${rows.length!==1?'s':''}</small></div>`;
      if(!rows.length)return title+`<div class="empty panel"><div class="envelope">${icon(isPhoto?'photo':'mail')}${flower}</div>
        <h2>${isPhoto?'Customer photos':'Your first review'}</h2>
        <p>${isPhoto?'Share photos from your customers with their permission.':'Upload a screenshot and check the details before sharing.'}</p>
        ${btn(action,isPhoto?add:'Upload a screenshot','upload','primary')}</div>`;
      return title+`<div class="tiles review-tiles">${rows.map(({r,i},j)=>{
        const dress=catalog.looks.find(l=>l.id===r.look);
        const visible=r.visible&&r.image&&r.confirmed&&(!r.look||dress?.status!=='hidden');
        const label=r.label||dress?.name||(isPhoto?'Customer photo':'Review');
        return `<article class="review-tile">
          <button class="review-open" data-act="review:${i}">${r.image?`<img loading="lazy" src="${e(url(r.image))}" alt="${isPhoto?'Customer photo':'Review screenshot'}">`:icon('photo')}
          <strong>${e(label)}<small>${String(j+1).padStart(2,'0')}</small></strong>
          <span>${e(r.excerpt||r.text||(isPhoto?'Edit photo':'Edit screenshot'))}</span></button>
          <div class="between">${pill(visible?'live':'hidden')}<div class="reorder">
            ${tool('move-note:'+i+':-1','Move earlier','up',j?'':'disabled')}
            ${tool('move-note:'+i+':1','Move later','down',j===rows.length-1?'disabled':'')}
            ${tool('review:'+i,'Edit '+label,'edit')}
          </div></div>
        </article>`;
      }).join('')}</div>`;
    }).join('');
}
export function review(catalog,i,url) {
  const r=catalog.reviews[i],p='reviews.'+i+'.',photo=r.kind==='photo';
  const caption=photo?'Customer photo':'Customer message';
  const note=photo?'For “Through your lens”.':'For “In your words”.';
  return `<div class="return">${btn('page:reviews','Customer reviews','back','link-btn')}</div>
    ${heading(photo?'Customer':'Review',photo?'photo':'screenshot',note+' Changes stay private until you publish.',btn('page:reviews','Done','check','primary'))}
    <div class="columns">
    ${panel(photo?'Photograph':'Screenshot',photoInput(caption,p+'image',r.image,url,'review')+
      (r.image?`<a class="text-original" href="${e(url(r.image))}" target="_blank" rel="noopener">Open full image ${icon('external')}</a>`:'')+
      '<p class="hint">Check for personal information before sharing. Public images may remain in Git history.</p>')}
    ${panel(photo?'Photo details':'Review details',
      select('Dress (optional)',p+'look',r.look,{'':'No dress tag',...Object.fromEntries(catalog.looks.map(l=>[l.id,l.name||'Untitled dress']))})+
      field('Credit (optional)',p+'label',r.label,{max:48,placeholder:'First name or initials'})+
      field(photo?'Describe the photo':'Customer message',p+'text',r.text,{area:photo?3:5,max:1000,help:photo?'Describe the outfit for people using a screen reader.':'Transcribe the customer’s own words for people using a screen reader.'})+
      (photo?'':field('Featured quote (optional)',p+'excerpt',r.excerpt||'',{area:3,max:180,help:'Copy a phrase from the message above. Leave blank to use the message or its opening lines.'}))+
      tick('I have permission to publish this file and have checked all visible details.',p+'confirmed',r.confirmed,!r.image)+
      tick('Show on the website when published',p+'visible',r.visible,!r.confirmed||!r.image)+
      '<p class="hint">Add an image and confirm permission to enable sharing. Items tagged to a hidden dress also stay hidden.</p>'+
      btn('remove:reviews:'+i,photo?'Remove photo':'Remove review','trash','link-btn danger'))}
    </div>`;
}
export function website({site:s}) {
  const f=(label,key,area=0)=>field(label,'site.'+key,s[key],{area,max:siteFields[key]});
  return `${heading('Website','settings','Edit the words your visitors see throughout the lookbook.')}
    <div class="columns"><div class="column">
    ${panel('Homepage',f('Announcement','announcement')+f('Location line','origin')+f('Headline','headline')+
      f('Italic headline','headlineEm')+f('Introduction','intro',3)+f('Collection title','collectionTitle')+f('Italic collection title','collectionEm'))}
    ${panel('Print finder',tick('Enable Find my print','site.finder',s.finder)+f('First silhouette','fullLabel')+f('Description','fullDetail')+
      f('Second silhouette','sleevelessLabel')+f('Description','sleevelessDetail'))}
    </div><div class="column">
    ${panel('Our story',f('First paragraph','story',5)+f('Second paragraph','storyEnd',4))}
    ${panel('Launch & links','<p class="hint">When orders are open, shop links replace the coming soon announcement and launch message.</p>'+f('Heading','online')+f('Italic heading','onlineEm')+f('Opening message','onlineNote',3)+f('Instagram username','instagram')+f('Shipping & returns','shipping',4))}
    </div></div>`;
}
export function sizes({sizes,site}) {
  return `${heading('Size','guide','Enter ranges in inches. The website converts them to centimetres.')}
    ${panel('Measurements',`<div class="size-scroll"><table><thead><tr><th>Size</th><th>Bust</th><th>Waist</th><th>Hip</th><th></th></tr></thead><tbody>
    ${sizes.map((row,i)=>`<tr>${row.map((v,j)=>`<td><input aria-label="${['Size','Bust','Waist','Hip'][j]} row ${i+1}" maxlength="${j?14:10}" data-field="sizes.${i}.${j}" value="${e(v)}"></td>`).join('')}<td>${tool('remove:sizes:'+i,'Remove size '+row[0],'trash',sizes.length===1?'disabled':'')}</td></tr>`).join('')}</tbody></table></div>
    ${btn('add-size','Add size','plus','ghost')}
    ${field('Measuring instructions','site.measurements',site.measurements,{max:350,area:3})}
    <p class="hint">New and renamed sizes start sold out on every dress. Set availability in Stock &amp; orders. Editing measurements hides the original chart download.</p>`)}
  `;
}
export function access(team) {
  return `${heading('Team','access','Only the owner can manage this list. Editors can update and publish the lookbook.')}
    ${panel('Approved accounts',`<form class="invite" id="invite"><label>Editor email address<input required type="email" name="editor" autocomplete="off" placeholder="name@example.com"></label><button class="btn primary">${icon('plus')}Add editor</button></form>
    <p class="hint">Enter the exact email they use with Google. Adding an editor grants access without sending an email. Share the Studio link with them after adding them.</p>
    <p class="hint">Revoke blocks their next request, even in an open session. You can then restore access or remove their address from this list.</p>
    ${team.map((m,i)=>`<div class="person"><b>${initial(m.email)}</b><div><strong>${e(m.email)}</strong><small>${m.enabled ? roles[m.role]:'Access revoked'}</small></div>
    ${m.role==='owner'?icon('lock'):`<span class="member-actions">${btn('access:'+i,m.enabled?'Revoke':'Restore',null,'ghost')}
      ${m.enabled?'':btn('remove-editor:'+i,'Remove','trash','link-btn danger')}</span>`}</div>`).join('')}`)}
  `;
}
export function historyPage(versions) {
  return `${heading('Publish','history','Restore a previous collection into a private draft. Preview and publish when you are ready.')}
    ${panel('Recent versions',versions.map((v,i)=>`<div class="person">${icon('history')}<div><strong>${e(when(v.at))}</strong><small>${e(v.message)} · ${e(v.ref.slice(0,7))}</small></div>${btn('restore:'+i,'Load draft',null,'ghost')}</div>`).join('')||'<p>No published versions yet.</p>')}
    `;
}
export function library(catalog,url) {
  const entries = catalog.looks.flatMap((l,i)=>[
    [l.photo,l.name,'Model','edit:'+i],[l.detail,l.name,'Fabric','edit:'+i],
    ...l.extra.map(x=>[x.src,l.name,'Gallery','edit:'+i])
  ]).concat(catalog.reviews.map((r,i)=>[r.image,r.label||catalog.looks.find(l=>l.id===r.look)?.name||'Customer',r.kind==='photo'?'Customer photo':'Review','review:'+i])).filter(x=>x[0]);
  return `${heading('Media','library',entries.length+' photos in your current draft. Select a photo to edit it in context.')}
    <div class="tiles media-grid">${entries.map(([src,name,kind,action])=>`<button class="tile" data-act="${action}"><img src="${e(url(src))}" alt="">
    <span class="tile-text"><span><strong>${e(name)}</strong><small>${kind}</small></span>${icon('edit')}</span></button>`).join('')}</div>`;
}
