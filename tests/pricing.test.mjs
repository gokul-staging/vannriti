import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createAPI} from '../supabase/functions/studio/api.mjs';
import {priceEntries,priceKey,parseRupees,rupees} from '../supabase/functions/studio/prices.mjs';
import {Backend} from '../supabase/functions/studio/backend.mjs';
import {prepare} from '../supabase/functions/studio/publisher.mjs';
import {shopStock, renderShop} from '../shop/view.mjs';

const original=JSON.parse(await readFile(new URL('../docs/catalog.json',import.meta.url)));
const row={look:'kumkum',size:'M',paise:876543};
const request=(action,payload={},bearer='')=>new Request('https://studio.test/'+action,{
  method:'POST',body:JSON.stringify(payload),headers:{authorization:bearer}
});

test('private prices use precise paise and leave unset sizes blank',()=>{
  assert.equal(parseRupees('  '),null);
  assert.equal(rupees(null),'');
  for(const [input,value] of [['499',49900],['₹ 1,299.5',129950],['0.29',29],['1,25,000.01',12500001],
    ['999,999.99',99999999],['0.01',1],['₹599.00',59900]]){
    assert.equal(parseRupees(input),value);
    assert.equal(parseRupees(rupees(value)),value);
  }
  for(const invalid of ['-50','1e2','0','0.00','-','1.999','1,99','1,2,3','1 2','₹','Infinity','90071992547409920'])
    assert.ok(Number.isNaN(parseRupees(invalid)),invalid);
});

test('prices are unique per dress and size with exact labels, including custom styles',()=>{
  const next={...row,look:'look-test',size:'XXL'};
  assert.deepEqual(priceEntries([row,{...next,ignored:'private'}]),[row,next]);
  assert.notEqual(priceKey('kumkum','M'),priceKey('aazhi','M'));
  assert.notEqual(priceKey('kumkum','S'),priceKey('kumkum','M'));
  for(const invalid of [null,{},[row,row],[null],[{...row,look:'../a'}],[{...row,size:' M '}],
    [{...row,size:''}],[{...row,size:[] }],[{...row,paise:'500'}],[{...row,paise:20.1}],
    [{...row,paise:-1}],[{...row,paise:0}],[{...row,paise:Infinity}]])
    assert.throws(()=>priceEntries(invalid));
});

test('the public publisher and shop discard any private pricing fields',()=>{
  const input=structuredClone(original);
  input.site.ordersOpen=true;
  input.prices=[row];
  input.looks[1].paise=row.paise;
  input.looks[1].prices={M:row.paise};
  input.looks[1].availableSizes=['M'];
  const output=prepare(input);
  for(const content of [...Object.values(output.files),renderShop(input),JSON.stringify(shopStock(input))])
    assert.doesNotMatch(content,/876543|"prices"|"paise"/);
});

test('private price endpoints require approved access, validate and reject stale writes without publishing',async()=>{
  let saved={entries:[],revision:crypto.randomUUID(),saved_at:null},writes=0;
  const backend=new Backend({origin:'https://studio.test',secret:'test',request:async (target,options)=>{
    assert.equal(options.headers.apikey,'test');
    const url=new URL(target);
    assert.equal(url.pathname,'/rest/v1/studio_prices');
    assert.equal(url.searchParams.get('id'),'eq.1');
    if(options.method==='PATCH'){
      if(url.searchParams.get('revision')!=='eq.'+saved.revision)return Response.json([]);
      writes++;
      saved=JSON.parse(options.body);
    }
    return Response.json([saved]);
  }});
  const api=createAPI({backend});
  for(const action of ['prices','save-prices'])assert.equal((await api(request(action))).status,401);
  backend.authorize=async bearer=>{
    if(!['owner','editor'].includes(bearer))throw Object.assign(new Error('No studio access'),{status:403});
    return {role:bearer};
  };
  assert.equal((await api(request('prices',{},'revoked'))).status,403);
  const get=async role=>api(request('prices',{},role));
  const opened=await get('owner');
  assert.equal(opened.headers.get('cache-control'),'private, no-store');
  const {revision}=await opened.json();
  const save=(entries,version=revision,role='owner')=>api(request('save-prices',{entries,revision:version},role));
  assert.equal((await save([row],revision,'revoked')).status,403);
  assert.equal((await save([row],'bogus')).status,400);
  assert.equal((await save([{...row,paise:false}])).status,400);
  assert.equal((await save([row,row])).status,400);
  assert.equal(writes,0);
  const result=await (await save([row])).json();
  assert.notEqual(revision,result.revision);
  assert.deepEqual((await (await get('editor')).json()).entries,[row]);
  assert.equal((await save([],revision,'editor')).status,409);
  assert.equal(writes,1);
  assert.equal((await save([],result.revision,'editor')).status,200);
  assert.deepEqual(saved.entries,[]);
});
