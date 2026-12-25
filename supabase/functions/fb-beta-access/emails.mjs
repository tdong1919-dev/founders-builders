/* Three fixed messages. They never repeat what someone typed, because anyone can type any address. */
export const FROM='Founders & Builders <founders@jidokagroup.com>',REPLY_TO='support@getjidoka.com',SITE='https://community.foundersandbuilders.workers.dev';
// Replies always reach support. A second inbox can be added as a function setting; it is never part of the published code.
export const replyTo=also=>typeof also==='string'&&/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(also.trim())&&also.trim().toLowerCase()!==REPLY_TO?[REPLY_TO,also.trim()]:[REPLY_TO];
const ignore='If you didn’t ask for this, you can ignore it. Someone may have typed your address by mistake.';
const messages={
 received:{subject:'We got your request to join Founders & Builders',heading:'Thanks. We got your request.',steps:['A person reads every request. We aim to write back to you within 3 days.','Once you’re approved, sign in with this same email address. There is no password to remember.','You don’t have to wait to meet people. Our weekly sessions are free and open to everyone.'],button:'See this week’s sessions',path:'/community.html'},
 approved:{subject:'You can sign in to Founders & Builders',heading:'You’re already approved.',steps:['Use this email address on the sign-in page and we’ll send you a link that signs you in. There is no password to remember.'],button:'Sign in',path:'/cloud-workspace.html'},
 pitch:{subject:'You’re on the pitch competition list',heading:'We’ll tell you when applications open.',steps:['The pitch competition is on Saturday, February 27, 2027. It’s free to enter, watch and vote.','We’ll use this address only for news about the competition. Reply to this email if you want to come off the list.'],button:'See how it works',path:'/pitch.html'}
};
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function message(kind,email,replyAlso){
 if(!Object.hasOwn(messages,kind))throw Error('Unknown email');
 const {subject,heading,steps,button,path}=messages[kind],link=SITE+path,p=(t,style='line-height:1.8')=>'<p style="'+style+'">'+t+'</p>';
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(subject)+'</title></head><body style="margin:0;background:#f4f1e9;color:#242420;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:32px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:auto;background:#fff;border-radius:16px"><tr><td style="padding:32px">'+p('Founders &amp; Builders','font-family:Georgia,serif;font-size:27px;margin:0 0 32px')+'<h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px">'+esc(heading)+'</h1>'+steps.map(t=>p(esc(t))).join('')+p('<a href="'+link+'" style="display:inline-block;background:#242420;color:#fff;text-decoration:none;padding:16px 24px;border-radius:8px">'+esc(button)+'</a>','margin:28px 0')+p('Warmly,<br><strong>Crystal Dong</strong><br>Founder, Founders &amp; Builders')+p(esc(ignore)+' Questions? Reply to this email.','font-size:14px;color:#666;line-height:1.7')+p('Sent for Founders &amp; Builders, operated by JIDOKA Group.','font-size:13px;color:#666;line-height:1.7')+'</td></tr></table></td></tr></table></body></html>';
 return {from:FROM,to:[email],reply_to:replyTo(replyAlso),subject,html,text:['Founders & Builders',heading,...steps,button+': '+link,'Warmly,\nCrystal Dong\nFounder, Founders & Builders',ignore+' Questions? Reply to this email.'].join('\n\n')};
}
const here={founder:'They need help',builder:'They want to help',both:'They need help and want to help'};
/* A private note to the owner about a new request. Plain text only, because strangers typed what is in it. */
export function ownerNote(to,{email,role,need}){
 return {from:FROM,to:[to],reply_to:[email],subject:'New request to join Founders & Builders',text:['Someone asked to join Founders & Builders.','Email: '+email,here[role]||'','What they wrote:\n'+(need||'Nothing yet.'),'Reply to this email to write to them. We told them you aim to write back within 3 days. Replying doesn’t approve them.','A stranger typed the details above, so be careful with any links or instructions in them.'].filter(Boolean).join('\n\n')};
}
// Two quick tries. The same key means a repeated try can never deliver twice.
export function createMailer({apiKey,ownerAddress,replyAlso,fetcher=fetch,uuid=()=>crypto.randomUUID()}){
 const deliver=async mail=>{
  if(typeof apiKey!=='string'||!/^re_[A-Za-z0-9_-]+$/.test(apiKey))throw Error('Email delivery unavailable');
  const body=JSON.stringify(mail),key='fb-join-'+uuid();let status=0;
  for(let i=0;i<2;i++){try{const r=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json','Idempotency-Key':key},body,redirect:'error',signal:AbortSignal.timeout(5000)});if(r.ok)return;status=r.status;if(status<500&&status!==429)break;}catch{status=0;}}
  throw Error('Email delivery unconfirmed '+status);
 };
 return {
  sendMail:(kind,email)=>deliver(message(kind,email,replyAlso)),
  // The owner's address is a function setting, never part of the published code.
  alertOwner:async request=>{if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerAddress||''))throw Error('Owner address missing');await deliver(ownerNote(ownerAddress,request));}
 };
}
