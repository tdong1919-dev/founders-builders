import {createBetaHandler} from './handler.mjs';
import {createMailer} from './emails.mjs';
const url=Deno.env.get('SUPABASE_URL')||'';
if(url!=='https://ijvokvffhcvakaultzfk.supabase.co')throw Error('Wrong project');
const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if(!key)throw Error('Runtime credential missing');
const encoder=new TextEncoder(),signingKey=await crypto.subtle.importKey('raw',encoder.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
async function rpc(name:string,body:Record<string,unknown>){const response=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,...(key.startsWith('ey')?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('Request storage unavailable');const outcome=await response.json();if(!['received','approved','pitch','none','limited'].includes(outcome))throw Error('Unexpected storage answer');return outcome;}
// The same Resend key as sign-in emails. Function secrets are shared across this project.
const mailer=createMailer({apiKey:Deno.env.get('Founders & Builders Auth Hook')||Deno.env.get('FB_AUTH_RESEND_API_KEY'),ownerAddress:Deno.env.get('FB_OWNER_ALERT_TO'),replyAlso:Deno.env.get('FB_REPLY_ALSO_TO')});
const handler=createBetaHandler({
 networkHash:async request=>{const network=(request.headers.get('x-forwarded-for')||'unknown').split(',').at(-1)?.trim().slice(0,200)||'unknown';const digest=await crypto.subtle.sign('HMAC',signingKey,encoder.encode('fb-beta-v1:'+network));return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');},
 save:({email,role,need,networkHash})=>rpc('fb_request_to_join',{p_email:email,p_role:role,p_need:need,p_network_hash:networkHash}),
 savePitch:({email,networkHash})=>rpc('fb_request_pitch_updates',{p_email:email,p_network_hash:networkHash}),
 ...mailer
});
Deno.serve(handler);
