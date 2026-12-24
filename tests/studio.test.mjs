import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createAPI} from '../supabase/functions/studio/api.mjs';
import {Backend} from '../supabase/functions/studio/backend.mjs';
import {reconcile,withPrivateItems} from '../supabase/functions/studio/reconcile.mjs';
import {normalize,media,publicCatalog} from '../supabase/functions/studio/catalog.mjs';
import {base,Publisher,prepare,encode,decode,imagePath,maxFile} from '../supabase/functions/studio/publisher.mjs';

const file = path => readFile(new URL('../docs/'+path,import.meta.url));
const published = JSON.parse(await file('catalog.json'));
const catalog = {...published,reviews:[]};
const copy = ()=>structuredClone(catalog);
const photo = new Uint8Array(await file('assets/looks/kumkum.webp'));
const upload = await imagePath(photo);
const ref = 'a'.repeat(40), revision=crypto.randomUUID();
const owner = {id:crypto.randomUUID(),email:'approved@example.test',role:'owner'};
const origin='https://vannriti.app';
const send = (handler,action,payload={},headers={})=>handler(new Request(
  'https://local.invalid/functions/v1/studio/'+action,
  {method:'POST',body:payload instanceof Uint8Array?payload:JSON.stringify(payload),headers:{origin,...headers}}
));
const review = {id:'review-1',image:upload,text:'Sample text',label:'Test',look:'',confirmed:true,visible:true};

test('the committed site is the same as the server renderer and has no admin dependency',async()=>{
  const {files}=prepare(published);
  for(const [path,content] of Object.entries(files)) assert.equal((await file(path.slice(5))).toString(),content);
  assert.doesNotMatch(files['docs/index.html'],/supabase|studio\.js|admin\//i);
  const cfg=JSON.parse(await file('admin/setup.json'));
  assert.deepEqual(Object.keys(cfg).sort(),['google','publishable','url']);
  assert.match(cfg.publishable,/^sb_publishable_[a-zA-Z0-9_-]+$/);
  assert.match(cfg.url,/^https:\/\/[a-z0-9]{20}\.supabase\.co$/);
  for(const path of media(published)) {
    const bytes=await file(path);
    assert.ok(bytes.length);
    if(path.startsWith('assets/uploads/'))assert.equal(await imagePath(bytes),path);
  }
});

test('review photos and messages stay separate and extracts must appear in the original',()=>{
  const data=copy();
  data.reviews=[{...review,kind:'photo',text:'Customer outfit'}];
  const onlyPhoto=prepare(data).files['docs/index.html'];
  assert.match(onlyPhoto,/class="photo-roll"/);
  assert.doesNotMatch(onlyPhoto,/class="customer-note"/);
  data.reviews.push({...review,id:'review-2',kind:'message',excerpt:'unrelated text'});
  assert.throws(()=>prepare(data),/featured quote/);
  data.reviews[1].excerpt='Sample';
  assert.match(prepare(data).files['docs/index.html'],/class="customer-note"/);
  data.reviews.forEach(r=>r.visible=false);
  const hidden=prepare(data).files['docs/index.html'];
  assert.doesNotMatch(hidden,/href="#reviews"|class="photo-roll"|class="customer-note"/);
});

test('the static documents omit hidden material and reviews tied to a hidden dress',()=>{
  const draft=copy();
  const hidden={...draft.looks[0],id:'look-private',status:'hidden',name:'PRIVATE PIECE',photo:upload};
  draft.looks.push(hidden);
  draft.reviews.push({...review,look:hidden.id,text:'PRIVATE QUOTE'},{...review,id:'review-2',visible:false,text:'HIDDEN NOTE'});
  const result=prepare(draft);
  assert.deepEqual(result.catalog,catalog);
  assert.ok(!media(result.catalog).includes(upload));
  for(const text of Object.values(result.files))assert.doesNotMatch(text,/PRIVATE PIECE|PRIVATE QUOTE|HIDDEN NOTE|look-private/);
});

test('draft-only fields and consent are checked before a public version is prepared',()=>{
  const draft=copy();
  draft.reviews.push({...review,confirmed:false});
  assert.doesNotThrow(()=>normalize(draft,{draft:true}));
  assert.throws(()=>prepare(draft),/permission/);
  draft.reviews[0].confirmed=true;
  draft.reviews[0].image='';
  assert.throws(()=>prepare(draft),/image/);
  draft.reviews[0].visible=false;
  assert.equal(publicCatalog(normalize(draft)).reviews.length,0);
  draft.looks.forEach(l=>l.status='hidden');
  assert.throws(()=>prepare(draft),/one dress/);
});

test('unsafe fields and invalid measurement ranges cannot enter a publication',()=>{
  for(const change of [
    x=>x.sizes[0][1]='42-29', x=>x.sizes[0][0]=x.sizes[1][0], x=>x.looks[0].photo='../README.md',
    x=>x.looks[0].detail='https://example.test/a.png',x=>x.looks[0].card='admin/index.html',
    x=>x.looks[0].instagram='https://example.test/invalid',x=>x.site.instagram='example.test/invalid',
    x=>x.looks[0].id=x.looks[1].id,x=>x.looks[0].tone='missing',x=>x.looks[0].extra=[{src:'unknown',alt:'Text'}]
  ]) {
    const data=copy();
    change(data);
    assert.throws(()=>prepare(data));
  }
  const data=copy();
  data.looks[0].name='A < B & "C"';
  data.looks[0].description='<b>Literal</b>';
  data.site.storyEnd='<p>Plain text only</p>';
  data.reviews.push({...review,label:'<em>Test</em>'});
  const html=prepare(data).files['docs/index.html'];
  assert.match(html,/A &lt; B &amp; &quot;C&quot;/);
  assert.doesNotMatch(html,/<b>Literal|<p>Plain text only|<em>Test/);
  assert.match(html,/id="reviews"/);
});

test('the server identifies uploaded images by content and rejects unsupported data',async()=>{
  assert.match(upload,/^assets\/uploads\/[a-f0-9]{64}\.webp$/);
  const jpeg=await file('assets/cards/kumkum.jpg');
  assert.match(await imagePath(jpeg),/\.jpg$/);
  assert.deepEqual(decode(encode(photo)),photo);
  await assert.rejects(()=>imagePath(new Uint8Array(maxFile+1)));
  await assert.rejects(()=>imagePath(new Uint8Array(4096)));
  await assert.rejects(()=>imagePath(photo.slice(0,photo.length-1)));
});

test('Auth must confirm the email and match the enabled account and role on every request',async()=>{
  const auth={id:owner.id,email:owner.email,email_confirmed_at:new Date().toISOString()};
  const account={email:owner.email,role:'owner',enabled:true};
  const token='Bearer '+'s'.repeat(50);
  const service=new Backend({origin,publishable:'public',secret:'server-only',request:async(url,{headers})=>{
    if(url===origin+'/auth/v1/user'){
      assert.equal(headers.apikey,'public');
      assert.equal(headers.Authorization,token);
      return Response.json(auth);
    }
    assert.ok(url.includes('user_id=eq.'+owner.id));
    assert.ok(url.includes('enabled=eq.true'));
    assert.equal(headers.apikey,'server-only');
    return Response.json([account]);
  }});
  await assert.rejects(()=>service.authorize(null),{status:401});
  assert.deepEqual(await service.authorize(token),owner);
  account.enabled=false;
  await assert.rejects(()=>service.authorize(token),{status:403});
  account.enabled=true;
  account.email='other@example.test';
  await assert.rejects(()=>service.authorize(token),{status:403});
  account.email=auth.email;
  auth.email_confirmed_at=null;
  await assert.rejects(()=>service.authorize(token),{status:403});
});

test('the API blocks signed-out access, cross-origin requests, editor grants and stale saves',async()=>{
  const unauthenticated=createAPI({backend:new Backend({origin})});
  for(const op of ['team','access','remove-editor','open','upload','image','save','publish','restore','discard','history']){
    const denied=await send(unauthenticated,op);
    assert.equal(denied.status,401);
    assert.match(denied.headers.get('Cache-Control'),/no-store/);
  }
  const backend={
    authorize:async()=>({...owner,role:'editor'}),
    draft:async()=>({revision,ref,catalog}),
    store:async(user,path,bytes)=>{assert.equal(user.id,owner.id);assert.equal(path,upload);assert.deepEqual(bytes,photo);}
  };
  const api=createAPI({backend});
  assert.equal((await send(api,'open',{},{origin:'https://example.test'})).status,403);
  assert.equal((await send(api,'team')).status,403);
  assert.equal((await send(api,'access',{email:owner.email,enabled:false})).status,403);
  assert.equal((await send(api,'remove-editor',{email:owner.email})).status,403);
  assert.equal((await send(api,'publish',{revision:crypto.randomUUID()})).status,409);
  assert.equal((await send(api,'image',{path:'docs/index.html'})).status,400);
  assert.equal((await send(api,'upload',photo)).status,200);
  assert.equal((await send(api,'upload',new Uint8Array(1024))).status,400);
  assert.equal((await send(api,'upload',new Uint8Array(maxFile+1))).status,413);
});

test('a publish takes only the stored revision and preserves the private copy',async()=>{
  const privateCatalog=copy();
  privateCatalog.reviews.push({...review,visible:false});
  const draft={revision,ref,catalog:privateCatalog};
  const backend={authorize:async()=>owner,draft:async()=>draft,save:async(_,saved)=>{
    assert.equal(saved.ref,'b'.repeat(40));
    assert.deepEqual(saved.catalog,privateCatalog);
    return {revision:'new'};
  }};
  const publisher={publish:async actual=>{
    assert.deepEqual(actual,draft);
    return {ref:'b'.repeat(40),catalog:prepare(actual.catalog).catalog};
  }};
  const response=await send(createAPI({backend,publisher}),'publish',{revision,catalog:{},branch:'other'});
  assert.equal(response.status,200);
  const result=await response.json();
  assert.deepEqual(result.catalog,catalog);
  assert.equal(result.saved.revision,'new');
});

function githubMock({changed=false,conflict=false}={}) {
  const requests=[];
  const request=async (url,opts)=>{
    assert.ok(url.startsWith(base+'/'));
    const path=url.slice(base.length);
    const body=opts.body?JSON.parse(opts.body):null;
    requests.push({path,method:opts.method,body});
    if(path==='/git/ref/heads/main')return Response.json({object:{sha:changed?'e'.repeat(40):ref}});
    if(path==='/git/commits/'+ref)return Response.json({tree:{sha:'parent'}});
    if(path==='/git/trees/parent?recursive=1')return Response.json({sha:'parent',tree:
      media(catalog).map(path=>({type:'blob',mode:'100644',path:'docs/'+path}))});
    if(path==='/contents/docs/catalog.json?ref='+ref)return Response.json({content:encode(new TextEncoder().encode(JSON.stringify(catalog)))});
    if(path==='/git/blobs')return Response.json({sha:'media-blob'});
    if(path==='/git/trees')return Response.json({sha:'new-tree'});
    if(path==='/git/commits')return Response.json({sha:'b'.repeat(40)});
    if(path==='/git/refs/heads/main')return Response.json({},{status:conflict?422:200});
    throw new Error('Unexpected mock route '+path);
  };
  return {publisher:new Publisher('mock-only',request),requests};
}

test('one fast-forward Git commit contains only the public documents and approved images',async()=>{
  const {publisher,requests}=githubMock();
  const draft=copy();
  draft.reviews.push(review);
  draft.looks[0].extra.push({src:upload,alt:'Sample image'});
  const result=await publisher.publish({ref,catalog:draft},async path=>{
    assert.equal(path,upload);
    return photo;
  });
  assert.equal(result.unchanged,false);
  const writes=requests.filter(r=>r.method!=='GET');
  assert.deepEqual(writes.map(r=>r.path),['/git/blobs','/git/trees','/git/commits','/git/refs/heads/main']);
  assert.deepEqual(decode(writes[0].body.content),photo);
  const tree=writes[1].body;
  assert.equal(tree.base_tree,'parent');
  assert.deepEqual(tree.tree.map(r=>r.path),['docs/catalog.json','docs/index.html','docs/'+upload]);
  assert.equal(tree.tree.at(-1).sha,'media-blob');
  assert.deepEqual(writes[2].body.parents,[ref]);
  assert.equal(writes[2].body.tree,'new-tree');
  assert.equal(writes[3].method,'PATCH');
  assert.deepEqual(writes[3].body,{sha:result.ref,force:false});
});

test('unchanged data skips writes and branch conflicts never trigger a force push',async()=>{
  const {publisher,requests}=githubMock();
  assert.equal((await publisher.publish({ref,catalog})).unchanged,true);
  assert.ok(requests.every(r=>r.method==='GET'));
  const changed=githubMock({changed:true});
  await assert.rejects(()=>changed.publisher.publish({ref,catalog}),{status:409});
  assert.equal(changed.requests.length,1);
  const conflict=githubMock({conflict:true});
  const edited=copy();
  edited.site.announcement='New announcement';
  await assert.rejects(()=>conflict.publisher.publish({ref,catalog:edited}),{status:409});
  assert.equal(conflict.requests.filter(r=>r.method==='PATCH').length,1);
  assert.equal(conflict.requests.at(-1).body.force,false);
});

test('team changes enforce owner checks, disable before banning, and unban before enabling',async()=>{
  const service=new Backend({});
  const address='editor@example.test',id=crypto.randomUUID();
  const changes=[];
  let editor={role:'editor',email:address,enabled:true,user_id:id};
  service.rows=async(path,opts={})=>{
    if(path==='rpc/studio_remove_revoked_editor'){
      if(!editor || editor.enabled || opts.json.target_email!==address)return false;
      changes.push('remove');editor=null;return true;
    }
    if(opts.method==='PATCH') {
      changes.push(opts.json.enabled?'enable':'disable');
      Object.assign(editor,opts.json);
    }
    if(opts.method==='POST') {
      assert.equal(opts.json.enabled,false);
      editor={...opts.json,user_id:id};
      changes.push('relink');
    }
    return editor?[editor]:[];
  };
  service.call=async(path,{json})=>{
    assert.equal(path,'/auth/v1/admin/users/'+id);
    changes.push(json.ban_duration==='none'?'unban':'ban');
  };
  await assert.rejects(()=>service.removeEditor(address),{status:409});
  const api=createAPI({backend:service});
  service.authorize=async()=>owner;
  assert.equal((await send(api,'access',{email:address,enabled:false})).status,200);
  assert.equal((await send(api,'remove-editor',{email:address})).status,200);
  assert.equal((await send(api,'access',{email:address,enabled:true})).status,200);
  assert.deepEqual(changes,['disable','ban','remove','relink','unban','enable']);
  editor={...owner,enabled:true};
  await assert.rejects(()=>service.changeAccess(owner.email,false),{status:400});
  await assert.rejects(()=>service.removeEditor(owner.email),{status:409});
});

test('draft comparison distinguishes code changes, clean copies, and two editors changing the same site',async()=>{
  const live=copy(), local=copy();
  const current={ref:'b'.repeat(40),catalog:live};
  const history=async()=>({ref,catalog});
  const draft={revision,ref,catalog:local};
  local.reviews.push({...review,visible:false});
  live.site.announcement='From another editor';
  const updated=await reconcile(draft,current,history);
  assert.equal(updated.ref,current.ref);
  assert.equal(updated.catalog.site.announcement,live.site.announcement);
  assert.equal(updated.catalog.reviews.at(-1).visible,false);
  assert.equal(updated.rebased,true);
  local.site.announcement='Private draft';
  const conflict=await reconcile(draft,current,history);
  assert.equal(conflict.ref,ref);
  assert.equal(conflict.catalog.site.announcement,'Private draft');
  const codeChange=await reconcile(draft,{...current,catalog},history);
  assert.equal(codeChange.ref,current.ref);
  assert.equal(codeChange.catalog.site.announcement,'Private draft');
  const missing=await reconcile(draft,current,async()=>{throw new Error('Not found');});
  assert.equal(missing.ref,ref);
  local.looks[0].status='hidden';
  local.reviews[0]={...review,look:local.looks[0].id};
  assert.equal(withPrivateItems(live,local,{strict:true}),null);
  assert.equal(withPrivateItems(live,local).reviews.at(-1).visible,false);
});

test('default headings track visible dresses and copied social links lose tracking data',()=>{
  const input=copy();
  input.site.collectionTitle='Four colours,';
  input.site.collectionEm='four stories.';
  input.looks=input.looks.slice(0,1);
  input.looks[0].instagram='https://www.instagram.com/vannriti/reel/abc123/?igsh=example';
  const out=normalize(input);
  assert.equal(out.site.collectionTitle,'One colour,');
  assert.equal(out.site.collectionEm,'one story.');
  assert.equal(out.looks[0].instagram,'https://www.instagram.com/reel/abc123/');
  out.site.collectionEm='a special release.';
  out.looks.push({...out.looks[0],id:'look-again'});
  assert.equal(normalize(out).site.collectionEm,'a special release.');
});
