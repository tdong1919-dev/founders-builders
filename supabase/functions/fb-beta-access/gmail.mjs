/* Sends email through the Founders & Builders Gmail account. Supabase blocks ports 25 and 587, so this uses 465.
   fb-auth-email and fb-beta-access are released separately, so each has an identical copy. */
const safe=s=>/^(?:E[A-Z]+|CONN|AUTH|\d{3})$/.test(String(s??''))?String(s):'';
export function createGmail({createTransport,address,password,timeout=4200}){
 // Google shows app passwords as four groups, so spaces are allowed.
 const pass=typeof password==='string'?password.replace(/\s/g,''):'',ready=/^[a-z]{16}$/i.test(pass)&&/^[^\s@]+@[^\s@]+$/.test(address||'');
 const attempt=async(mail,key)=>{
  const transport=createTransport({host:'smtp.gmail.com',port:465,secure:true,auth:{user:address,pass},connectionTimeout:timeout,greetingTimeout:timeout,socketTimeout:timeout,disableFileAccess:true,disableUrlAccess:true});
  let timer;
  try{await Promise.race([transport.sendMail({from:mail.from,to:mail.to,replyTo:mail.reply_to,subject:mail.subject,text:mail.text,...(mail.html?{html:mail.html}:{}),...(mail.headers?{headers:mail.headers}:{}),messageId:'<'+key+'@'+address.split('@')[1]+'>'}),new Promise((_,stop)=>{timer=setTimeout(()=>stop(Object.assign(Error('Timed out'),{code:'ETIMEDOUT'})),timeout);})]);}
  finally{clearTimeout(timer);transport.close();}
 };
 return {ready,async send(mail,key){
  if(!ready)throw Error('Email delivery unavailable');
  // The key becomes the Message-ID. Gmail has no "send once" promise, so only a connection that never opened is tried again.
  for(let i=0;;i++)try{return await attempt(mail,key);}catch(e){if(i===0&&e?.command==='CONN'&&e.code!=='ETIMEDOUT')continue;throw Error(['Email delivery unconfirmed',safe(e?.code),safe(e?.responseCode)].filter(Boolean).join(' '));}
 }};
}
