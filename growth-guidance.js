/* Local guidance from already authorized records. No AI service, requests, storage or automatic writes. */
(function(root){'use strict';
 const validText=v=>typeof v==='string'&&v.trim().length>0;
 const short=(v,max=160)=>String(v||'').length>max?String(v).slice(0,max-1)+'…':String(v||'');
 const dated=(v,now)=>Number.isFinite(v)&&v>0&&v<=now;
 function founderPlan(records,userId,projectId,kind='learn'){
  const p=(records.projects||[]).find(p=>p.id===projectId&&p.ownerId===userId);if(!userId||!p)return null;
  const templates={learn:{title:'Explore the next milestone',deliverable:'Summarize three questions or observations that could help with: ',acceptance:'Three numbered observations, each with an example and one suggested next step.'},test:{title:'Review one part of the experience',deliverable:'Review one screen or workflow relevant to: ',acceptance:'Three specific findings, with an example and a suggested improvement for each.'},build:{title:'Give constructive feedback',deliverable:'Give three constructive suggestions for: ',acceptance:'Three specific observations, each with an example and a practical suggestion.'}};
  const t=templates[kind];if(!t)return null;
  return {projectId:p.id,projectVersion:p.version,milestone:validText(p.outcome)?p.outcome:null,overview:p.overview,kind,draft:{title:t.title,deliverable:t.deliverable+short(p.outcome),acceptance:t.acceptance,outside:'No production changes, customer contact, or private customer data.'},scope:'An editable starting point based on your saved milestone, not a feasibility assessment. Choose time, support, skills, compensation, ownership and sharing yourself.'};
 }
 function participantReviews(records,c,userId){return (records.reviews||[]).filter(r=>r.contributionId===c.id&&r.recipientId===userId&&r.authorId===(c.founderId===userId?c.builderId:c.founderId)&&r.visibility==='participants'&&validText(r.improve));}
 function experienceSummary(records,userId,now=Date.now()){
  const closed=(records.contributions||[]).filter(c=>userId&&c.builderId===userId&&c.stage==='closed'),complete=closed.filter(c=>validText(c.delivery?.notes));
  const tasks=new Map((records.tasks||[]).map(t=>[t.id,t]));
  const items=complete.slice().sort((a,b)=>(dated(b.lastActivityAt,now)?b.lastActivityAt:0)-(dated(a.lastActivityAt,now)?a.lastActivityAt:0)).map(c=>{
   const t=tasks.get(c.taskId),tags=Array.isArray(t?.skills)?t.skills.filter(s=>validText(s)&&s.length<=40):[],reviews=participantReviews(records,c,userId);
   const approved=c.portfolioAllowed===true&&validText(c.feedback?.creditText),recorded=approved&&c.creditRecorded===true;
   return {id:c.id,taskId:c.taskId,title:t?.title||'Completed contribution',available:tasks.has(c.taskId),work:c.delivery.notes,taskTags:[...new Set(tags)],feedback:validText(c.feedback?.notes)?c.feedback.notes:null,reviews:reviews.map(r=>({worked:validText(r.worked)?r.worked:null,improve:r.improve})),credit:{status:recorded?'approved_recorded':approved?'approved_not_recorded':'not_approved',text:recorded?c.feedback.creditText:null},lastActivityAt:dated(c.lastActivityAt,now)?c.lastActivityAt:null};
  });
  return {completed:items.length,missingWork:closed.length-complete.length,approvedCredits:items.filter(i=>i.credit.status==='approved_recorded').length,tags:[...new Set(items.flatMap(i=>i.taskTags))],items,scope:'Your recorded work only. Task tags describe the current task, not independently verified skills or proof you practiced every listed skill. Feedback stays private; only separately approved credit can be used for a portfolio. No earnings or payment status is inferred.'};
 }
 function evidenceSuggestions(records,userId,now=Date.now()){
  const mine=(records.contributions||[]).filter(c=>userId&&[c.founderId,c.builderId].includes(userId)),active=mine.filter(c=>['interest','terms','agreed','delivered','feedback'].includes(c.stage)),tasks=new Map((records.tasks||[]).map(t=>[t.id,t])),suggestions=[],seen=new Set();
  const add=s=>{if(suggestions.length>=3||seen.has(s.key))return;seen.add(s.key);suggestions.push(s);};
  const stale=active.filter(c=>dated(c.lastActivityAt,now)&&now-c.lastActivityAt>=7*86400000).sort((a,b)=>a.lastActivityAt-b.lastActivityAt);
  for(const c of stale.filter(c=>tasks.has(c.taskId)).slice(0,1))add({key:'handoff:'+c.id,title:c.stage==='delivered'?(c.founderId===userId?'Tell them how it went':'Ask when they’ll look at your work'):c.stage==='terms'?'Talk through the plan':'Check in with each other',reason:Math.floor((now-c.lastActivityAt)/86400000)+' days since anything changed here. That doesn’t mean anything’s wrong. A short message can help.',evidence:'Saved stage: '+c.stage+' · last recorded update: '+new Date(c.lastActivityAt).toISOString(),taskId:c.taskId,contributionId:c.id});
  const done=mine.filter(c=>c.stage==='closed'&&validText(c.delivery?.notes));
  for(const c of done){if(!tasks.has(c.taskId))continue;const r=participantReviews(records,c,userId)[0];if(r){add({key:'review:'+c.id,title:'Something to try next time',reason:r.improve,evidence:'A participant-private review from the other person in this completed contribution. This is their feedback, not an independent evaluation.',taskId:c.taskId,contributionId:c.id});break;}}
  const needsReview=done.find(c=>tasks.has(c.taskId)&&!(records.reviews||[]).some(r=>r.contributionId===c.id&&r.authorId===userId&&r.recipientId===(c.founderId===userId?c.builderId:c.founderId)&&r.visibility==='participants'));
  if(needsReview)add({key:'reflect:'+needsReview.id,title:'Say how it went',reason:'This one’s finished. Share one thing that worked and one that could be better.',evidence:'Completed contribution with recorded delivery; no participant review from you is present.',taskId:needsReview.taskId,contributionId:needsReview.id});
  for(const t of tasks.values()){if(t.ownerId!==userId||t.paused)continue;const missing=[...(!validText(t.brief?.acceptance)?['how you’ll both know it’s done']:[]),...(!validText(t.brief?.outside)?['what’s not included']:[]),...(!validText(t.brief?.support)?['how you’ll help them']:[]),...(!t.skills?.length?['what kind of help it is']:[])];if(missing.length){add({key:'brief:'+t.id,title:'Make this request clearer',reason:'It doesn’t say: '+missing.join(', ')+'.',evidence:'The current saved project step, not a comparison with other founders.',taskId:t.id});break;}}
  if(!suggestions.length&&done.some(c=>tasks.has(c.taskId))){const c=done.find(c=>tasks.has(c.taskId));add({key:'completed:'+c.id,title:'Look back at finished work',reason:'See what went well and what you’d change next time.',evidence:'A completed contribution with recorded delivery; no success score or causal claim is inferred.',taskId:c.taskId,contributionId:c.id});}
  return {inactiveHandoffs:stale.length,unknownTiming:active.filter(c=>!dated(c.lastActivityAt,now)).length,suggestions:suggestions.map(s=>({...s,taskTitle:tasks.get(s.taskId)?.title||'Contribution'})),scope:'Suggestions use your authorized records only. No ecosystem ranking, automatic outreach, changed agreement or private-data publication.'};
 }
 function ui(document){const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};const button=(text,action)=>{const b=node('button',text);b.type='button';b.className='btn btn--secondary';b.addEventListener('click',action);return b;};return {node,button};}
 function applyDraft({document,draft,projectId}){
  const keys=['title','deliverable','acceptance','outside'],fields=keys.map(k=>({key:k,el:document.getElementById('task_'+k)})),project=document.getElementById('task_project'),publish=document.getElementById('task_public');
  if(!project||!publish||fields.some(f=>!f.el))throw Error('Open the form first.');
  for(const key of keys)if(!validText(draft[key])||draft[key].length>(key==='title'?120:1500))throw Error('That’s too long, or something’s missing.');
  const typed=el=>validText(el.value)&&el.value!==el.defaultValue;if(fields.some(f=>typed(f.el))&&project.value!==projectId)throw Error('You’ve already started writing something else. We left it as it is. Finish it or clear it first.');
  let filled=0;for(const f of fields)if(!typed(f.el)){f.el.value=draft[f.key];filled++;}
  project.value=projectId;if(filled)publish.checked=false;
  return {filled,kept:fields.length-filled};
 }
 function renderFounder({document,parent,records,projectId,userId,isCurrent,onDraft}){
  const plan=founderPlan(records,userId,projectId);if(!plan)return;
  const {node,button}=ui(document),section=node('details'),body=node('div');section.className='growth-guidance';section.append(node('summary','Help me think of a next step'),node('p',plan.milestone?'You want to finish: '+plan.milestone:'Fill in what you want to finish next, and we’ll suggest a small step.'),node('p','Pick one to start from. You can change every word, and nothing is saved or shared until you say so.'));parent.append(section);if(!plan.milestone)return;
  let choiceRevision=0;const status=node('p');status.setAttribute('role','status');
  function choose(kind){if(!isCurrent())return;const selected=founderPlan(records,userId,projectId,kind),choiceTicket=++choiceRevision;body.replaceChildren();status.textContent='';const inputs={},reviewed=node('input');for(const [key,label] of [['title','Short title'],['deliverable','What do you need help with?'],['acceptance','How will you both know it’s done?']]){const l=node('label',label),input=node(key==='title'?'input':'textarea');input.className='shared-input';input.value=selected.draft[key];input.maxLength=key==='title'?120:1500;l.className='shared-label';l.append(input);body.append(l);inputs[key]=input;for(const event of ['input','change'])input.addEventListener(event,()=>{reviewed.checked=false;});}
   const label=node('label');reviewed.type='checkbox';label.className='shared-check';label.append(reviewed,node('span','I reviewed this. Put it in the form for me.'));body.append(label,button('Use this starting point',()=>{if(!isCurrent()||choiceTicket!==choiceRevision)return;if(!reviewed.checked){status.textContent='Read it over, then tick the box.';return;}const draft={...selected.draft};for(const [k,input] of Object.entries(inputs)){if(!validText(input.value)||input.value.length>(k==='title'?120:1500)){status.textContent='Fill in all three boxes first.';return;}draft[k]=input.value.trim();}try{const result=onDraft(draft);if(result===false)return;reviewed.checked=false;status.textContent=result?.filled===0?'You’d already started the form, so we kept your words.':'It’s in the form, ready for you to check. Nothing is saved yet.';}catch(e){status.textContent=e.message;}}));
  }
  const choices=node('div');choices.className='experience-links';for(const [kind,label] of [['learn','Ask people a few questions'],['test','Have someone try it'],['build','Get suggestions']])choices.append(button(label,()=>choose(kind)));section.append(choices,body,status);
 }
 function renderExperience({document,parent,records,userId,isCurrent,openContribution}){
  const model=experienceSummary(records,userId),{node,button}=ui(document),section=node('details');section.className='growth-experience';section.append(node('summary','What people said about your work'),node('p','Only you can see this. You choose what to show on your profile.'));parent.append(section);
  if(!model.items.length){section.append(node('p','Nothing here yet.'));return;}
  for(const item of model.items.slice(0,20)){const row=node('details');row.append(node('summary',item.title),node('h3','What you did'),node('p',item.work));if(item.feedback)row.append(node('h3','What they said'),node('p',item.feedback));for(const r of item.reviews)row.append(node('p','For next time: '+r.improve));row.append(node('h3','What you can show others'));if(item.credit.text)row.append(node('p',item.credit.text));else row.append(node('p',item.credit.status==='approved_not_recorded'?'They said yes. Open the work to save their words.':'They haven’t agreed on anything to show yet.'));if(item.available)row.append(button('Open',()=>{if(isCurrent())openContribution(item.taskId,item.id);}));else row.append(node('p','The request itself is no longer available.'));section.append(row);}
  if(model.items.length>20)section.append(node('p','Showing your latest 20.'));
 }
 function renderEvidence({document,parent,records,userId,isCurrent,openContribution}){
  const model=evidenceSuggestions(records,userId),{node,button}=ui(document);if(!model.suggestions.length)return 0;parent.append(node('h2','Ideas for next time'),node('p','From your own work here. Only you can see these.'));
  for(const [index,s] of model.suggestions.entries()){const row=node('details');row.open=index===0;row.className='growth-evidence';row.append(node('summary',s.title),node('p',s.taskTitle),node('p',s.reason));row.append(button('Open',()=>{if(isCurrent())openContribution(s.taskId,s.contributionId);}));parent.append(row);}
  return model.suggestions.length;
 }
 const api={applyDraft,founderPlan,experienceSummary,evidenceSuggestions,renderFounder,renderExperience,renderEvidence};if(typeof module==='object'&&module.exports)module.exports=api;else root.FBGrowthGuidance=api;
})(typeof window==='undefined'?{}:window);
