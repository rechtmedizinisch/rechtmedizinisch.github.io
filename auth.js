import {client,sandboxContext} from './auth-client.mjs';
import {progressSession} from './progress-session.mjs?v=20261111-guided-learning';
export const progressSessionGuard=progressSession();
client.auth.onAuthStateChange((event,session)=>progressSessionGuard.observe(event,session));
import {requestDeadline} from './request-deadline.mjs?v=20261111-guided-learning';
import {saveAccountPassword,requestPasswordConfirmation as confirmPassword} from './password-account.mjs?v=20261111-guided-learning';
import {startGoogleLogin} from './google-login.mjs?v=20261111-guided-learning';
export {client,sandboxContext};
import {config} from './config.js?v=20261111-guided-learning';
import {prepareAppleRequest,completeAppleLogin,isAppleCancellation} from './apple-login.mjs?v=20261111-guided-learning';
export {isAppleCancellation};
export function prepareAppleLogin(){return prepareAppleRequest({clientID:config.appleClientID,redirectURI:config.appleRedirectURI});}
export function appleLogin(request){return completeAppleLogin(client,request);}
export function currentUser(){return requestDeadline(async()=>{
 const {data:stored,error:storedError}=await client.auth.getSession();if(storedError)throw storedError;if(!stored?.session)return null;
 const {data,error}=await client.auth.getUser();if(error)throw error;return data.user;
});}
export async function getGrants(owner){if(!config.backendReady)return [];const {data,error}=await requestDeadline(signal=>{let query=client.from('web_entitlements').select('scope,starts_at,expires_at,revoked_at');if(owner)query=query.eq('user_id',owner);return query.abortSignal(signal);});if(error)throw error;return data;}
export async function getCourse(id){const {data,error}=await client.from('web_content').select('payload').eq('id',id).maybeSingle();if(error)throw error;return data?.payload??null;}
export async function getSearchContent(){const rows=[];for(let start=0;;start+=200){const {data,error}=await client.from('web_content').select('id,payload').order('id').range(start,start+199);if(error)throw error;rows.push(...(data??[]));if((data??[]).length<200)return rows;}}
async function progressRequest(owner,run){
 const lease=progressSessionGuard.capture();
 const {data:stored,error:sessionError}=await client.auth.getSession();if(sessionError)throw sessionError;
 progressSessionGuard.assert(lease,stored.session,owner);
 const {data:verified,error:authError}=await requestDeadline(()=>client.auth.getUser());if(authError)throw authError;
 if(verified.user?.id!==owner)throw Error('Das Konto wurde geändert.');
 progressSessionGuard.assert(lease,stored.session,owner);
 const result=await requestDeadline(async signal=>{
  const controller=new AbortController(),abort=()=>controller.abort();
  signal.addEventListener('abort',abort,{once:true});lease.signal.addEventListener('abort',abort,{once:true});
  if(signal.aborted||lease.signal.aborted)abort();
  try{return await run(controller.signal);}finally{signal.removeEventListener('abort',abort);lease.signal.removeEventListener('abort',abort);}
 });
 progressSessionGuard.assert(lease,stored.session,owner);if(result.error)throw result.error;return result.data;
}
export async function readProgress(owner){return await progressRequest(owner,signal=>client.from('web_learning_progress').select('revision,payload').eq('user_id',owner).abortSignal(signal).maybeSingle())??{revision:0,payload:{courses:{},certificateName:''}};}
export async function writeProgress(owner,revision,payload){return progressRequest(owner,signal=>client.rpc('save_web_learning_progress',{owner_id:owner,expected_revision:revision,next_payload:payload}).abortSignal(signal));}
export async function parcoursCertificate(owner,claim){return progressRequest(owner,signal=>client.rpc('rm_parcours_certificate',{claim}).abortSignal(signal));}
export async function parcoursCertificateName(owner,proposedName=null){
 const result=await progressRequest(owner,signal=>client.rpc('rm_parcours_certificate_name',{proposed_name:proposedName}).abortSignal(signal));
 return result?.certificate_name ?? null;
}
export async function syncParcours(owner,revision,candidate,preserve){return progressRequest(owner,signal=>client.rpc('rm_sync_parcours_progress',{known_revision:revision,candidate_state:candidate,preserve_state:preserve}).abortSignal(signal));}
export async function getGraphic(path,download=null){const {data,error}=await client.storage.from('web-learning-assets').createSignedUrl(path,120,download?{download}:undefined);if(error)throw error;return data.signedUrl;}
export async function redeem(code){const {data,error}=await requestDeadline(signal=>client.rpc('redeem_web_code',{code}).abortSignal(signal));if(error)throw error;return data;}
export function deleteAccount(confirmation,appleRequest){
 if(confirmation!=='KONTO LÖSCHEN')return Promise.reject(Error('confirmation_required'));
 // Start Apple's popup in the original click event, before any asynchronous work.
 const proof=appleRequest?appleRequest.start().then(value=>({value}),error=>({error})):null;
 return (async()=>{
  const owner=await currentUser();if(!owner)throw Error('authentication_required');
  const usesApple=owner.identities?.some(identity=>identity.provider==='apple');
  if(usesApple){
   if(!proof)throw Error('apple_reauthentication_required');
   const result=await proof;if(result.error)throw result.error;const identity=result.value;
   const {data,error}=await client.functions.invoke('delete-account',{body:{identity_token:identity.identityToken,nonce:identity.nonce,authorization_code:identity.authorizationCode}});
   if(error)throw error;if(data?.deleted!==true)throw Error('account_deletion_failed');
  }else{
   if(proof)throw Error('account_changed');
   const {data,error}=await client.rpc('delete_own_web_account',{confirmation});
   if(error)throw error;if(!data)throw Error('account_deletion_failed');
  }
  try{localStorage.removeItem('rm-web-practice-v1:'+owner.id);localStorage.removeItem('rm-web-learning-v1:'+owner.id);
    for(const suffix of ['', '.sync', '.parallel'])localStorage.removeItem('rm.mtr-parcours.v1.'+owner.id+suffix);}catch{}
  await client.auth.signOut({scope:'local'});
 })();
}
export async function emailLogin(email){if(!config.emailEnabled)throw Error('Der E-Mail-Versand wird noch eingerichtet.');const {error}=await client.auth.signInWithOtp({email,options:{emailRedirectTo:new URL('./index.html',location.href).href}});if(error)throw error;}
export async function verifyEmailCode(email,token){const {error}=await client.auth.verifyOtp({email,token,type:'email'});if(error)throw error;}
export async function googleLogin(){if(!config.googleEnabled)throw Error('Google-Anmeldung wird noch eingerichtet.');return startGoogleLogin(client,new URL('./index.html',location.href).href);}

export async function getSlides(){const {data,error}=await client.from("web_content").select("payload").eq("scope","slides").order("id");if(error)throw error;return (data??[]).map(r=>r.payload).sort((a,b)=>Number(a.id)-Number(b.id));}

export async function passwordLogin(email,password){const {error}=await client.auth.signInWithPassword({email,password});if(error)throw error;}
export function setPassword(owner,password,options){return saveAccountPassword(client,owner,password,options);}
export function requestPasswordConfirmation(owner){return confirmPassword(client,owner);}
