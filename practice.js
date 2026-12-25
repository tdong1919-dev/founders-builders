/* A four-screen practice run. Everything stays in this page: no account, no requests, no storage. */
(function(root){'use strict';
 const start=()=>({step:0,need:'',kind:'',pay:'help',offer:''});
 function missing(state){
  if(!state.need.trim())return 'Type what you need help with first. Anything works.';
  if(!state.kind.trim())return 'Pick a kind of help.';
  if(!state.offer.trim())return state.pay==='money'?'Say how much you’d pay.':'Say what you’d do for them.';
  return '';
 }
 function create(document,host){
  let state=start();const helpers=root.FBGuidedForms;
  const n=(tag,text,className)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;};
  const button=(label,action,secondary)=>{const b=n('button',label,secondary?'btn btn--secondary':'btn');b.type='button';b.addEventListener('click',action);return b;};
  function field(form,label,type,value,placeholder,onInput){const wrap=n('label',label,'shared-label'),input=n(type,undefined,'shared-input');input.value=value;input.maxLength=300;if(placeholder)input.placeholder=placeholder;input.addEventListener('input',()=>onInput(input.value));wrap.append(input);form.append(wrap);return input;}
  function facts(rows){const dl=n('dl',undefined,'practice-facts');for(const [k,v] of rows)dl.append(n('dt',k),n('dd',v));return dl;}
  const inReturn=()=>state.pay==='money'?'Paid: '+state.offer:state.offer;
  function go(step){state.step=step;draw();host.querySelector('h2')?.focus({preventScroll:true});host.scrollIntoView({block:'start'});}
  const screens=[
   ()=>{
    const form=n('form'),status=n('p','','practice-status');status.setAttribute('role','alert');
    field(form,'What do you need help with?','textarea',state.need,'For example: a page where customers can order a cake',v=>state.need=v);
    const kind=field(form,'What kind of help is it?','input',state.kind,'Tap any that fit, or type your own',v=>state.kind=v);helpers?.tagPicker(kind,{document});
    const wrap=n('label','What will you give in return?','shared-label'),pay=n('select',undefined,'shared-input');for(const [value,text] of [['help','I’ll help them back'],['money','I’ll pay']]){const o=n('option',text);o.value=value;pay.append(o);}pay.value=state.pay;wrap.append(pay);form.append(wrap);
    const offerLabel=n('span'),offerWrap=n('label',undefined,'shared-label'),offer=n('input',undefined,'shared-input');offer.value=state.offer;offer.maxLength=300;offer.addEventListener('input',()=>state.offer=offer.value);offerWrap.append(offerLabel,offer);form.append(offerWrap);
    const sync=()=>{offerLabel.textContent=state.pay==='money'?'How much in total?':'What will you do for them?';offer.placeholder=state.pay==='money'?'For example: $150':'For example: an hour helping with their bookkeeping';};pay.addEventListener('change',()=>{state.pay=pay.value;sync();});sync();
    const next=n('button','Check it before sharing','btn');next.type='submit';form.append(status,next);
    form.addEventListener('submit',event=>{event.preventDefault();const problem=missing(state);if(problem)status.textContent=problem;else go(1);});
    return ['Ask for help','Three questions. Type anything you like.',form];
   },
   ()=>['Check it','This is what other members would see. You can always go back and change it.',facts([['What you need',state.need],['Kind of help',state.kind],['In return',inReturn()]]),button('Share it',()=>go(2)),button('Go back and change it',()=>go(0),true)],
   ()=>['Needs you','Everything waiting for you shows up in one list, like this.',facts([['Alex wants to help','“Hi! I’ve done this before and I’m free Thursday evening. Does that work?”'],['You’d both agree to',state.need],['In return',inReturn()]]),button('Say yes to Alex',()=>go(3))],
   ()=>['Needs you','It’s Friday. Alex says it’s done.',facts([['Alex’s note','“All finished. Have a look and tell me if anything’s off.”']]),button('Looks good, thank Alex',()=>go(4))],
   ()=>{const join=n('a','Join free','btn');join.href='beta-access.html?role=founder';return ['That’s all there is to it.','You asked, you agreed, you got help. On the real site you’d also keep your side: '+inReturn()+'.',join,button('Start again',()=>{state=start();go(0);},true)];}
  ];
  function draw(){
   const [title,intro,...rest]=screens[state.step]();const heading=n('h2',title);heading.tabIndex=-1;
   host.replaceChildren(...(state.step<4?[n('p','Step '+(state.step+1)+' of 4','practice-step')]:[]),heading,n('p',intro),...rest);
  }
  draw();return {state:()=>({...state})};
 }
 const api={create,missing,start};if(typeof module==='object'&&module.exports){module.exports=api;return;}
 const host=root.document.getElementById('practice');if(host)create(root.document,host);
})(typeof window==='undefined'?{}:window);
