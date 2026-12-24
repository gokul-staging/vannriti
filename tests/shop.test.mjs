import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {normalize,publicCatalog,orderable} from '../supabase/functions/studio/catalog.mjs';
import {prepare} from '../supabase/functions/studio/publisher.mjs';
import {reconcile} from '../supabase/functions/studio/reconcile.mjs';
import {createAPI} from '../supabase/functions/studio/api.mjs';
import {renderShop,shopStock} from '../shop/view.mjs';

const original=JSON.parse(await readFile(new URL('../docs/catalog.json',import.meta.url)));
function stock(){
  const data=structuredClone(original);
  data.site.ordersOpen=true;
  data.looks=data.looks.slice(0,4);
  data.looks.forEach((look,i)=>{
    look.status=['live','live','sold','soon'][i];
    look.availableSizes=[['M','XS'],[],['S'],['L']][i];
  });
  return data;
}

test('existing catalogs and old drafts default to paused with no purchasable sizes',async()=>{
  const before=stock();
  delete before.site.ordersOpen;
  before.looks.forEach(l=>delete l.availableSizes);
  const current=normalize(before);
  assert.equal(current.site.ordersOpen,false);
  assert.ok(current.looks.every(l=>!orderable(l)));
  const rebased=await reconcile({ref:'old',catalog:before},{ref:'current',catalog:current},()=>assert.fail('same public data'));
  assert.equal(rebased.ref,'current');
  assert.equal(rebased.rebased,true);
  current.looks[0].availableSizes=['S'];
  assert.ok(!shopStock(current).open);
  assert.deepEqual(shopStock(current).items,[]);
  assert.doesNotMatch(renderShop(current),/ig\.me|class="cta order"|<script |data-size=/);
  assert.doesNotMatch(prepare(current).files['docs/index.html'],/shop\.vannriti\.app/);
});
test('stock follows labels, never positions, and removed or unrecognized sizes cannot be ordered',()=>{
  const data=stock();
  assert.deepEqual(normalize(data).looks[0].availableSizes,['XS','M']);
  data.sizes.reverse();
  data.sizes.find(row=>row[0]==='XS')[0]='XXS';
  assert.deepEqual(normalize(data).looks[0].availableSizes,['M']);
  data.looks[0].availableSizes=['XS','<img>'];
  assert.deepEqual(normalize(data).looks[0].availableSizes,[]);
  for (const invalid of [true,'XL',null,['XL','XL'],[null],[2],{},[''],['  ']]) {
    data.looks[0].availableSizes=invalid;
    assert.throws(()=>normalize(data));
  }
  for (const invalid of ['on','true',1,{},null]) {
    data.looks[0].availableSizes=[];
    data.site.ordersOpen=invalid;
    assert.throws(()=>normalize(data));
  }
});
test('the shop, availability file and lookbook agree on the only orderable dress',()=>{
  const data=stock();
  data.looks.push({...data.looks[0],id:'look-hidden',status:'hidden',name:'Private sample'});
  const ready=prepare(data);
  const open=renderShop(data);
  assert.doesNotMatch(open,/Private sample|look-hidden|supabase|studio\.js|customer-note|admin\//);
  assert.equal(open.match(/class="cta review-order"/g).length,1);
  assert.equal(open.match(/<dialog class="order-preview"/g).length,1);
  assert.equal(open.match(/class="cta order"/g).length,1);
  assert.equal(open.match(/Order in Instagram<\/button>/g).length,1);
  assert.match(open,/<strong>Paste<\/strong> the message in chat and tap <strong>Send<\/strong>/);
  assert.match(open,/<dialog class="order-preview"[^>]*>[\s\S]*?<textarea class="message"[^>]*readonly[\s\S]*?Order in Instagram<\/button>[\s\S]*?id="order-help"[\s\S]*?<\/dialog>/);
  assert.doesNotMatch(open,/Crossed-out sizes|Copy &amp; open Instagram|Open Instagram chat/i);
  assert.match(open,/aria-label="S, sold out" disabled/);
  assert.equal(open.match(/class="badge">Sold out/g).length,2);
  assert.equal(open.match(/class="badge">Coming soon/g).length,1);
  assert.equal(ready.files['docs/index.html'].match(/class="button shop-dress"/g).length,1);
  assert.equal(ready.files['docs/index.html'].match(/class="[^"]*open-look"/g).length,4);
  const [first]=ready.catalog.looks;
  assert.deepEqual(shopStock(publicCatalog(normalize(data))).items,[{id:first.id,name:first.name,colour:first.colour,sizes:['XS','M']}]);
  assert.match(open,/data-chat="https:\/\/ig\.me\/m\/vannriti"/);
  assert.doesNotMatch(open,/ig\.me\/[^"]*\?/);
});
test('shop data and preview URLs are escaped and the Instagram address is validated',()=>{
  const data=stock();
  const attack='"><script>alert(1)</script>';
  data.looks[0].name=attack;
  data.looks[0].colour=attack;
  data.looks[0].photoAlt=attack;
  data.sizes[0][0]='"><a>';
  const html=renderShop(data,{preview:true,initial:attack});
  assert.doesNotMatch(html,/<script>alert|"><a>/);
  assert.match(html,/&lt;script&gt;/);
  data.site.instagram='../not-a-handle';
  assert.throws(()=>renderShop(data));
});
test('an old Studio tab cannot save a draft that would reset inventory',async()=>{
  const api=createAPI({backend:{authorize:async()=>({role:'editor'}),save:async()=>assert.fail('unexpected save')}});
  const catalog=stock();
  delete catalog.looks[1].availableSizes;
  const result=await api(new Request('https://local.example/studio/save',{method:'POST',body:JSON.stringify({catalog})}));
  assert.equal(result.status,409);
  assert.match((await result.json()).error,/Refresh Studio/);
});
