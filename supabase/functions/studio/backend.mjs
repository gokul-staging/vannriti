import {failure, shaPattern} from './publisher.mjs';
import {uploadPath} from './catalog.mjs';

const noAccess = () => failure(403,'This account does not have studio access. Contact the owner.');
const validUser = /^[0-9a-f-]{36}$/;
const mail = /^[a-z0-9._+%-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const uuid = () => crypto.randomUUID();
export const emailValid = email => typeof email==='string' && email.length<=254 && mail.test(email);
const url=encodeURIComponent;

// Per-user authentication and service-role storage are deliberately separate.
// The incoming token is checked with Auth, never trusted from a browser claim.
export class Backend {
  constructor({origin,publishable,secret,request=fetch}) {
    Object.assign(this,{origin,publishable,secret,request});
  }
  async call(path,{method='GET',json,binary,type,prefer,optional=false}={}) {
    const headers={apikey:this.secret};
    if (!this.secret.startsWith('sb_secret_')) headers.Authorization='Bearer '+this.secret;
    if (json!==undefined) headers['Content-Type']='application/json';
    if (binary) {
      headers['Content-Type']=type;
      headers['x-upsert']='true';
    }
    if (prefer) headers.Prefer=prefer;
    const res=await this.request(this.origin+path,{method,redirect:'error',signal:AbortSignal.timeout(16000),
      headers, body:binary ?? (json===undefined ? undefined : JSON.stringify(json))});
    if (optional && [400,404].includes(res.status)) return null;
    if (res.status===409) throw failure(409,'An edit from another tab is newer. Reload the studio to continue.');
    if (!res.ok) {
      console.error('Studio service request failed', path.split('/')[1], res.status);
      throw failure(502,'Could not reach the private studio data. Please retry.');
    }
    return res;
  }
  async rows(path,options={}) {
    return (await this.call('/rest/v1/'+path,options)).json();
  }
  async authorize(bearer) {
    if (!/^Bearer [A-Za-z0-9._-]{32,10000}$/.test(bearer||'')) throw failure(401,'Sign in to open the studio.');
    const response=await this.request(this.origin+'/auth/v1/user',{
      headers:{apikey:this.publishable,Authorization:bearer},signal:AbortSignal.timeout(12000),redirect:'error'
    });
    if(!response.ok) throw failure(401,'Your session has expired. Sign in again.');
    const u=await response.json();
    if(!u.email_confirmed_at || u.is_anonymous || !validUser.test(u.id) || !emailValid(u.email)) throw noAccess();
    const [row]=await this.rows('studio_access?select=email,role,enabled&user_id=eq.'+url(u.id)+'&enabled=eq.true&limit=1');
    if (!row?.enabled || row.email!==u.email.toLowerCase() || !['owner','editor'].includes(row.role)) throw noAccess();
    return {id:u.id, email:row.email, role:row.role};
  }
  async team() {
    return this.rows('studio_access?select=email,role,enabled&order=created_at');
  }
  async changeAccess(email,enabled) {
    if (!emailValid(email) || typeof enabled!=='boolean') throw failure(400,'Enter a valid email address.');
    const address=email.toLowerCase();
    let [row]=await this.rows('studio_access?select=email,role,user_id,enabled&email=eq.'+url(address)+'&limit=1');
    if (row?.role==='owner') throw failure(400,'The owner account cannot be removed.');
    if (!row && enabled) {
      // Re-adding an old address also reconnects its Auth ID. Keep access
      // disabled until any previous ban has actually been lifted.
      [row]=await this.rows('studio_access?select=email,role,user_id,enabled',{
        method:'POST',json:{email:address,role:'editor',enabled:false},prefer:'return=representation'
      });
    }
    if(!row || row.role!=='editor')throw failure(409,'The team list has changed. Reopen Team access.');
    if(row.enabled===enabled)return this.team();
    const authPath='/auth/v1/admin/users/'+row.user_id;
    if(row.user_id && enabled)await this.call(authPath,{method:'PUT',json:{ban_duration:'none'}});
    const filter='studio_access?role=eq.editor&email=eq.'+url(address)+'&enabled=eq.'+String(!enabled);
    const changed=await this.rows(filter+'&select=user_id',{method:'PATCH',json:{enabled},prefer:'return=representation'});
    if(changed.length!==1)throw failure(409,'The team list has changed. Reopen Team access.');
    // Disable Studio access first, including for already-issued sessions.
    if(changed[0].user_id && !enabled)await this.call('/auth/v1/admin/users/'+changed[0].user_id,{method:'PUT',json:{ban_duration:'876000h'}});
    return this.team();
  }
  async removeEditor(email) {
    if(!emailValid(email))throw failure(400,'Enter a valid email address.');
    const removed=await this.rows('rpc/studio_remove_revoked_editor',{
      method:'POST',json:{target_email:email.toLowerCase()}
    });
    if(removed!==true)throw failure(409,'Only revoked editors can be removed. Reopen Team access.');
    return this.team();
  }
  async prices() {
    const [row]=await this.rows('studio_prices?id=eq.1&select=entries,revision,saved_at');
    if(!row)throw failure(503,'The price list is unavailable. Try again later.');
    return {entries:row.entries,revision:row.revision,at:row.saved_at};
  }
  async savePrices(revision,entries) {
    const [row]=await this.rows('studio_prices?id=eq.1&revision=eq.'+url(revision)+'&select=entries,revision,saved_at',{
      method:'PATCH',json:{entries,revision:uuid(),saved_at:new Date().toISOString()},prefer:'return=representation'
    });
    if(!row)throw failure(409,'Another tab or teammate saved newer prices. Reload prices to review the latest list.');
    return {entries:row.entries,revision:row.revision,at:row.saved_at};
  }
  async draft(user) {
    const [row]=await this.rows('studio_drafts?user_id=eq.'+user.id+'&limit=1');
    return row ? {catalog:row.catalog, ref:row.source_ref, revision:row.revision, at:row.saved_at} : null;
  }
  async save(user,{ref,catalog,revision}) {
    if(!shaPattern.test(ref) || (revision != null && !validUser.test(revision))) throw failure(400,'Invalid draft version.');
    const next = {user_id:user.id,source_ref:ref,catalog,revision:uuid(),saved_at:new Date().toISOString()};
    const where=revision ? '?user_id=eq.'+user.id+'&revision=eq.'+revision : '';
    const rows=await this.rows('studio_drafts'+where,{method:revision?'PATCH':'POST',json:next,prefer:'return=representation'});
    if (!rows.length) throw failure(409,'A newer draft exists in another tab. Reload to continue.');
    return {revision:next.revision,at:next.saved_at};
  }
  async discard(user,revision) {
    if(!validUser.test(revision)) throw failure(400,'Invalid draft version.');
    const rows=await this.rows('studio_drafts?user_id=eq.'+user.id+'&revision=eq.'+revision,{method:'DELETE',prefer:'return=representation'});
    if (!rows.length) throw failure(409,'The draft has changed. Reload to continue.');
  }
  path(user,path) {
    if (!uploadPath.test(path)) throw failure(400,'Invalid image name.');
    return '/storage/v1/object/studio-drafts/'+user.id+'/'+path.slice('assets/uploads/'.length);
  }
  async store(user,path,bytes) {
    await this.call(this.path(user,path),{method:'POST',binary:bytes,type:path.endsWith('.jpg')?'image/jpeg':'image/webp'});
  }
  async image(user,path) {
    const res=await this.call(this.path(user,path),{optional:true});
    if(!res) throw failure(404,'The image is unavailable. Please select it again.');
    return new Uint8Array(await res.arrayBuffer());
  }
}
