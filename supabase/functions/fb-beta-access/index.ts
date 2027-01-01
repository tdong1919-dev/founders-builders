import {createApprovalSender,createBetaHandler} from './handler.mjs';
import nodemailer from 'npm:nodemailer@11.4.1';
import {createMailer,REPLY_TO} from './emails.mjs';
import {createGmail} from './gmail.mjs';
const url=Deno.env.get('SUPABASE_URL')||'';
if(url!=='https://ijvokvffhcvakaultzfk.supabase.co')throw Error('Wrong project');
const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if(!key)throw Error('Runtime credential missing');
const encoder=new TextEncoder(),signingKey=await crypto.subtle.importKey('raw',encoder.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
async function call(name:string,body:Record<string,unknown>={}){const response=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,...(key.startsWith('ey')?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('Request storage unavailable');return response.json();}
async function rpc(name:string,body:Record<string,unknown>){const outcome=await call(name,body);if(!['received','approved','pitch','none','limited','applied','applied_quiet','closed'].includes(outcome))throw Error('Unexpected storage answer');return outcome;}
// The same Gmail account as sign-in emails. Function secrets are shared across this project.
const mailer=createMailer({gmail:createGmail({createTransport:nodemailer.createTransport,address:REPLY_TO,password:Deno.env.get('FB_GMAIL_APP_PASSWORD')||Deno.env.get('Facebook_gmail_app_password'),timeout:8000}),ownerAddress:Deno.env.get('FB_OWNER_ALERT_TO'),replyAlso:Deno.env.get('FB_REPLY_ALSO_TO')});
const handler=createBetaHandler({
 networkHash:async request=>{const network=(request.headers.get('x-forwarded-for')||'unknown').split(',').at(-1)?.trim().slice(0,200)||'unknown';const digest=await crypto.subtle.sign('HMAC',signingKey,encoder.encode('fb-beta-v1:'+network));return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');},
 save:({email,role,need,networkHash})=>rpc('fb_request_to_join',{p_email:email,p_role:role,p_need:need,p_network_hash:networkHash}),
 savePitch:({email,networkHash})=>rpc('fb_request_pitch_updates',{p_email:email,p_network_hash:networkHash}),
 apply:a=>rpc('fb_apply_to_pitch',{p_email:a.email,p_name:a.name,p_idea_name:a.ideaName,p_idea:a.idea,p_problem:a.problem,p_stage:a.stage,p_attend:a.attend,p_link:a.link,p_network_hash:a.networkHash}),
 sendApprovals:createApprovalSender({authorize:token=>call('fb_notification_dispatch_authorized',{p_token:token}),claim:()=>call('fb_claim_approval_emails'),markSent:id=>call('fb_approval_email_sent',{p_id:id}),sendMail:mailer.sendMail}),
 ...mailer
});
Deno.serve(handler);
