import {normalize,publicCatalog} from './catalog.mjs';

// JSONB can reorder keys. Normalizing both sides keeps comparisons about content.
const publishedKey = catalog => JSON.stringify(publicCatalog(normalize(catalog,{draft:true})));

// Preserve private work when opening the latest public version. Never make a
// hidden screenshot visible just because its dress has reappeared on the site.
export function withPrivateItems(live,draft,{strict=false}={}) {
  const hidden=draft.looks.filter(l=>l.status==='hidden');
  const hiddenIds=new Set(hidden.map(l=>l.id));
  const privateReviews=draft.reviews.filter(r=>!r.visible||hiddenIds.has(r.look));
  const privateLooks=hidden.filter(l=>!live.looks.some(x=>x.id===l.id));
  const reviews=privateReviews.filter(r=>!live.reviews.some(x=>x.id===r.id));
  if(strict && (privateLooks.length!==hidden.length || reviews.length!==privateReviews.length)) return null;
  const looks=[...live.looks,...privateLooks];
  if(looks.length>40 || live.reviews.length+reviews.length>60)return null;
  const kept=reviews.map(r=>{
    if(hiddenIds.has(r.look) && live.looks.some(l=>l.id===r.look))return {...r,visible:false};
    if(!r.look||looks.some(l=>l.id===r.look))return r;
    return {...r,visible:false,look:''};
  });
  return {...live,looks,reviews:[...live.reviews,...kept]};
}

export async function reconcile(draft,current,readVersion) {
  if(!draft || draft.ref===current.ref)return draft;
  const live=publishedKey(current.catalog);
  const pending=publishedKey(draft.catalog);
  const rebase={...draft,ref:current.ref,rebased:true};
  // A publication may have succeeded even though the final draft write failed.
  if(pending===live)return rebase;
  let base;
  try { base=publishedKey((await readVersion(draft.ref)).catalog); }
  catch { return draft; } // Missing history always requires an explicit choice.
  if(live===base)return rebase; // e.g. document or style updates only
  if(pending!==base)return draft; // both editors changed public data
  const merged=withPrivateItems(current.catalog,draft.catalog,{strict:true});
  return merged?{...rebase,catalog:merged,updated:true}:draft;
}
