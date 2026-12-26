/* Adds what members have made public to the feed, and turns the join question into big buttons. Reads public cards only. */
(function(root){'use strict';
 const PAY={paid:'Paid',nonmonetary:'Swap',both:'Paid and swap',unpaid:'Volunteer'};
 const safeId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v),words=(v,max)=>typeof v==='string'&&v.trim()?v.trim().slice(0,max):'';
 const time=n=>!Number.isFinite(n)||n<=0?'':n<60?n+' min':n%60?Math.floor(n/60)+' hr '+n%60+' min':n===60?'1 hour':n/60+' hours';
 const initials=name=>words(name,120).split(/\s+/).filter(w=>/^[\p{L}\p{N}]/u.test(w)).slice(0,2).map(w=>[...w][0].toUpperCase()).join('')||'?';
 const hue=text=>[...String(text)].reduce((sum,c)=>sum+c.codePointAt(0),0)%6;
 function pay(card){const {paymentAmount:amount,paymentCurrency:currency}=card.exchange||{};return ['paid','both'].includes(card.compensation)&&/^\d+(\.\d+)?$/.test(amount||'')?(currency==='USD'||!currency?'$':currency+' ')+amount.replace(/\.00$/,''):PAY[card.compensation]||'';}
 const api={time,initials,hue,pay};if(typeof module==='object'&&module.exports){module.exports=api;return;}
 const d=root.document;
 const make=(tag,className,text)=>{const el=d.createElement(tag);if(className)el.className=className;if(text)el.textContent=text;return el;};
 function icon(name){const ns='http://www.w3.org/2000/svg',svg=d.createElementNS(ns,'svg'),use=d.createElementNS(ns,'use');svg.setAttribute('class','ico ico--s');svg.setAttribute('aria-hidden','true');use.setAttribute('href','/assets/feed/icons.svg#'+name);svg.append(use);return svg;}
 function link(className,text,href){const a=make('a',className,text);a.href=href;return a;}
 function tag(name,text){const el=make('span','chip-tag');el.append(icon(name),text);return el;}
 function post({name,id,sub,title,href,tags,action}){
  const card=make('article','post'),body=make('div','post__body'),who=make('div','who'),face=make('span','face hue-'+hue(id),initials(name)),by=make('div'),h=make('h2'),chips=make('div','chips'),acts=make('div','post__acts');
  face.setAttribute('aria-hidden','true');by.append(make('b','',name),make('span','',sub));who.append(face,by);h.append(link('',title,href));chips.append(...tags);body.append(who,h,chips);acts.append(link('btn',action,href));card.append(body,acts);return card;
 }
 async function load(kind){
  const {url,publishableKey}=root.FB_CLOUD_CONFIG,r=await fetch(url+'/functions/v1/fb-collaboration',{method:'POST',headers:{'Content-Type':'application/json',apikey:publishableKey},body:JSON.stringify({operation:'discoverPublic',params:{kind,limit:5,offset:0}}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error();const items=(await r.json())?.data?.items;return Array.isArray(items)?items.filter(c=>safeId(c?.id)):[];
 }
 async function fill(host,kind,draw){try{const cards=(await load(kind)).map(draw).filter(Boolean);if(cards.length){host.replaceChildren(...cards);host.hidden=false;}}catch{/* The rest of the feed stays as it is. */}}
 const requests=d.getElementById('feedRequests'),people=d.getElementById('feedPeople');
 if(requests&&root.FB_CLOUD_CONFIG){
  fill(requests,'opportunities',c=>words(c.title,120)&&post({name:words(c.founderName,120)||'A member',id:c.founderProfileId||c.id,sub:words(c.projectTitle,120)||'Needs help',title:words(c.title,120),href:'/opportunities/'+c.id,tags:[pay(c)&&tag(c.compensation==='nonmonetary'?'swap':'money',pay(c)),time(c.minutes)&&tag('clock',time(c.minutes))].filter(Boolean),action:'I can help'}));
  fill(people,'people',c=>words(c.name,120)&&post({name:words(c.name,120),id:c.id,sub:'Member',title:words(c.bio,140)||words(c.goal,140)||'Say hello',href:'/people/'+c.id,tags:(Array.isArray(c.skills)?c.skills:[]).slice(0,3).map(s=>tag('star',words(s,40))),action:'See profile'}));
 }
 // The plain list keeps working without scripts. With them, each answer is one big button.
 const role=d.getElementById('betaRole'),label=role?.closest('[data-pick]');
 if(label){
  const set=make('fieldset','pick'),picture={founder:['hand','I need help'],builder:['star','I can help'],both:['swap','A bit of both']};set.append(make('legend','','What brings you here?'));
  for(const option of [...role.options].filter(o=>o.value)){
   const wrap=make('label'),radio=make('input'),square=make('span','sq sq--s'+({builder:' sq--gold',both:' sq--green'}[option.value]||''));radio.type='radio';radio.name='brings';radio.value=option.value;radio.required=true;radio.checked=role.value===option.value;
   radio.addEventListener('change',()=>{role.value=radio.value;role.dispatchEvent(new Event('change'));});
   const pic=icon(picture[option.value][0]);pic.setAttribute('class','ico');square.append(pic);wrap.append(radio,square,make('span','',picture[option.value][1]));set.append(wrap);
  }
  role.required=false;label.hidden=true;label.before(set);
 }
})(typeof window==='object'?window:globalThis);
