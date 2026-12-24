// Isolated local editor for UI and publishing tests. No Supabase or GitHub traffic.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomUUID, randomBytes} from 'node:crypto';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createAPI} from '../supabase/functions/studio/api.mjs';
import {prepare, failure} from '../supabase/functions/studio/publisher.mjs';
import {media,uploadPath} from '../supabase/functions/studio/catalog.mjs';
import {renderShop,shopStock} from '../shop/view.mjs';
const root=fileURLToPath(new URL('../docs/',import.meta.url));
const port=Number(process.argv[2]||4174),host='127.0.0.1:'+port,siteOrigin='http://'+host;
const nonce=randomBytes(32).toString('hex'),images=new Map(),published=new Map(),history=[];
const user={id:randomUUID(),email:'studio@example.test',role:'owner'};
const team=[{...user,enabled:true}];
let draft=null,current;
let prices={entries:[],revision:randomUUID(),at:null};
const backend={
  async authorize(value) {
    if(value!=='Bearer '+nonce)throw failure(401,'Restart the preview.');
    return user;
  },
  async draft(){return draft;},
  async prices(){return prices;},
  async savePrices(revision,entries){
    if(revision!==prices.revision)throw failure(409,'Another tab saved newer prices. Reload prices to review the latest list.');
    prices={entries,revision:randomUUID(),at:new Date().toISOString()};
    return prices;
  },
  async store(_,key,bytes){images.set(key,bytes);},
  async image(_,key){if(!images.has(key))throw failure(404,'No image.');return images.get(key);},
  async save(_,{revision,ref,catalog}) {
    if(draft && draft.revision!==revision) throw failure(409,'Reload the local preview before continuing.');
    const meta={revision:randomUUID(),at:new Date().toISOString()};
    draft={...meta,ref,catalog};
    return meta;
  },
  async discard(){draft=null;},
  async team(){return team;},
  async removeEditor(email) {
    const i=team.findIndex(user=>user.role==='editor' && !user.enabled && user.email===email);
    if(i===-1)throw failure(409,'Only revoked editors can be removed.');
    team.splice(i,1);
    return team;
  },
  async changeAccess(email,enabled) {
    const existing=team.find(a=>a.email===email);
    if(existing?.role==='owner')throw failure(403,'Owner access cannot be revoked.');
    if(existing)existing.enabled=enabled;
    else team.push({email,enabled,role:'editor'});
    return team;
  }
};
function stage(input) {
  const {catalog,files}=prepare(input);
  const ref=randomBytes(20).toString('hex');
  for(const path of media(catalog).filter(p=>uploadPath.test(p))) if(images.has(path))published.set(path,images.get(path));
  current={catalog,files,ref};
  history.unshift({ref,catalog,at:new Date().toISOString(),message:'Local preview'});
  return {catalog,ref};
}
stage(JSON.parse(await readFile(root+'catalog.json','utf8')));
const publisher={
  token:true,
  async revision(){return current.ref;},
  async read(ref=current.ref){
    const version=history.find(x=>x.ref===ref);
    if(!version)throw failure(404,'The requested local version was not found.');
    return {ref,catalog:version.catalog};
  },
  async history(){return history.map(({ref,at,message})=>({ref,at,message}));},
  async restore(ref){return history.find(x=>x.ref===ref);},
  async publish({ref,catalog}){
    if(ref!==current.ref)throw failure(409,'Local version changed.');
    return stage(catalog);
  }
};
const serve=createAPI({backend,publisher,siteOrigin});
const types={'.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2',
  '.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css','.txt':'text/plain'};
http.createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.headers.host!==host || (req.headers.origin && req.headers.origin!==siteOrigin)) {res.writeHead(403).end();return;}
  try {
    const url=new URL(req.url,siteOrigin);
    if(url.pathname==='/admin'){res.writeHead(302,{Location:'/admin/'}).end();return;}
    if(url.pathname.startsWith('/__local-studio/')) {
      if(req.method!=='POST'||req.headers.origin!==siteOrigin){res.writeHead(403).end();return;}
      const response=await serve(new Request(url,{method:'POST',headers:req.headers,body:req,duplex:'half'}));
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
    }
    const path=decodeURIComponent(url.pathname).slice(1).replace(/^shop\/assets\//,'assets/')+(url.pathname.endsWith('/')?'index.html':'');
    const abs=resolve(root,path);
    if (!abs.startsWith(resolve(root)+sep)||path.includes('..')) throw new Error();
    const content=path==='shop/index.html'?renderShop(current.catalog):
      path==='shop/stock.json'?JSON.stringify(shopStock(current.catalog)):
      path==='admin/setup.json'?JSON.stringify({preview:true,nonce}):
      current.files['docs/'+path]??published.get(path)??await readFile(abs);
    res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(content);
  } catch {res.writeHead(404).end();}
}).listen(port,'127.0.0.1',()=>console.log('Studio preview running at '+siteOrigin+'/admin/'));
