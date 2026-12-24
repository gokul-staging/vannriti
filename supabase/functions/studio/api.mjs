import {normalize, uploadPath} from './catalog.mjs';
import {reconcile} from './reconcile.mjs';
import {priceEntries} from './prices.mjs';
import {maxDraft,maxFile,failure,imagePath,shaPattern} from './publisher.mjs';

// Bound request sizes even if the browser streams the body without Content-Length.
async function read(req,max) {
  const reader=req.body?.getReader();
  const bad=failure(413,'This file or catalog is too large. Try a smaller image.');
  if(Number(req.headers.get('content-length'))>max) throw bad;
  const bytes=new Uint8Array(max);
  let offset=0;
  if(reader) while(true) {
    const {done,value}=await reader.read();
    if(done) break;
    if(offset+value.length>max) { await reader.cancel(); throw bad; }
    bytes.set(value,offset);
    offset+=value.length;
  }
  return bytes.slice(0,offset);
}

export function createAPI({backend,publisher,siteOrigin='https://vannriti.app'}) {
  return async req => {
    const headers={
      'Access-Control-Allow-Origin':siteOrigin,
      'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
      'Access-Control-Allow-Methods':'POST, OPTIONS', 'Vary':'Origin',
      'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
    };
    const json=(body,status=200)=>Response.json(body,{status,headers});
    const origin=req.headers.get('origin');
    if(origin && origin!==siteOrigin) return json({error:'Origin not allowed.'},403);
    if(req.method==='OPTIONS') return new Response(null,{status:204,headers});
    if(req.method!=='POST') return json({error:'POST required.'},405);
    const action=new URL(req.url).pathname.split('/').pop();
    try {
      const user=await backend.authorize(req.headers.get('authorization'));
      if(action==='upload'){
        const bytes=await read(req,maxFile);
        let path;
        try { path=await imagePath(bytes); } catch { throw failure(400,'Please choose a valid WebP or JPEG image.'); }
        await backend.store(user,path,bytes);
        return json({path});
      }
      let input;
      try { input=JSON.parse(new TextDecoder().decode(await read(req,maxDraft)) || '{}'); }
      catch(err) { if(err.status) throw err; throw failure(400,'Invalid request.'); }
      if(!input || typeof input!=='object' || Array.isArray(input)) throw failure(400,'Invalid request.');
      if(action==='image'){
        if(!uploadPath.test(input.path)) throw failure(400,'Unknown image.');
        const bytes=await backend.image(user,input.path);
        return new Response(bytes,{headers:{...headers,'Content-Type':input.path.endsWith('.jpg')?'image/jpeg':'image/webp'}});
      }
      if(action==='open'){
        const [stored,current]=await Promise.all([backend.draft(user),publisher.revision().then(ref=>publisher.read(ref))]);
        const draft=await reconcile(stored,current,ref=>publisher.read(ref));
        return json({account:{email:user.email,role:user.role}, current,draft,canPublish:Boolean(publisher.token)});
      }
      if(action==='prices') return json(await backend.prices());
      if(action==='save-prices'){
        if(typeof input.revision!=='string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(input.revision))
          throw failure(400,'Refresh the price list and try again.');
        let entries;
        try { entries=priceEntries(input.entries); }
        catch(error) { throw failure(400,error.message); }
        return json(await backend.savePrices(input.revision,entries));
      }
      if(action==='history') return json({history:await publisher.history()});
      if(action==='restore'){
        if(!shaPattern.test(input.ref)) throw failure(400,'Unknown publication.');
        return json(await publisher.restore(input.ref));
      }
      if(action==='team' || action==='access' || action==='remove-editor'){
        if(user.role!=='owner') throw failure(403,'Only the owner can manage access.');
        if(action==='remove-editor')return json({team:await backend.removeEditor(input.email)});
        return json({team:action==='team'?await backend.team():await backend.changeAccess(input.email,input.enabled)});
      }
      if(action==='discard'){
        await backend.discard(user,input.revision);
        return json({discarded:true});
      }
      if(action==='save'){
        // An open tab from before inventory support must not wipe current stock.
        if(input.catalog?.site?.ordersOpen===undefined ||
            (Array.isArray(input.catalog.looks) && input.catalog.looks.some(l=>l?.availableSizes===undefined)))
          throw failure(409,'Refresh Studio before saving so the latest size availability is included.');
        let catalog;
        try { catalog=normalize(input.catalog,{draft:true}); } catch(e) { throw failure(400,e instanceof TypeError?'Check your draft fields.':e.message); }
        return json(await backend.save(user,{catalog,ref:input.ref,revision:input.revision}));
      }
      if(action==='publish'){
        const draft=await backend.draft(user);
        if (!draft || draft.revision!==input.revision) throw failure(409,'Save and review your latest changes first.');
        try { normalize(draft.catalog); } catch(e) { throw failure(400,e instanceof TypeError?'Check your draft fields.':e.message); }
        const result=await publisher.publish(draft,p=>backend.image(user,p));
        // Hidden items remain in the private draft. A concurrent save is never discarded.
        let saved=null;
        try { saved=await backend.save(user,{...draft,ref:result.ref}); } catch { /* Live commit already succeeded. */ }
        return json({...result,saved});
      }
      throw failure(404,'Unknown action.');
    } catch(err) {
      if (err.status && Number.isInteger(err.status) && err.status>=400 && err.status<=599)
        return json({error:err.message},err.status);
      console.error('Studio request failed',action,err?.name);
      return json({error:'The request did not finish. Check the current version and try again.'},500);
    }
  };
}
