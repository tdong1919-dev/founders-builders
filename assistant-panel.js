/* What a member's assistant has prepared, and which assistants are connected. */
(function(root){'use strict';
 const levels=[['look','Look only'],['ask','Ask me first'],['send','Send messages and offers for me']],statuses={approved:'You approved this',declined:'You declined this',sent:'Sent by your assistant',cancelled:'Cancelled when you disconnected',expired:'Expired after 14 days'};
 const labels={acceptance:'Done means',outside:'Not included',minutes:'Estimated minutes',support:'How you’ll help',compensation:'Type of exchange',compensationDetails:'What they receive',paymentAmount:'Amount',paymentCurrency:'Currency',paymentTiming:'Payment due',exchangeExplanation:'The exchange',ownership:'Who owns the work',feedbackTiming:'Feedback',credit:'Credit',skills:'Skills'};
 function create({document,run,execute}){
  const waiting=document.getElementById('assistantApprovals'),connected=document.getElementById('assistantConnections');
  const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  const button=(text,action,secondary)=>{const b=node('button',text);b.type='button';b.className=secondary?'btn btn--secondary':'btn';b.addEventListener('click',()=>run(action));return b;};
  function clear(){for(const host of [waiting,connected])if(host){host.replaceChildren();host.hidden=true;}}
  function item(r){const row=node('article');row.className='network-match';row.append(node('h3',r.title),node('p',r.text));if(r.details.length){const list=node('dl');for(const [k,v] of r.details)list.append(node('dt',labels[k]||k),node('dd',k==='compensation'?({paid:'Paid',nonmonetary:'Exchange without money',both:'Paid, plus an exchange'}[v]||v):v));row.append(list);}return row;}
  function render(records){
   clear();const data=records?.assistants;if(!data||!waiting||!connected)return;
   const open=data.requests.filter(r=>r.status==='waiting'),done=data.requests.filter(r=>r.status!=='waiting').slice(0,10);
   if(open.length){
    waiting.hidden=false;waiting.append(node('h2',open.length===1?'Your assistant needs your OK':'Your assistant needs your OK on '+open.length+' things'),node('p','Nothing here has been sent. Read the exact words, then decide.'));
    for(const r of open){const row=item(r),choices=node('div');choices.className='contribution-actions';choices.append(button(r.details.length?'Save this draft':'Send this',()=>execute('decideAssistantRequest',{requestId:r.id,approve:true})),button('No, thanks',()=>execute('decideAssistantRequest',{requestId:r.id,approve:false}),true));row.append(node('p','Prepared by '+r.name),choices);waiting.append(row);}
   }
   connected.hidden=false;connected.append(node('h2','Your assistants'));
   if(!data.connections.length)connected.append(node('p','No assistant is connected. ChatGPT, Claude, Gemini and Grok can help you find people and prepare messages.'));
   for(const c of data.connections){
    const row=node('article'),label=node('label','What it may do'),choice=node('select');row.className='network-match';choice.className='shared-input';for(const [value,text] of levels){const o=node('option',text);o.value=value;choice.append(o);}choice.value=c.level;label.className='shared-label';label.append(choice);
    const save=button('Save',()=>execute('setAssistantLevel',{connectionId:c.id,level:choice.value}),true),end=button('Disconnect',()=>execute('disconnectAssistant',{connectionId:c.id}),true);end.setAttribute('aria-label','Disconnect '+c.name);save.setAttribute('aria-label','Save what '+c.name+' may do');
    const actions=node('div');actions.className='contribution-actions';actions.append(save,end);row.append(node('h3',c.name),node('p',c.lastUsedAt?'Last used '+new Date(c.lastUsedAt).toLocaleString():'Connected, not used yet'),label,actions);connected.append(row);
   }
   const add=node('a',data.connections.length?'Connect another assistant':'Connect an assistant');add.href='connect-agent.html';connected.append(add);
   if(done.length){const history=node('details');history.append(node('summary','What your assistants have done'));for(const r of done){const row=item(r);row.append(node('p',r.name+' · '+(statuses[r.status]||r.status)+' · '+new Date(r.at).toLocaleString()));history.append(row);}connected.append(history);}
  }
  return {render,clear};
 }
 const api={create};if(typeof module==='object'&&module.exports)module.exports=api;else root.FBAssistantPanel=api;
})(typeof window==='undefined'?globalThis:window);
