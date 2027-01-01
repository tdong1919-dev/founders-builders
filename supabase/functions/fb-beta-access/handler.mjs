// The earlier address stays allowed until it is retired.
export const origins=['https://community.foundersandbuilders.workers.dev','https://founders-builders-ux-review.hello978822.chatgpt.site'];
const RECEIVED='We have it. Look for our confirmation email in the next few minutes. It sometimes lands in spam. Your request is saved either way.';
// Line breaks are fine in a description of what someone needs. Other control characters are not.
const LIMITS={name:100,ideaName:100,idea:300,problem:600},STAGES=['idea','building','customers'],ATTEND=['dc','online'];
const webLink=v=>{try{const u=new URL(/^https?:\/\//i.test(v)?v:'https://'+v);return ['http:','https:'].includes(u.protocol)&&u.hostname.includes('.')&&!u.username&&!u.password&&u.href.length<=300?u.href:null;}catch{return null;}};
const plain=v=>v.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,' ').trim();
/* Reads one pitch application. Returns {error} in plain words, or the clean answers. */
export function readApplication(data){
 const out={};
 for(const [field,max] of Object.entries(LIMITS)){const v=typeof data[field]==='string'?plain(data[field]):'';if(!v)return {error:'Please answer every question. Only the link is optional.'};if(v.length>max)return {error:'One of your answers is too long. Please shorten it.'};out[field]=field==='idea'||field==='problem'?v:v.replace(/\s+/g,' ');}
 if(!STAGES.includes(data.stage)||!ATTEND.includes(data.attend))return {error:'Choose how far along you are and how you’ll pitch.'};
 if(data.link!==undefined&&typeof data.link!=='string')return {error:'Check the link, or leave it empty.'};
 const link=data.link?.trim()?webLink(data.link.trim()):'';if(link===null)return {error:'Check the link, or leave it empty.'};
 return {answers:{...out,stage:data.stage,attend:data.attend,link:link||null}};
}
export function createBetaHandler({save,savePitch,apply=async()=>'closed',sendApprovals,sendMail=async()=>{},alertOwner=async()=>{},alertApplication=async()=>{},networkHash}){
 return async request=>{
  // Called by our own schedule with a secret, never by a browser. It answers with counts only.
  if(sendApprovals&&new URL(request.url).pathname.endsWith('/approvals'))return sendApprovals(request);
  const from=request.headers.get('Origin'),headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(origins.includes(from)?{'Access-Control-Allow-Origin':from,Vary:'Origin'}:{})},reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
  if(from&&!origins.includes(from))return reply({message:'Request origin not allowed.'},403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type'}});
  if(request.method!=='POST')return reply({message:'Use the form on our website.'},405);
  if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return reply({message:'Invalid request.'},415);
  try{let text='',bytes=0;const reader=request.body?.getReader();if(!reader)return reply({message:'Enter your email.'},400);const decoder=new TextDecoder();while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>8192){await reader.cancel();return reply({message:'Request too large.'},413);}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();let data;try{data=JSON.parse(text);}catch{return reply({message:'Invalid request.'},400);}
   const pitch=data?.list==='pitch',applying=data?.list==='pitch-application',fields=applying?['email','list','consent','name','ideaName','idea','problem','stage','attend','link']:pitch?['email','list','consent']:['email','role','consent','need'];
   if(!data||Array.isArray(data)||Object.keys(data).some(k=>!fields.includes(k)))return reply({message:'Use only the fields in the form.'},400);
   const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
   if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||data.consent!==true||!pitch&&!applying&&!['founder','builder','both'].includes(data.role))return reply({message:applying?'Enter a valid email and tick the box.':pitch?'Enter a valid email.':'Enter a valid email, choose what brings you here, and tick the box.'},400);
   if(applying){
    const {answers,error}=readApplication(data);if(error)return reply({message:error},400);
    const outcome=await apply({email,...answers,networkHash:await networkHash(request)});
    if(outcome==='closed')return reply({message:'Applications aren’t open right now, so nothing was saved.'},409);
    if(outcome==='limited')return reply({message:'Nothing was saved. Please try again in an hour.'},429);
    if(outcome!=='applied'&&outcome!=='applied_quiet')throw Error('Unexpected answer');
    if(outcome==='applied')try{await sendMail('applied',email);}catch{console.warn('fb-join-email-unconfirmed',outcome);}
    try{await alertApplication({email,...answers});}catch{console.warn('fb-owner-alert-unconfirmed');}
    return reply({received:true});
   }
   if(data.need!==undefined&&typeof data.need!=='string')return reply({message:'Tell us in words what you need.'},400);
   const need=data.need?plain(data.need):'';if(need.length>600)return reply({message:'Please keep it under 600 characters.'},400);
   const hash=await networkHash(request),outcome=pitch?await savePitch({email,networkHash:hash}):await save({email,role:data.role,need:need||null,networkHash:hash});
   if(outcome==='limited')return reply({message:'We’re getting a lot of requests. Nothing was saved. Please try again in an hour.'},429);
   // The request is saved either way, and the answer never says whether we already know this address.
   if(['received','approved','pitch'].includes(outcome))try{await sendMail(outcome,email);}catch{console.warn('fb-join-email-unconfirmed',outcome);}
   if(outcome==='received')try{await alertOwner({email,role:data.role,need});}catch{console.warn('fb-owner-alert-unconfirmed');}
   return reply({received:true,message:RECEIVED});
  }catch{return reply({message:'Something went wrong on our side and nothing was saved. Please try again later.'},503);}
 };
}
/* Sends "you're approved" emails to people the database says are waiting. One failure never stops the others. */
export function createApprovalSender({authorize,claim,markSent,sendMail}){
 const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 return async request=>{
  if(request.method!=='POST')return reply({message:'Not found.'},404);
  try{
   const token=request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
   if(!token||await authorize(token)!==true)return reply({message:'Not allowed.'},401);
   let sent=0,failed=0;
   for(const {id,email} of await claim()){try{await sendMail('welcome',email,'fb-approved-'+id);await markSent(id);sent++;}catch{failed++;console.warn('fb-approval-email-unconfirmed');}}
   return reply({sent,failed});
  }catch{return reply({message:'Try again later.'},503);}
 };
}
