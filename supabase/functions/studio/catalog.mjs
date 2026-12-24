// This is a data contract, never a way to post HTML or repository paths.
export const tones = Object.freeze({
  teal: ['#12676b', '#e9f1e9'], red: ['#90301e', '#f9e8dd'], ocean: ['#1e5966', '#e1eeee'],
  gold: ['#90551b', '#fbedd0'], rose: ['#8e3a52', '#fae9ee'], leaf: ['#446139', '#edf0da'],
  plum: ['#714366', '#f2e8f0'], clay: ['#974225', '#faebdb']
});
export const originals = {
  panithuli: ['panithuli', 'panithuli-print', 1440, 1920],
  kumkum: ['kumkum', 'kumkum-print', 1086, 1364],
  aazhi: ['aazhi', 'aazhi-collar', 1120, 1991],
  manjal: ['manjal', 'manjal-detail', 540, 960]
};
const defaultAssets = new Set(Object.entries(originals).flatMap(([id, paths]) =>
  ['assets/looks/' + paths[0] + '.webp', 'assets/looks/' + paths[1] + '.webp', 'assets/cards/' + id + '.jpg']));
export const uploadPath = /^assets\/uploads\/[0-9a-f]{64}\.(webp|jpg)$/;
export const siteFields = {
  announcement: 48, origin: 32, headline: 32, headlineEm: 32, intro: 180,
  collectionTitle: 50, collectionEm: 50, story: 720, storyEnd: 720, online: 45, onlineEm: 45,
  onlineNote: 200, instagram: 30, shipping: 800, measurements: 350, fullLabel: 22,
  fullDetail: 35, sleevelessLabel: 22, sleevelessDetail: 35
};
export const defaultSizes = [['XS','32–34','30–32','34–36'],['S','34–36','32–34','36–38'],
  ['M','36–38','34–36','38–40'],['L','38–40','36–38','40–42'],['XL','40–42','38–40','42–44']];
export const shopOrigin = 'https://shop.vannriti.app';
// A missing list (including a pre-shop version) never enables a size. Match the
// chart by label, not row number, so editing the chart cannot shift stock.
export function stockFor(look,sizes) {
  const selected = new Set(look.availableSizes ?? []);
  return sizes.map(([size])=>size.trim()).filter(size=>size && selected.has(size));
}
export function orderable(look) {
  return look.status==='live' && look.availableSizes.length>0;
}
export function check(ok, message) {
  if (!ok) throw new Error(message);
}
export function escape(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
}
function plain(value, max, label, required = true) {
  check(typeof value === 'string' && !/[\0-\x09\x0b-\x1f\x7f]/.test(value), 'Check ' + label + '.');
  const text = value.trim();
  check(!required || text.length, 'Please complete ' + label + '.');
  check(text.length <= max, label + ' must be ' + max + ' characters or fewer.');
  return text;
}
function list(items,max,field) {
  check(Array.isArray(items) && items.length <= max, 'Check ' + field + ' (up to ' + max + ').');
  return items;
}
function image(value, required = true) {
  if (!value && !required) return '';
  check(typeof value === 'string' && (uploadPath.test(value) || defaultAssets.has(value)), 'Choose an image from the studio.');
  return value;
}
export function photoSet(look) { return [look.photo, look.detail, ...look.extra.map(x=>x.src), look.card].filter(Boolean); }
export function media(catalog) {
  return [...new Set([...catalog.looks.flatMap(photoSet), ...catalog.reviews.map(r=>r.image)].filter(Boolean))];
}
export function cardFields(look) {
  return JSON.stringify([look.id,look.name,look.photo,look.detail,look.tone,look.features]);
}
export function publicCatalog(catalog) {
  const looks = catalog.looks.filter(look => look.status !== 'hidden');
  const ids = new Set(looks.map(look => look.id));
  const reviews = catalog.reviews.filter(r => r.visible && (!r.look || ids.has(r.look)));
  return {...catalog, looks, reviews};
}

// Keep the original count-based headline current. Bespoke copy belongs to the editor.
const countWords=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve',
  'thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
function standardHeading(n) {
  const count=countWords[n] || String(n);
  return [count[0].toUpperCase()+count.slice(1)+(n===1?' colour,':' colours,'),count+(n===1?' story.':' stories.')];
}
export function collectionHeading(site,looks) {
  const custom=[site.collectionTitle,site.collectionEm];
  const n=looks.filter(l=>l.status!=='hidden').length;
  if(!n) return custom;
  for(let i=1;i<=40;i++) {
    const previous=standardHeading(i);
    if(previous[0]===custom[0] && previous[1]===custom[1]) return standardHeading(n);
  }
  return custom;
}
export function postLink(input) {
  const value=input.trim();
  const match=value.match(/^https:\/\/(?:www\.)?instagram\.com\/(?:[a-z0-9_.]{1,30}\/)?(p|reel)\/([a-z0-9_-]+)\/?(?:[?#].*)?$/i);
  return match?'https://www.instagram.com/'+match[1].toLowerCase()+'/'+match[2]+'/':value;
}
export function normalize(input, {draft = false, allowMissingCards = false} = {}) {
  check(input?.version === 1 && input?.site, 'Incompatible catalog. Refresh the page.');
  const s = input.site;
  check(s.ordersOpen===undefined || typeof s.ordersOpen==='boolean','Check the order setting.');
  const site = {finder: s.finder === true, ordersOpen: s.ordersOpen === true};
  for (const [key, max] of Object.entries(siteFields)) {
    site[key] = plain(s[key], max, key, !draft && !['storyEnd', 'fullDetail', 'sleevelessDetail'].includes(key));
  }
  if (!draft) check(/^[a-z0-9_.]{1,30}$/i.test(site.instagram), 'Enter the Instagram username without @.');
  const sizes = list(input.sizes, 20, 'sizes').map((row,i) => {
    check(Array.isArray(row) && row.length === 4, 'Check size row ' + (i+1) + '.');
    const label = plain(row[0], 10, 'size label', !draft);
    check(!label.includes('\n'),'Use a single line for size labels.');
    const ranges = row.slice(1).map(v=>{
      const range=plain(v, 14, 'measurements for ' + label,!draft).replace(/\s*[-–]\s*/g,'–');
      const [lo,hi] = range.split('–').map(Number);
      if (!draft) check(/^\d{1,3}(\.\d)?–\d{1,3}(\.\d)?$/.test(range) && lo>0 && hi>=lo && hi<=180,
        'Use an inch range such as 32–34 for ' + label + '.');
      return range;
    });
    return [label, ...ranges];
  });
  check(sizes.length && (draft || new Set(sizes.map(r=>r[0].toLowerCase())).size === sizes.length), 'Each size needs a unique label.');
  const ids = new Set();
  const looks = list(input.looks, 40, 'dresses').map((l,i) => {
    const id=plain(l.id, 48, 'dress identifier');
    check((Object.hasOwn(originals,id) || /^look-[a-z0-9][a-z0-9-]{0,41}$/.test(id)) && !ids.has(id),'Dress links must be unique.');
    ids.add(id);
    check(['live','soon','sold','hidden'].includes(l.status) && Object.hasOwn(tones,l.tone) &&
      ['full','sleeveless'].includes(l.cut), 'Choose a status, palette and silhouette for each dress.');
    const required = !draft && l.status !== 'hidden';
    const name=plain(l.name,32,'dress name ' + (i+1), required);
    if(l.availableSizes!==undefined) {
      const stock=list(l.availableSizes,20,'available sizes');
      check(stock.every(v=>typeof v==='string' && v.length<=10 && v.trim()) &&
        new Set(stock).size===stock.length,'Check sizes for '+name+'.');
    }
    const instagram=postLink(plain(l.instagram,1024,'Instagram link',false));
    if (required && instagram) check(/^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel)\/[a-zA-Z0-9_-]+\/?$/.test(instagram),
      'Enter an Instagram post or Reel link for ' + name + '.');
    const features = list(l.features, 6, 'features').map(f=>plain(f,75,'feature',false)).filter(Boolean);
    if (required) {
      check(l.photo && l.detail, 'Choose a model and a fabric photo for ' + name + '.');
      check(features.length, 'Add at least one feature to ' + name + '.');
    }
    return {id, name, status:l.status, availableSizes:[...new Set(stockFor(l,sizes))],
      type:plain(l.type,32,'garment type for '+name,required),
      cut:l.cut, colour:plain(l.colour,28,'colour for '+name,required), tone:l.tone,
      description:plain(l.description,450,'description for '+name,required),features, instagram,
      photo:image(l.photo,required),photoAlt:plain(l.photoAlt,220,'model photo description',false),
      detail:image(l.detail,required),detailAlt:plain(l.detailAlt,220,'fabric photo description',false),
      extra:list(l.extra,8,'gallery photos').map(p=>({src:image(p.src),alt:plain(p.alt,220,'gallery description',false)})),
      card:image(l.card,required && !allowMissingCards)};
  });
  check(draft || looks.some(l=>l.status !== 'hidden'), 'Keep at least one dress visible.');
  [site.collectionTitle,site.collectionEm]=collectionHeading(site,looks);
  const reviewIds = new Set();
  const reviews=list(input.reviews,60,'reviews').map((r,i)=>{
    const id=plain(r.id,50,'review ID');
    check(/^review-[a-z0-9-]+$/.test(id) && !reviewIds.has(id), 'Review links must be unique.');
    reviewIds.add(id);
    const visible = r.visible === true;
    const kind = r.kind==='photo'?'photo':'message';
    const text = plain(r.text,1000,kind==='photo'?'photo description':'review text',false);
    const excerpt = kind==='photo'?'':plain(r.excerpt??'',180,'featured quote',false);
    if (!draft && visible && excerpt) check(text.includes(excerpt),'Copy the featured quote exactly from review '+(i+1)+'.');
    const dimensions=[r.width,r.height].every(n=>Number.isInteger(n)&&n>0&&n<=16000)?{width:r.width,height:r.height}:{};
    if (!draft && visible) check(r.confirmed === true, 'Confirm permission and privacy for review ' + (i+1) + '.');
    const src=image(r.image, !draft && visible);
    check(!src || uploadPath.test(src), 'Upload a review screenshot.');
    check(!visible || !r.look || ids.has(r.look), 'Choose a dress or clear the dress tag on review ' + (i+1) + '.');
    return {id,kind,image:src,...dimensions,text,excerpt,label:plain(r.label,48,'review credit',false),
      look:ids.has(r.look) ? r.look : '', visible, confirmed:r.confirmed===true};
  });
  return {version:1,site,sizes,looks,reviews};
}
