import {AuthClient} from '@supabase/auth-js';

let client, config;
export const local = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
export const isPreview = ()=>local && config?.preview === true;
export const canGoogle = ()=>!isPreview() && config?.google === true;
const returnTo = new URL('./',location.href).href;
// The login link can open in a second tab. Keep only the PKCE verifier shared.
const store = key => key.endsWith('-code-verifier') ? localStorage : sessionStorage;
const storage = {
  getItem: key => store(key).getItem(key),
  setItem: (key,value) => store(key).setItem(key,value),
  removeItem: key => store(key).removeItem(key)
};
export async function setup(onLogout) {
  config=await (await fetch('setup.json',{cache:'no-store'})).json();
  if (isPreview()) return 'preview';
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url) || !config.publishable) return 'unconfigured';
  if (config.publishable.startsWith('sb_secret')) throw new Error('Invalid public configuration.');
  client = new AuthClient({
    url:config.url+'/auth/v1',headers:{apikey:config.publishable},
    storageKey:'vannriti-studio-auth',flowType:'pkce',storage,
    persistSession:true,detectSessionInUrl:true,autoRefreshToken:true
  });
  let active=false;
  client.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT' && active) { active=false; onLogout(); }
    if(session) active=true;
  });
  const {data,error}=await client.getSession();
  if(error) throw error;
  if(location.search.includes('code=') || location.hash.includes('access_token')) history.replaceState({},'',returnTo);
  if(location.search.includes('error=') || location.hash.includes('error=')) {
    history.replaceState({},'',returnTo);
    throw new Error('Sign-in could not be completed. Choose the Google account approved by the Studio owner or request a fresh email link.');
  }
  return data.session?'signed-in':'login';
}
export async function requestEmail(email) {
  const {error}=await client.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:returnTo}});
  if(error) {
    if(error.status===429) throw new Error('Email limit reached. Wait before requesting a new link.');
    throw new Error('Could not send a sign-in email. Check your invitation and the email delivery settings.');
  }
}
export async function verifyCode(email,token) {
  const {error}=await client.verifyOtp({email,token,type:'email'});
  if(error) throw new Error('The code is incorrect or expired. Request a new code.');
}
export async function googleLogin() {
  const {error}=await client.signInWithOAuth({provider:'google',options:{redirectTo:returnTo,queryParams:{prompt:'select_account'}}});
  if(error) throw new Error('Could not open Google sign-in.');
}
export async function signOut() {
  if(client) {
    await client.signOut({scope:'local'}).catch(()=>{});
    sessionStorage.removeItem('vannriti-studio-auth');
  }
  location.replace(returnTo);
}
export async function api(action,payload={}) {
  let url,headers;
  if(isPreview()) {
    url='/__local-studio/'+action;
    headers={Authorization:'Bearer '+config.nonce};
  } else {
    const {data}=await client.getSession();
    if(!data.session) throw new Error('Your session has ended. Sign in again.');
    url=config.url+'/functions/v1/studio/'+action;
    headers={apikey:config.publishable, Authorization:'Bearer '+data.session.access_token};
  }
  const binary=payload instanceof Blob;
  headers['Content-Type']=binary?'application/octet-stream':'application/json';
  let response;
  try {
    response=await fetch(url,{method:'POST',headers,body:binary?payload:JSON.stringify(payload),
      cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(action==='publish'?140000:30000)});
  } catch {
    throw new Error('The studio couldn’t reach the server. Check your connection and the latest publication before retrying.');
  }
  if(response.ok && action==='image') return response.blob();
  const value=await response.json().catch(()=>({}));
  if(!response.ok) {
    throw Object.assign(new Error(value.error || (response.status===401?'Sign in again to continue.':'The studio service is unavailable.')), {status:response.status});
  }
  return value;
}
