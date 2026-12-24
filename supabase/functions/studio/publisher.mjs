import {normalize, media, publicCatalog, uploadPath, check} from './catalog.mjs';
import {renderSite} from './render.mjs';

export const repo = 'gokul-staging/vannriti';
export const base = 'https://api.github.com/repos/' + repo;
export const shaPattern = /^[0-9a-f]{40}$/;
export const maxFile = 2 * 1024 * 1024;
export const maxDraft = 380000;
export const pretty = content => JSON.stringify(content, null, 2) + '\n';
export function failure(status,message) {
  return Object.assign(new Error(message),{status});
}

export async function imagePath(bytes) {
  check(bytes.byteLength>24 && bytes.byteLength<=maxFile,'Choose a smaller image (up to 2 MB after compression).');
  const ascii = (a,b)=>String.fromCharCode(...bytes.subarray(a,b));
  const data = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const jpg = bytes[0]===255 && bytes[1]===216 && bytes[2]===255 && bytes.at(-2)===255 && bytes.at(-1)===217;
  const webp = ascii(0,4)==='RIFF' && data.getUint32(4,true)+8===bytes.length &&
    ascii(8,12)==='WEBP' && ['VP8 ', 'VP8L', 'VP8X'].includes(ascii(12,16));
  check(jpg || webp,'Choose a valid JPEG or WebP image.');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return 'assets/uploads/' + [...digest].map(n=>n.toString(16).padStart(2,'0')).join('') + (jpg ? '.jpg' : '.webp');
}

export function encode(bytes) {
  if (bytes.toBase64) return bytes.toBase64();
  let s='';
  for(let i=0;i<bytes.length;i+=16384) s+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(s);
}
export function decode(encoded) {
  return Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
}
export function prepare(draft) {
  const catalog = publicCatalog(normalize(draft));
  const files = {'docs/catalog.json':pretty(catalog),'docs/index.html':renderSite(catalog)};
  check(new TextEncoder().encode(files['docs/catalog.json']).byteLength < maxDraft, 'Shorten the catalog before publishing.');
  return {catalog, files};
}

// Only the two generated documents and validated, content-addressed images can be written.
// The remote branch, repository, file names, templates and commit message stay server-owned.
export class Publisher {
  constructor(token, request=fetch) {
    this.token=token;
    this.request=request;
  }
  async github(path, method='GET', body) {
    const res=await this.request(base + path, {
      method, redirect:'error', signal:AbortSignal.timeout(20000),
      headers: {
        Accept:'application/vnd.github+json', 'User-Agent':'Vannriti-Studio',
        'Content-Type':'application/json', ...(this.token?{Authorization:'Bearer '+this.token}:{})
      }, body:body?JSON.stringify(body):undefined
    });
    if (!res.ok) {
      if ((res.status===422 || res.status===409) && method==='PATCH')
        throw failure(409,'A different update was published. Refresh to review it before saving again.');
      if ([401,403,404].includes(res.status))
        throw failure(502,'GitHub is unavailable. Check the publishing token, access to the Vannriti repository and the API quota.');
      throw failure(502,'GitHub could not complete the request. Check the latest published version before retrying.');
    }
    return res.json();
  }
  async revision() {
    const head=await this.github('/git/ref/heads/main');
    check(shaPattern.test(head.object?.sha),'Cannot determine the current version.');
    return head.object.sha;
  }
  async read(ref) {
    check(shaPattern.test(ref),'Invalid version.');
    const file=await this.github('/contents/docs/catalog.json?ref='+ref);
    const data=JSON.parse(new TextDecoder().decode(decode(file.content)));
    return {ref,catalog:normalize(data)};
  }
  async history() {
    const commits=await this.github('/commits?path=docs%2Fcatalog.json&per_page=20&sha=main');
    return commits.map(c=>({ref:c.sha,at:c.commit.author.date,message:c.commit.message.split('\n')[0].slice(0,100)}));
  }
  async restore(ref) {
    check((await this.history()).some(v=>v.ref===ref),'Choose a version from the recent publication history.');
    return this.read(ref);
  }
  async publish({ref,catalog}, readImage) {
    if (!this.token) throw failure(503,'Publishing needs a dedicated GitHub token in Supabase secrets.');
    const ready=prepare(catalog);
    if (await this.revision() !== ref) throw failure(409,'The live branch changed. Reopen the latest version before publishing.');
    const parent=await this.github('/git/commits/'+ref);
    const [tree, previous] = await Promise.all([
      this.github('/git/trees/'+parent.tree.sha+'?recursive=1'), this.read(ref)
    ]);
    if (tree.truncated || parent.tree.sha!==tree.sha) throw failure(409,'The repository listing is incomplete. Nothing was published.');
    const existing=new Set(tree.tree.filter(f=>f.type==='blob' && f.mode==='100644').map(f=>f.path));
    const uploads=media(ready.catalog).filter(path=>!existing.has('docs/'+path));
    check(uploads.every(path=>uploadPath.test(path)),'A required original photo is missing.');
    check(uploads.length<=36,'Publish up to 36 new images, including generated cards, at a time.');
    if (!uploads.length && pretty(ready.catalog)===pretty(previous.catalog))
      return {ref,catalog:ready.catalog,unchanged:true};
    const entries=Object.entries(ready.files).map(([path,content])=>({path,mode:'100644',type:'blob',content}));
    let total=0;
    for (const path of uploads) {
      const bytes=await readImage(path);
      check(bytes && (await imagePath(bytes))===path,'An uploaded image is missing. Re-select the photo and retry.');
      total+=bytes.byteLength;
      check(total<=24*1024*1024,'Publish up to 24 MB of new photos at a time.');
      const blob=await this.github('/git/blobs','POST',{encoding:'base64',content:encode(bytes)});
      entries.push({path:'docs/'+path,mode:'100644',type:'blob',sha:blob.sha});
    }
    const created=await this.github('/git/trees','POST',{base_tree:parent.tree.sha,tree:entries});
    const identity={name:'Vannriti Studio',email:'97806936+gokul-staging@users.noreply.github.com'};
    const commit=await this.github('/git/commits','POST',{
      message:'Publish Vannriti lookbook from Studio',parents:[ref],tree:created.sha,author:identity,committer:identity
    });
    await this.github('/git/refs/heads/main','PATCH',{sha:commit.sha,force:false});
    return {ref:commit.sha,catalog:ready.catalog,unchanged:false};
  }
}
