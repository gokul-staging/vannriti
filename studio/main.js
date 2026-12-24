import {setup,api,isPreview,canGoogle,requestEmail,verifyCode,googleLogin,signOut} from './session.js';
import * as UI from './ui.js';
import {PriceEditor} from './pricing.js';
import {btn,icon,tool,modalHead,when} from './ui.js';
import {normalize,publicCatalog,cardFields,media,uploadPath,collectionHeading,postLink,stockFor,shopOrigin,orderable} from '../supabase/functions/studio/catalog.mjs';
import {renderShop,shopStock,lookbook} from '../shop/view.mjs';
import {withPrivateItems} from '../supabase/functions/studio/reconcile.mjs';
import {renderSite} from '../supabase/functions/studio/render.mjs';
import {remember,clearImages,cropImage,generateCard,loadImage,src,pending} from './images.js';

const $=(s,el=document)=>el.querySelector(s);
const app=$('#app'),modal=$('#modal'),picker=$('#filePicker'),progress=$('#progress');
const keys={overview:'Overview',collection:'Collection',inventory:'Stock & orders',prices:'Prices',edit:'Dress editor',reviews:'Customer reviews',review:'Review editor',media:'Media library',website:'Website',sizes:'Size guide',history:'Publish history',access:'Team access'};
const clone=structuredClone;
let email='',state,place='overview',pos=0,team=[],history=[],fileTarget,pricing;
let busy=false,dirty=false,toastTimeout,sessionState,deliveryCheck;
const signatures=new Map();
const cardKey=(look,handle)=>cardFields(look)+':'+look.type+':'+handle;
const saveSignature=(l,handle)=>{ if(l.card) signatures.set(l.card,cardKey(l,handle)); };
function notice(text,bad=false) {
  const bar=$('#notice');
  if (!bar) return;
  bar.textContent=text;bar.hidden=!text;bar.classList.toggle('warning',bad);
}
function toast(message,bad=false) {
  clearTimeout(toastTimeout);
  const box=$('.toast');
  box.hidden=false;box.classList.toggle('bad',bad);box.textContent=message;
  toastTimeout=setTimeout(()=>box.hidden=true,bad?8000:3800);
}
function working(message) {
  $('strong',progress).textContent=message;
  progress.hidden=false;
  app.inert=true;
  if(modal.open) modal.inert=true;
}
async function run(fn) {
  if(busy)return;
  busy=true;
  try { await fn(); }
  catch(err) {
    if(modal.open) modal.close();
    if ([401,403].includes(err.status) && !state) login('denied',err.message);
    else if(err.status===401 || (err.status===403 && err.message.includes('studio access'))) {
      clearImages();state=null;dirty=false;login('denied',err.message);
    } else if(!state) login(sessionState==='unconfigured'?'unconfigured':'login',err.message);
    else {
      toast(err.message||'Something went wrong. Please try again.',true);
      if(err.status===409 && !pricing) notice(err.message,true);
    }
  } finally { busy=false;progress.hidden=true;app.inert=false;modal.inert=false; }
}
function login(mode,error='') {
  sessionState=mode;
  signatures.clear();
  team=[];history=[];fileTarget=null;deliveryCheck=null;pricing=null;
  document.title='Vannriti Studio';
  app.innerHTML=UI.login({state:mode,error,email,google:canGoogle()});
  if(mode==='sent') {
    $('.login-form p').insertAdjacentHTML('afterend',`<details><summary>Have an email code?</summary><form id="verifyCode"><label>One-time code<input name="token" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6,10}" required></label><button class="btn primary full">Confirm</button></form></details>`);
  }
}
function sync() {
  if(!state || !$('.sync'))return;
  $('[data-act=save]').hidden=$('[data-act=preview]').hidden=!!pricing;
  const savePrices=$('[data-act=save-prices]');
  savePrices.hidden=!pricing;
  if(pricing){
    savePrices.disabled=!pricing.dirty;
    $('.sync').innerHTML=pricing.dirty?icon('edit')+'Unsaved prices':icon('lock')+'Studio only';
    return;
  }
  $('.sync').innerHTML=icon(dirty?'edit':'cloud')+(dirty?'Unsaved changes':state.at?'Draft saved':'Up to date');
  $('[data-act=save]').disabled=!dirty;
}
function changed() { dirty=true;sync(); }
function prepareDraft(catalog,ref,rev,at) {
  state.catalog=normalize(clone(catalog),{draft:true});state.ref=ref;state.revision=rev;state.at=at;
  for (const l of catalog.looks) saveSignature(l,catalog.site.instagram);
  dirty=false;
}
async function loadPrivateImages() {
  const live=new Set(media(state.current.catalog));
  const stale=media(state.catalog).filter(p=>uploadPath.test(p) && !live.has(p));
  for(const path of stale) {
    if(src(path).startsWith('blob:')) continue;
    try { remember(path,await api('image',{path})); }
    catch(err) {
      if(err.status!==404) throw err;
      // Older Git versions still reference their immutable published images.
      const res=await fetch('../'+path);
      if(!res.ok) throw new Error('A draft image is missing. Re-upload it before publishing.');
      remember(path,await res.blob());
    }
  }
}
async function open() {
  working('Opening your collection…');
  const result=await api('open');
  state=result;
  const {draft,current}=state;
  state.needsSave=Boolean(draft?.rebased);
  const data=draft||current;
  prepareDraft(data.catalog,data.ref,draft?.revision||null,draft?.at);
  if(draft) {
    for (const l of current.catalog.looks) saveSignature(l,current.catalog.site.instagram);
    // A saved draft may still be waiting for card generation.
    for (const l of state.catalog.looks) {
      if (l.card && !current.catalog.looks.some(x=>x.card===l.card)) signatures.delete(l.card);
    }
  }
  app.innerHTML=UI.shell(state,isPreview());
  await loadPrivateImages();
  if(state.ref!==current.ref) notice('A newer version was published. Your private draft is safe. Review the difference before publishing.',true);
  else if(!state.canPublish) notice('The publishing token is missing. You can still edit and save drafts.',true);
  else if(draft?.updated) notice('A teammate published an update. You’re viewing the latest version with your hidden items.');
  else if(draft) notice('Your private draft was saved '+when(draft.at)+'.');
  await route('overview');
  sync();
}
function toggleMenu(open) {
  const menu=$('.sidebar');
  if(!menu)return;
  menu.classList.toggle('open',open);
  $('.hamburger').setAttribute('aria-expanded',String(open));
  $('.shade').hidden=!open;
  $('.workspace').inert=open;
  if(open) $('[data-nav][aria-current]',menu)?.focus();
  else $('.hamburger').focus({preventScroll:true});
}
matchMedia('(max-width:1060px)').addEventListener('change',()=>{
  if($('.sidebar.open')) toggleMenu(false);
});
async function route(name,index=0,keep=false) {
  if(!state || !keys[name])return;
  if(name==='access' && state.account.role!=='owner') return;
  if(pricing?.dirty&&!confirm('Discard unsaved price changes? Your catalog draft will be kept.'))return;
  if($('.sidebar.open'))toggleMenu(false);
  const work=$('#workspace');
  const currentTop=window.scrollY;
  let nextPrices;
  if(name==='prices'){
    working('Loading private prices…');
    nextPrices=new PriceEditor(await api('prices'));
  }
  if(name==='access'){ working('Loading the team…');team=(await api('team')).team; }
  if(name==='history'){ working('Loading publications…');history=(await api('history')).history; }
  if(!state)return;
  pricing=nextPrices;
  place=name;pos=index;
  const catalog=state.catalog;
  if(name==='website'){
    [catalog.site.collectionTitle,catalog.site.collectionEm]=collectionHeading(catalog.site,catalog.looks);
  }
  const pages={
    overview:()=>UI.dashboard(state,src),collection:()=>UI.collection(catalog,src),edit:()=>UI.dress(catalog,index,src),
    inventory:()=>UI.inventory(catalog,src),
    prices:()=>pricing.render(catalog,src),
    reviews:()=>UI.reviews(catalog,src),review:()=>UI.review(catalog,index,src),
    website:()=>UI.website(catalog),sizes:()=>UI.sizes(catalog),history:()=>UI.historyPage(history),
    access:()=>UI.access(team),media:()=>UI.library(catalog,src)
  };
  work.innerHTML=pages[name]();
  pricing?.update(work);
  $('.workspace').classList.toggle('viewing-prices',!!pricing);
  const pageTitle=name==='review'&&catalog.reviews[index]?.kind==='photo'?'Customer photo':keys[name];
  $('.crumb b').textContent=pageTitle;
  for(const button of document.querySelectorAll('[data-nav]')) {
    if(button.dataset.nav===({edit:'collection',review:'reviews'}[name]||name))button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  document.title=pageTitle+' · Vannriti Studio';
  if(!keep) work.focus({preventScroll:true});
  scrollTo({top:keep?currentTop:0,behavior:'instant'});
  sync();
}
function redraw() { return route(place,pos,true); }
async function savePriceList() {
  if(!pricing?.dirty)return;
  const work=$('#workspace'),editor=pricing;
  const body=editor.changes(work);
  if(!body)return;
  working('Saving private prices…');
  const saved=await api('save-prices',body);
  if(!state||pricing!==editor)return;
  const top=scrollY;
  pricing=new PriceEditor(saved);
  work.innerHTML=pricing.render(state.catalog,src);
  pricing.update(work);
  sync();
  scrollTo({top,behavior:'instant'});
  toast('Prices saved privately for your Studio team.');
}
function fieldRef(path) {
  const parts=path.split('.'),prop=parts.pop();
  return {object:parts.reduce((obj,k)=>obj[k],state.catalog),prop};
}
function forgetSize(label) {
  for(const l of state.catalog.looks)l.availableSizes=l.availableSizes.filter(v=>v!==label.trim());
}
function toggleStock(i,j,target) {
  const {looks,sizes}=state.catalog;
  const l=looks[i],size=sizes[j][0].trim();
  if(!size)return;
  if(sizes.filter(([value])=>value.trim().toLowerCase()===size.toLowerCase()).length!==1)
    throw new Error('Give each size a unique label in Size guide first.');
  const active=stockFor(l,sizes);
  l.availableSizes=active.includes(size)?active.filter(v=>v!==size):[...active,size];
  const box=target.closest('.size-settings');
  box.innerHTML=UI.sizeOptions(state.catalog,i);
  $('button[data-act="stock:'+i+':'+j+'"]',box).focus({preventScroll:true});
  changed();
}
function updateField(input) {
  if(pricing && input.hasAttribute('data-price')){
    // The field already displays the currency symbol. Pasted prices can include it too.
    input.value=input.value.replace(/^\s*₹\s*(?=\d)/,'');
    pricing.update($('#workspace'));
    sync();
    return;
  }
  if(!input.dataset.field||!state)return;
  const {object,prop}=fieldRef(input.dataset.field);
  let value=input.type==='checkbox'?input.checked:input.value;
  if(prop==='features') value=value.split('\n');
  if(prop==='instagram') value=object===state.catalog.site?value.trim().replace(/^@/,'').split('?')[0]:postLink(value);
  if(input.dataset.field.startsWith('sizes.') && prop==='0' && object[prop].trim()!==value.trim())forgetSize(object[prop]);
  object[prop]=value;
  if(prop==='ordersOpen')$('#order-help').textContent=UI.orderHelp(value);
  if(prop==='confirmed'){
    const visible=$('[data-field$=".visible"]');
    if(visible){
      visible.disabled=!value||!object.image;
      if(!value) visible.checked=object.visible=false;
    }
  }
  if(prop==='status') {
    const feature=$('[data-act^="feature:"]');if(feature)feature.disabled=value==='hidden';
    $('.stock-override').hidden=value==='live';
  }
  changed();
}
document.addEventListener('input',ev=>updateField(ev.target));
document.addEventListener('change',ev=>{
  if(pricing&&ev.target.hasAttribute('data-price'))pricing.tidy(ev.target);
});
function addLook() {
  const a=state.catalog.looks;
  if(a.length>=40)throw new Error('You can add up to 40 dresses.');
  a.push({id:'look-'+crypto.randomUUID().slice(0,12),name:'',status:'live',availableSizes:[],type:'Short kurti',cut:'full',tone:'rose',colour:'',
    description:'',features:[],instagram:'',photo:'',photoAlt:'',detail:'',detailAlt:'',extra:[],card:''});
  changed();
  return route('edit',a.length-1);
}
function addReview(kind='message') {
  const a=state.catalog.reviews;
  if(a.length>=60) throw new Error('You can add up to 60 reviews and customer photos in total.');
  a.push({id:'review-'+crypto.randomUUID(),kind,text:'',excerpt:'',label:'',look:'',confirmed:false,visible:false,image:''});
  changed();
  return route('review',a.length-1);
}
function move(group,from,to) {
  const list=state.catalog[group];
  if(from===to || to<0 || to>=list.length)return;
  list.splice(to,0,...list.splice(from,1));
  changed();
  if(place==='edit')pos=to;
  return redraw();
}
async function remove(group,index) {
  const catalog=state.catalog;
  if(group==='sizes'&&catalog.sizes.length===1) return;
  const name={looks:'dress',sizes:'size',reviews:catalog.reviews[index]?.kind==='photo'?'customer photo':'review'}[group];
  if(!confirm('Remove this '+name+' from the draft? The live site only changes after publishing.'))return;
  const [removed]=catalog[group].splice(index,1);
  if(group==='sizes')forgetSize(removed[0]);
  if(group==='looks') for(const r of catalog.reviews.filter(r=>r.look===removed.id)) {r.look='';r.visible=false;}
  changed();await route(group==='looks'?'collection':group);
}
async function crop(file,path,mode) {
  if(!file)return;
  await cropImage(file,mode,modal,key=>{
    if(mode==='extra'){
      const [,i,,j]=path.split('.');
      const old=state.catalog.looks[i].extra[j];
      state.catalog.looks[i].extra[j]={src:key,alt:old?.alt||''};
    } else {
      const {object,prop}=fieldRef(path);
      object[prop]=key;
      if (mode==='review'){
        object.confirmed=false;object.visible=false;
        delete object.width;delete object.height;
        loadImage(src(key)).then(image=>{
          if(object.image===key){object.width=image.naturalWidth;object.height=image.naturalHeight;}
        }).catch(()=>{});
      }
    }
    changed();redraw();
    toast('Image prepared. Save your draft or preview to publish.');
  });
}
picker.onchange=()=> {
  const file=picker.files[0];picker.value='';
  if(file && fileTarget)run(()=>crop(file,...fileTarget));
};
let dragging;
document.addEventListener('dragstart',ev=>{
  const item=ev.target.closest('[data-drag]');
  if(!item)return;
  dragging=Number(item.dataset.drag);
  ev.dataTransfer.setData('text/plain',String(dragging));ev.dataTransfer.effectAllowed='move';
});
document.addEventListener('dragover',ev=>{
  if(ev.target.closest('[data-drop],[data-drag]'))ev.preventDefault();
});
document.addEventListener('dragend',()=>dragging=undefined);
document.addEventListener('drop',ev=>{
  const box=ev.target.closest('[data-drop]'),piece=ev.target.closest('[data-drag]');
  if(ev.dataTransfer.files.length || box || piece) ev.preventDefault();
  if(box&&ev.dataTransfer.files[0]) run(()=>crop(ev.dataTransfer.files[0],box.dataset.drop,box.dataset.mode));
  else if(piece && dragging!==undefined) run(()=>move('looks',dragging,Number(piece.dataset.drag)));
  dragging=undefined;
});

async function prepareCards() {
  const safe=normalize(state.catalog,{allowMissingCards:true});
  for (const [i,l] of safe.looks.entries()) {
    if(l.status==='hidden')continue;
    const key=cardKey(l,safe.site.instagram);
    if(signatures.get(l.card)===key)continue;
    working('Creating the '+l.name+' card…');
    l.card=await generateCard(l,safe.site.instagram);
    state.catalog.looks[i].card=l.card;
    signatures.set(l.card,key);
    changed();
  }
}
async function save(show=true) {
  const catalog=normalize(state.catalog,{draft:true});
  const files=media(catalog).filter(path=>pending.has(path));
  for (const [i,path] of files.entries()) {
    working('Saving image '+(i+1)+' of '+files.length+'…');
    const result=await api('upload',pending.get(path));
    if(result.path!==path) throw new Error('Image verification failed. Try uploading again.');
    pending.delete(path);
  }
  working('Saving your private draft…');
  const result=await api('save',{catalog,ref:state.ref,revision:state.revision});
  state.revision=result.revision;state.at=result.at;
  state.needsSave=false;
  dirty=false;sync();notice('');
  if(show)toast('Draft saved. The public site is unchanged.');
}
function conflict() {
  modal.className='decision';
  modal.innerHTML=modalHead('Check the latest version')+`<p>The live site has changed since this draft was started. Load the current site to start fresh, or keep your draft and review it against the latest published version.</p><p>You can restore older publications from Publish history.</p><div class="modal-actions">${btn('use-live','Load live version',null,'ghost')}${btn('keep-draft','Keep my draft',null,'primary')}</div>`;
  modal.showModal();
}
async function preview(testShop=false) {
  const live=state.current;
  if(state.ref!==live.ref){conflict();return;}
  working('Preparing your preview…');
  await prepareCards();
  const catalog=publicCatalog(normalize(state.catalog));
  // Simulate opening the shop only on this isolated copy, never in the draft.
  if(testShop) {
    if(!catalog.looks.some(orderable))throw new Error('Mark at least one size Available on a visible dress to test Instagram. You don’t need to publish.');
    catalog.site.ordersOpen=true;
  }
  const messages=catalog.reviews.filter(r=>r.kind!=='photo').length;
  const photos=catalog.reviews.length-messages;
  const text=catalog.looks.length+(catalog.looks.length===1?' dress · ':' dresses · ')+messages+(messages===1?' review':' reviews')+
    (photos?' · '+photos+(photos===1?' photo':' photos'):'');
  modal.className='preview-dialog';
  modal.innerHTML=`<div class="preview-bar">${tool('close','Back to editing','back')}
    <div class="preview-heading"><h2 id="modalTitle">${testShop?'Shop test':'Preview'}</h2><small></small></div>
    ${testShop?'':`<button class="btn compact preview-switch" type="button"></button>`}
    <div class="devices"><button class="tool" title="Full width" aria-label="Desktop preview" aria-pressed="true" data-act="desktop">${icon('desktop')}</button>
    <button class="tool" title="Phone width" aria-label="Mobile preview" aria-pressed="false" data-act="phone">${icon('phone')}</button></div>
    ${testShop?'':btn('publish',isPreview()?'Publish locally':'Publish','upload','primary',state.canPublish?'':'disabled')}</div>
    <div class="preview-body"><iframe title="Lookbook preview" allow="clipboard-write 'self'" referrerpolicy="no-referrer"></iframe></div>`;
  const frame=$('iframe',modal),toggle=$('.preview-switch',modal);
  function show(shop,id='') {
    let html=shop?renderShop(catalog,{preview:true,initial:id,test:testShop}):renderSite(catalog);
    frame.title=shop?'Shop preview':'Lookbook preview';
    if(toggle){
      toggle.textContent=shop?'Lookbook':'Shop';
      toggle.onclick=()=>show(!shop);
    }
    $('.preview-heading small',modal).textContent=shop?(testShop?'Draft sizes · Opens Instagram':catalog.site.ordersOpen?'Shop · Orders open':'Shop · Orders paused'):text;
    html=html.replace('<head>','<head><base href="'+new URL('../',location.href).href+'">');
    for(const path of media(catalog)) if(src(path).startsWith('blob:')) html=html.replaceAll(path,src(path));
    frame.onload=()=>{
      const doc=frame.contentDocument;
      if(!doc)return;
      if(id&&!shop)doc.getElementById(id)?.scrollIntoView({block:'start'});
      doc.addEventListener('click',ev=>{
        const a=ev.target.closest('a');
        if(!a||ev.defaultPrevented)return;
        const href=a.getAttribute('href')||'';
        if(href.startsWith('#')){
          ev.preventDefault();doc.getElementById(a.hash.slice(1))?.scrollIntoView({block:'start'});
        }else if(href.startsWith(shopOrigin+'/') || (shop&&href.startsWith(lookbook))){
          ev.preventDefault();show(!shop,a.hash.slice(1));
        }
      });
      doc.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!doc.querySelector('dialog[open]')) modal.close();});
    };
    frame.srcdoc=html;
  }
  show(testShop||place==='inventory');
  modal.showModal();
}
async function checkLive(catalog,checkShop) {
  const key=deliveryCheck=Symbol();
  const expected=shopStock(catalog);
  let siteReady=false,stockReady=isPreview()||!checkShop;
  const ref=state.current.ref;
  for(let i=0;i<25 && state && key===deliveryCheck;i++) {
    await new Promise(resolve=>setTimeout(resolve,isPreview()?500:6500));
    if(!state || key!==deliveryCheck)return;
    try {
      if(!siteReady){
        const res=await fetch('../catalog.json?published='+ref,{cache:'no-store'});
        siteReady=res.ok && JSON.stringify(await res.json())===JSON.stringify(catalog);
      }
      if(!stockReady){
        const stock=await fetch(shopOrigin+'/stock.json?published='+ref,{cache:'no-store',credentials:'omit'});
        stockReady=stock.ok && JSON.stringify(await stock.json())===JSON.stringify(expected);
      }
      if(siteReady && stockReady && key===deliveryCheck) {
        notice(isPreview()?'Your local preview has been updated.':checkShop?'The lookbook and shop stock are live.':'Your published catalog is live on vannriti.app.');
        return;
      }
    } catch { /* Keep showing the commit status during the deployment. */ }
  }
  if(state && key===deliveryCheck && !isPreview())notice('GitHub saved this update. Check '+(siteReady?'the shop stock':'the live site')+' before publishing again.',true);
}
async function publish() {
  const wasOpen=state.current.catalog.site.ordersOpen,opening=state.catalog.site.ordersOpen;
  const shop=opening&&!wasOpen?' This opens Instagram orders on shop.vannriti.app for the selected sizes.':
    wasOpen&&!opening?' This pauses Instagram orders.':opening?' This updates the shop and its available sizes.':'';
  if(!confirm(isPreview()?'Publish to the isolated local preview only?':'Publish this version on vannriti.app?'+shop+' Visible photos and review screenshots will be saved in the public GitHub repository and its history.')) return;
  modal.close();
  if(dirty||state.needsSave||!state.revision)await save(false);
  working('Publishing your collection…');
  let result;
  try { result=await api('publish',{revision:state.revision}); }
  catch(error) {
    if(error.status===409)state.current=(await api('open')).current;
    throw error;
  }
  state.current={ref:result.ref,catalog:result.catalog};
  state.ref=result.ref;
  if(result.saved){state.revision=result.saved.revision;state.at=result.saved.at;}
  dirty=false;
  await route('overview');
  notice(result.unchanged?'Your public lookbook is already up to date.':isPreview()?'Publishing locally…':
    'Saved to GitHub · '+result.ref.slice(0,7)+'. Publishing the lookbook and shop…');
  if(!result.unchanged)checkLive(result.catalog,wasOpen||opening);
}
async function restore(i) {
  if(!confirm('Load this version into your editor? Unsaved changes will be replaced. Publishing is a separate step.'))return;
  working('Restoring a private copy…');
  const version=await api('restore',{ref:history[i].ref});
  const merged=withPrivateItems(version.catalog,state.catalog);
  if(!merged)throw new Error('This version and your hidden items exceed the catalog limits. Your draft has not changed.');
  prepareDraft(merged,state.current.ref,state.revision,state.at);
  await loadPrivateImages();
  changed();await route('overview');notice('An older collection is open as a draft. Preview before publishing.');
}
async function handle(action,target) {
  const [key,a,b,c]=action.split(':');
  switch(key){
    case 'local':if(isPreview())await open();break;
    case 'google':working('Opening Google…');await googleLogin();break;
    case 'login':login('login');break;
    case 'signout':
      if((dirty||pricing?.dirty)&&!confirm('Sign out without saving your changes?'))return;
      dirty=false;pricing=null;clearImages();await signOut();break;
    case 'page':await route(a);break;
    case 'menu':toggleMenu(!$('.sidebar.open'));break;
    case 'edit':case 'review':await route(key,Number(a));break;
    case 'new':await addLook();break;
    case 'new-review':await addReview();break;
    case 'new-photo':await addReview('photo');break;
    case 'move-note':{
      const list=state.catalog.reviews,from=Number(a);
      const group=list.map((item,i)=>item.kind===list[from].kind?i:-1).filter(i=>i>=0);
      const to=group[group.indexOf(from)+Number(b)];
      if(to!==undefined) {
        [list[from],list[to]]=[list[to],list[from]];
        changed();await redraw();
      }
      break;
    }
    case 'stock':toggleStock(Number(a),Number(b),target);break;
    case 'dress-prices':{
      await route('prices');
      const field=$('[data-price-row="'+a+'"] input');
      field?.scrollIntoView({block:'center',behavior:'instant'});
      field?.focus({preventScroll:true});
      break;
    }
    case 'fill-prices':pricing.fill(target);pricing.update($('#workspace'));sync();break;
    case 'save-prices':await savePriceList();break;
    case 'add-size':
      if(state.catalog.sizes.length>=20) throw new Error('You can add up to 20 sizes.');
      state.catalog.sizes.push(['','','','']);changed();await redraw();$('tbody tr:last-child input').focus();break;
    case 'feature':await move('looks',Number(a),0);toast('Homepage feature updated in your draft.');break;
    case 'move':await move(a,Number(b),Number(b)+Number(c));break;
    case 'remove':await remove(a,Number(b));break;
    case 'file':fileTarget=[a,b];picker.click();break;
    case 'crop':{
      const {object,prop}=fieldRef(a);
      const blob=await (await fetch(src(object[prop]))).blob();
      await crop(blob,a,b);break;
    }
    case 'remove-photo':{
      const [,i,,j]=a.split('.');state.catalog.looks[i].extra.splice(Number(j),1);changed();await redraw();break;
    }
    case 'close':modal.close();break;
    case 'save':await save();break;
    case 'preview':await preview();break;
    case 'test-shop':await preview(true);break;
    case 'publish':await publish();break;
    case 'phone':case 'desktop':
      $('.preview-body').classList.toggle('phone',key==='phone');
      for(const el of $('.devices').children)el.setAttribute('aria-pressed',String(el===target));
      break;
    case 'restore':await restore(Number(a));break;
    case 'use-live':case 'keep-draft':
      if(key==='use-live') {
        if(!confirm('Replace this draft with the latest public version? Your hidden items are kept unless they are already in that version.'))return;
        const merged=withPrivateItems(state.current.catalog,state.catalog);
        if(!merged)throw new Error('This version and your hidden items exceed the catalog limits. Your draft has not changed.');
        prepareDraft(merged,state.current.ref,state.revision,state.at);
        await loadPrivateImages();
      }
      if(key==='keep-draft'&&!confirm('Publishing this draft will replace newer changes by other editors. Keep this version for review?'))return;
      state.ref=state.current.ref;modal.close();notice('');changed();await route('overview');break;
    case 'access':{
      const user=team[Number(a)];
      if(!confirm((user.enabled?'Revoke access for ':'Restore access for ')+user.email+'?'))return;
      working('Updating team access…');await api('access',{email:user.email,enabled:!user.enabled});await route('access');break;
    }
    case 'remove-editor':{
      const user=team[Number(a)];
      if(state.account.role!=='owner'||user?.role!=='editor'||user.enabled)return;
      if(!confirm('Remove '+user.email+' from Team access? They will stay blocked. You can add their email again later. This keeps their sign-in record and private draft.'))return;
      working('Removing the revoked editor…');
      await api('remove-editor',{email:user.email});
      await route('access');toast('Editor removed from Team access.');break;
    }
  }
}
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-act]');
  if(!target || target.disabled)return;
  event.preventDefault();
  run(()=>handle(target.dataset.act,target));
});
document.addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.target,data=new FormData(form);
  run(async()=>{
    if(form.id==='signIn'){
      email=data.get('email').trim().toLowerCase();
      working('Requesting your sign-in link…');
      await requestEmail(email);login('sent');
    } else if(form.id==='verifyCode'){
      working('Checking your sign-in code…');await verifyCode(email,data.get('token'));await open();
    } else if(form.id==='invite'){
      const next=data.get('editor').trim().toLowerCase();
      if(!confirm('Give '+next+' permission to edit and publish Vannriti?'))return;
      working('Updating team access…');await api('access',{email:next,enabled:true});await route('access');toast('Editor access granted.');
    }
  });
});
modal.addEventListener('close',()=>{if(!modal.open) modal.replaceChildren();});
document.addEventListener('keydown',ev=>{
  if(ev.key==='Escape'&&$('.sidebar.open'))toggleMenu(false);
  if((ev.ctrlKey||ev.metaKey)&&ev.key==='s'&&state&&!modal.open){
    ev.preventDefault();
    if(pricing)run(savePriceList);
    else if(dirty)run(()=>save());
  }
});
window.addEventListener('beforeunload',event=>{if(dirty||pricing?.dirty){event.preventDefault();event.returnValue='';}});
run(async()=>{
  if(window.self!==window.top) throw new Error('Open Vannriti Studio directly in your browser.');
  const status=await setup(()=>{clearImages();state=null;dirty=false;modal.close();login('login');});
  if(status==='signed-in')await open();
  else login(status);
});
