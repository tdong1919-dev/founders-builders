// The earlier address stays allowed until it is retired.
export const origins=['https://community.foundersandbuilders.workers.dev','https://founders-builders-ux-review.hello978822.chatgpt.site'];
const RECEIVED='We have it. Look for our confirmation email in the next few minutes. It sometimes lands in spam. Your request is saved either way.';
// Line breaks are fine in a description of what someone needs. Other control characters are not.
const plain=v=>v.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,' ').trim();
export function createBetaHandler({save,savePitch,sendMail=async()=>{},alertOwner=async()=>{},networkHash}){
 return async request=>{const from=request.headers.get('Origin'),headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(origins.includes(from)?{'Access-Control-Allow-Origin':from,Vary:'Origin'}:{})},reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
  if(from&&!origins.includes(from))return reply({message:'Request origin not allowed.'},403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type'}});
  if(request.method!=='POST')return reply({message:'Use the form on our website.'},405);
  if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return reply({message:'Invalid request.'},415);
  try{let text='',bytes=0;const reader=request.body?.getReader();if(!reader)return reply({message:'Enter your email.'},400);const decoder=new TextDecoder();while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>4096){await reader.cancel();return reply({message:'Request too large.'},413);}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();let data;try{data=JSON.parse(text);}catch{return reply({message:'Invalid request.'},400);}
   const pitch=data?.list==='pitch',fields=pitch?['email','list','consent']:['email','role','consent','need'];
   if(!data||Array.isArray(data)||Object.keys(data).some(k=>!fields.includes(k)))return reply({message:'Use only the fields in the form.'},400);
   const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
   if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||data.consent!==true||!pitch&&!['founder','builder','both'].includes(data.role))return reply({message:pitch?'Enter a valid email.':'Enter a valid email, choose what brings you here, and tick the box.'},400);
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
