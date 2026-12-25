/* Project and builder journeys use only server-authorized records. */
(function(root){
 'use strict';
 function conversationState(c,userId){
  const messages=(c.messages||[]).filter(m=>[c.founderId,c.builderId].includes(m.actorId)&&typeof m.text==='string');
  const last=messages[messages.length-1];return {messages,incoming:!['closed','cancelled'].includes(c.stage)&&Boolean(last&&last.actorId!==userId)};
 }
 const plainStep={'Propose clear terms':'Check their offer','Review exact terms':'Read the plan','Deliver the agreed work':'Send the work','Give feedback and credit':'Tell them how it went'};
 function nextSteps(records,userId,mode,projectId){
  return (records.contributions||[]).filter(c=>mode==='founder'?c.founderId===userId&&(!projectId||(records.tasks||[]).some(t=>t.id===c.taskId&&t.projectId===projectId)):c.builderId===userId).flatMap(c=>{
   if(c.stage==='cancelled')return [];
   const review=c.stage==='closed'&&!(records.reviews||[]).some(r=>r.contributionId===c.id&&r.authorId===userId);
   if(c.stage==='closed'&&!review)return [];
   const replyPending=conversationState(c,userId).incoming,checkinDue=c.stage==='agreed'&&c.checkin?.status==='confirmed'&&c.checkin.targetAt<=Date.now(),checkinExpired=c.stage==='agreed'&&c.checkin?.status==='proposed'&&c.checkin.targetAt<=Date.now(),checkinPending=c.stage==='agreed'&&c.checkin?.status==='proposed'&&(c.checkin.proposedBy!==userId||checkinExpired);const waiting=!review&&c.next?.who!==userId&&!replyPending&&!checkinDue&&!checkinPending;
   const label=review?'Say how it went':checkinDue?'Time for your check-in':checkinPending?(checkinExpired?'Suggest a new check-in':'Look at the check-in time'):replyPending&&c.next?.who!==userId?'Reply to their message':waiting?({interest:'Waiting for them to reply',terms:'Waiting for them to agree',agreed:'Waiting for the work',delivered:'Waiting to hear how it went',feedback:'Waiting for them to finish'}[c.stage]||'Waiting for them'):plainStep[c.next?.label]||c.next?.label||'Open it';
   return [{taskId:c.taskId,contributionId:c.id,title:(records.tasks||[]).find(t=>t.id===c.taskId)?.title||'Contribution',label,waiting,note:c.note||'',replyPending}];
  }).sort((a,b)=>Number(a.waiting)-Number(b.waiting));
 }
 function newMatches(records,userId){return (records.matches||[]).filter(m=>!(records.contributions||[]).some(c=>c.taskId===m.taskId&&c.builderId===userId)&&!(records.invitations||[]).some(i=>i.taskId===m.taskId&&i.builderId===userId));}
 function learningInsights(records,userId,now=Date.now()){
  const mine=(records.contributions||[]).filter(c=>[c.founderId,c.builderId].includes(userId)),ids=new Set(mine.map(c=>c.id)),closed=mine.filter(c=>c.stage==='closed'),active=mine.filter(c=>!['closed','cancelled'].includes(c.stage)),reviews=(records.reviews||[]).filter(r=>r.recipientId===userId&&ids.has(r.contributionId)),stale=active.filter(c=>Number.isFinite(c.lastActivityAt)&&c.lastActivityAt>0&&now-c.lastActivityAt>=7*86400000),unknown=active.filter(c=>!Number.isFinite(c.lastActivityAt)||c.lastActivityAt<=0),suggestions=[];
  for(const c of stale.slice().sort((a,b)=>a.lastActivityAt-b.lastActivityAt).slice(0,2)){const days=Math.floor((now-c.lastActivityAt)/86400000);suggestions.push({title:c.stage==='delivered'?(c.founderId===userId?'Make time for feedback':'Check when feedback will arrive'):c.stage==='terms'?(c.builderId===userId?'Review the proposed scope':'Check whether the proposal needs clarification'):'Reconnect on the next small step',reason:days+' days since the last recorded update · saved stage: '+c.stage+'. This is an inactivity signal, not proof the work stopped.',taskId:c.taskId,contributionId:c.id,evidence:{type:'contribution',id:c.id,stage:c.stage,lastActivityAt:c.lastActivityAt}});}
  const missing=closed.find(c=>!(records.reviews||[]).some(r=>r.contributionId===c.id&&r.authorId===userId));if(missing)suggestions.push({title:'Capture what worked',reason:'This contribution is closed and your collaboration review is not recorded yet.',taskId:missing.taskId,contributionId:missing.id,evidence:{type:'missing_review',id:missing.id,stage:'closed'}});
  const feedback=reviews[reviews.length-1];if(feedback){const c=mine.find(c=>c.id===feedback.contributionId);suggestions.push({title:'A suggestion from your collaborator',reason:feedback.improve,taskId:c.taskId,contributionId:c.id,evidence:{type:'received_review',id:feedback.id,contributionId:c.id}});}
  return {completed:closed.length,active:active.length,inactiveHandoffs:stale.length,unknownTiming:unknown.length,receivedReviews:reviews.length,suggestions:suggestions.slice(0,4),scope:'Your saved contributions and participant-private reviews only. No ecosystem ranking, inferred success score or automatic outreach.'};
 }
 function inferredPath(records,userId){
  const founder=(records.projects||[]).some(p=>p.ownerId===userId)||(records.tasks||[]).some(t=>t.ownerId===userId)||(records.contributions||[]).some(c=>c.founderId===userId);
  const builder=Boolean(records.profile)||(records.contributions||[]).some(c=>c.builderId===userId)||(records.invitations||[]).some(i=>i.builderId===userId&&i.status==='pending');
  return founder?'founder':builder?'builder':null;
 }
 function firstExperience(records,userId,mode,projectId){
  const agent=(records.agentTasks||[]).find(r=>r.ownerId===userId&&r.status==='TASK_STATE_INPUT_REQUIRED');
  if(agent)return {kind:'agent',title:'Your assistant has a question.',detail:'Read it, then tell your assistant what to do.',label:'Answer your assistant',taskId:agent.taskId,requestId:agent.id};
  if(!mode)return {kind:'choice',title:'What brings you here?',detail:'Ask for help, or offer yours. You can do both.'};
  const attention=nextSteps(records,userId,mode,projectId).find(i=>!i.waiting);
  if(attention)return {kind:'contribution',title:attention.label,detail:attention.title,label:attention.label,taskId:attention.taskId,contributionId:attention.contributionId};
  const invitation=(records.invitations||[]).find(i=>i.builderId===userId&&i.status==='pending');
  if(mode==='builder'&&invitation)return {kind:'contribution',title:'Someone would like your help.',detail:'Read what they need. Looking is not an agreement.',label:'See what they need',taskId:invitation.taskId};
  const waiting=nextSteps(records,userId,mode,projectId).find(i=>i.waiting);
  if(waiting)return {kind:'contribution',title:waiting.label,detail:'You’ve done your part. You can read the conversation while you wait.',label:'See the conversation',taskId:waiting.taskId,contributionId:waiting.contributionId,waiting:true};
  if(mode==='builder'){
   if(!records.profile)return {kind:'profile',title:'Tell people what you’re good at.',detail:'Four short answers. Only you can see them until you choose to share.',label:'Fill in my profile'};
   const match=newMatches(records,userId).find(m=>(records.tasks||[]).some(t=>t.id===m.taskId&&!t.paused));
   if(match)return {kind:'contribution',title:'Someone needs help you’re good at.',detail:'Read what they need and what they offer. Nothing is sent until you say so.',label:'See what they need',taskId:match.taskId};
   const completed=(records.contributions||[]).find(c=>c.builderId===userId&&c.stage==='closed'&&(records.tasks||[]).some(t=>t.id===c.taskId));
   if(completed)return {kind:'contribution',title:'Nice work. That one’s finished.',detail:'See what they said about it. New requests that fit you will show up here.',label:'See their feedback',taskId:completed.taskId,contributionId:completed.id};
   if(!(records.tasks||[]).some(t=>t.ownerId!==userId&&!t.paused))return {kind:'example',title:'You’re all set. New requests will show up here.',detail:'Nobody has asked for help yet. Here’s how it works while you wait.',label:'See an example'};
   return {kind:'preferences',title:'Nothing fits you yet.',detail:'We match on what you’re good at and the time you have. Adding a skill can help.',label:'Update my profile'};
  }
  const asked=!(records.projects||[]).some(p=>p.ownerId===userId)&&(records.tasks||[]).filter(t=>t.ownerId===userId).pop();
  if(asked)return {kind:'contribution',title:asked.paused?'Your request is paused.':asked.visibility==='private'?'Only you can see your request.':'Your request is live.',detail:asked.paused||asked.visibility==='private'?asked.title:'When someone offers to help, it shows up here.',label:'See my request',taskId:asked.id};
  const project=(records.projects||[]).find(p=>p.ownerId===userId&&p.id===projectId)||(records.projects||[]).find(p=>p.ownerId===userId);
  if(!project)return {kind:'publish',title:'What do you need help with?',detail:'Three short questions. You check it before anyone sees it.',label:'Ask for help'};
  const tasks=(records.tasks||[]).filter(t=>t.ownerId===userId&&t.projectId===project.id);
  if(!tasks.length)return {kind:'step',title:'Your project is saved. What’s the first thing you need?',detail:'Pick one small piece someone could help with.',label:'Add the first step',projectId:project.id};
  const complete=tasks.length&&tasks.every(t=>(records.contributions||[]).some(c=>c.taskId===t.id&&c.founderId===userId&&c.stage==='closed')&&!(records.contributions||[]).some(c=>c.taskId===t.id&&c.founderId===userId&&!['closed','cancelled'].includes(c.stage)));
  if(complete)return {kind:'step',title:'All done. What’s next?',detail:'Ask for the next piece whenever you’re ready. Nothing is posted for you.',label:'Add the next step',projectId:project.id};
  const task=tasks.find(t=>!t.paused&&t.visibility==='public')||tasks[0];
  if(task.paused)return {kind:'contribution',title:'Your project is paused.',detail:'New people can’t offer to help until you start it again.',label:'See the paused step',taskId:task.id};
  if(task.visibility!=='public')return {kind:'step',title:'Only you can see your project steps.',detail:'When you’re ready, add one that members can see. Nothing is published for you.',label:'Add a step to share',projectId:project.id};
  const match=(records.builderMatches||[]).find(m=>m.taskId===task.id&&!(records.invitations||[]).some(i=>i.taskId===m.taskId&&i.builderId===m.builder?.userId)&&!(records.contributions||[]).some(c=>c.taskId===m.taskId&&c.builderId===m.builder?.userId));
  if(match)return {kind:'matches',title:'We found someone who may be able to help.',detail:'See what they’re good at, then decide whether to say hello.',label:'See who it is'};
  return {kind:'skills',title:'We’re still looking for someone.',detail:task.skills?.length?'Members can see your request. Changing the kind of help you need may find more people.':'Say what kind of help you need, so we can suggest people.',label:'Change the kind of help',taskId:task.id};
 }
 function create({document,client,run,selectTask,openAgent,offerEditor,shareProject,guidance=root.FBGrowthGuidance}){
  const $=id=>document.getElementById(id);let records=null,mode=null,projectId=null;const setupDrafts=new Map();let guidanceRevision=0;
  const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
  function button(text,action,secondary=false){const el=node('button',text);el.type='button';el.className=secondary?'btn btn--secondary':'btn';el.addEventListener('click',()=>run(action));return el;}
  function field(parent,label,value='',type='input'){const wrap=node('label',label),el=node(type);wrap.className='shared-label';el.className='shared-input';el.value=value;el.maxLength=1500;wrap.append(el);parent.append(wrap);return el;}
  function check(parent,label,checked=false){const wrap=node('label'),el=node('input');el.type='checkbox';el.checked=checked;wrap.className='shared-check';wrap.append(el,document.createTextNode(label));parent.append(wrap);return el;}
  const tags=value=>value.split(',').map(v=>v.trim()).filter(Boolean);
  const compensationText=t=>root.FBCompensation?.summary(t?.brief||{compensation:t?.compensation}).label||(t?.compensation==='paid'||t?.brief?.compensation==='paid'?'Paid · agreed directly':t?.compensation==='unpaid'||t?.brief?.compensation==='unpaid'?'Voluntary / unpaid':'Compensation: review task details');
  // One plain word for where a request stands. Someone's active work always wins over older, finished work.
  const offers=t=>(records.contributions||[]).filter(c=>c.taskId===t.id&&!['closed','cancelled'].includes(c.stage));
  const workOn=t=>{const all=(records.contributions||[]).filter(c=>c.taskId===t.id);const active=offers(t);return active.find(c=>turn(c)==='Your turn')||active[0]||all.find(c=>c.stage==='closed')||null;};
  const turn=c=>c.stage==='closed'?'Finished':c.stage==='cancelled'?'Ended early':c.next?.who===client.user().id||conversationState(c,client.user().id).incoming?'Your turn':'Waiting for them';
  const standing=t=>{const c=workOn(t);return c?turn(c):t.paused?'Paused. Nobody new can offer to help.':t.visibility==='private'?'Only you can see this':'Looking for someone';};
  const link=(label,href,className='living-text-link')=>{const a=node('a',label);a.href=href;a.className=className;return a;};
  function clear(){guidanceRevision++;records=null;projectId=null;mode=null;setupDrafts.clear();$('workspaceControls').hidden=true;$('firstExperience').replaceChildren();for(const id of ['projectOverview','builderProfile','networkMatches','networkSuggestions'])$(id).replaceChildren();$('projectTaskGroup').replaceChildren();$('cloudTaskSection').hidden=true;}
  function render(data){
   guidanceRevision++;records=data;const user=client.user();if(!user)return;const projects=data.projects||[],mine=projects.filter(p=>p.ownerId===user.id);if(!mode)mode=inferredPath(data,user.id);if(!mine.some(p=>p.id===projectId))projectId=mine[0]?.id||null;
   const giving=mode==='builder';$('networkFounder').setAttribute('aria-pressed',String(!giving));$('networkBuilder').setAttribute('aria-pressed',String(giving));$('founderJourney').hidden=giving;$('builderJourney').hidden=!giving;
   const group=$('projectTaskGroup');group.replaceChildren();const choose=node('select');choose.id='task_project';choose.className='shared-input';choose.setAttribute('aria-label','Project for this step');const empty=node('option','No, it’s on its own');empty.value='';choose.append(empty);for(const p of mine){const o=node('option',p.title);o.value=p.id;choose.append(o);}choose.value=projectId||'';group.append(choose);
   $('workspaceControls').hidden=false;renderGuide();
   renderProjects(mine);renderGiving();renderMatches();renderSuggestions();restoreSetup();
  }
  const isFinished=t=>workOn(t)?.stage==='closed';
  function card(title,status,open){const el=node('article');el.className='request-card';const see=button('Open',open,true);see.setAttribute('aria-label','Open: '+title);const head=node('div'),words=node('div');head.className='request-card__head';words.append(node('h3',title),node('p',status));head.append(words,see);el.append(head);return el;}
  function requestCard(t){const el=card(t.title,standing(t),async()=>{selectTask(t.id,workOn(t)?.id);return {viewOnly:true};}),several=offers(t);
   // When more than one person is involved, each one gets their own way in.
   if(several.length>1)several.forEach((c,i)=>{const row=node('div'),words=node('div'),see=button('Open',async()=>{selectTask(t.id,c.id);return {viewOnly:true};},true);see.setAttribute('aria-label','Open offer '+(i+1)+': '+t.title);row.className='request-card__head request-card__offer';words.append(node('p','Offer '+(i+1)+' · '+turn(c)),node('p',(c.note||'').slice(0,120)));row.append(words,see);el.append(row);});
   renderRequestSettings(el,t);return el;}
  function finished(host,cards){if(!cards.length)return;const done=node('details');done.className='request-finished';done.append(node('summary','Finished · '+cards.length),...cards);host.append(done);}
  function renderProjects(mine){
   const host=$('projectOverview'),me=client.user().id;host.replaceChildren(node('h2','Your requests'));
   const own=records.tasks.filter(t=>t.ownerId===me),known=new Set(mine.map(p=>p.id)),single=own.filter(t=>!known.has(t.projectId));
   if(!own.length)host.append(node('p','You haven’t asked for anything yet.'));
   for(const t of single.filter(t=>!isFinished(t)))host.append(requestCard(t));
   host.append(button('Ask for help',async()=>{show('shareOpportunity');return {viewOnly:true};}));
   if(mine.length){
    host.append(node('h2',mine.length===1?'Your project':'Your projects'));
    if(mine.length>1){const pick=node('select');pick.className='shared-input';pick.setAttribute('aria-label','Your project');for(const p of mine){const o=node('option',p.title);o.value=p.id;pick.append(o);}pick.value=projectId;pick.addEventListener('change',()=>{projectId=pick.value;render(records);});host.append(pick);}
    const p=mine.find(p=>p.id===projectId),steps=own.filter(t=>t.projectId===p.id);
    if(mine.length===1)host.append(node('h3',p.title));
    host.append(node('p',p.overview),node('p','Next: '+p.outcome));
    for(const t of steps.filter(t=>!isFinished(t)))host.append(requestCard(t));
    host.append(button('Add a step',async()=>{defineStep();return {viewOnly:true};},true));
    const change=node('details');change.className='request-settings';change.append(node('summary','Change this project'));
    const projectTitle=field(change,'Project name',p.title),projectOverview=field(change,'What is it, and who is it for?',p.overview,'textarea'),projectOutcome=field(change,'What do you want to finish next?',p.outcome,'textarea'),projectPublic=check(change,'Let approved members see this project',p.visibility==='public');
    change.append(button('Save',()=>client.execute('saveProject',{projectId:p.id,expectedVersion:p.version,title:projectTitle.value,overview:projectOverview.value,outcome:projectOutcome.value,visibility:projectPublic.checked?'public':'private'})));
    if(guidance){const ticket=guidanceRevision,isCurrent=()=>ticket===guidanceRevision&&client.user()?.id===me;guidance.renderFounder({document,parent:change,records,projectId:p.id,userId:me,isCurrent,onDraft:draft=>{if(!isCurrent())return false;const result=guidance.applyDraft({document,draft,projectId:p.id});defineStep();return result;}});}
    shareProject?.(change,p);host.append(change);
   }
   finished(host,own.filter(isFinished).map(requestCard));
   const details=node('details');details.className='request-settings';details.append(node('summary',mine.length?'Start another project':'Working on something bigger? Start a project'),node('p','Save the whole idea once, then ask for help one piece at a time.'));const title=field(details,'Project name'),overview=field(details,'What is it, and who is it for?','','textarea'),outcome=field(details,'What do you want to finish next?','','textarea'),publish=check(details,'Let approved members see this project. If you leave it off, only you can.');title.maxLength=120;title.id='setupProjectName';overview.id='setupProjectOverview';outcome.id='setupProjectOutcome';publish.id='setupProjectVisibility';details.append(button('Save project',async()=>{validate([title,overview,outcome]);const result=await client.execute('saveProject',{title:title.value,overview:overview.value,outcome:outcome.value,visibility:publish.checked?'public':'private'});forgetSetup();return result;}));host.append(details);
  }
  function renderGiving(){
   const host=$('builderProfile'),me=client.user().id,all=(records.contributions||[]).filter(c=>c.builderId===me),name=c=>(records.tasks||[]).find(t=>t.id===c.taskId)?.title||'Your work',open=c=>async()=>{selectTask(c.taskId,c.id);return {viewOnly:true};};
   const now=all.filter(c=>!['closed','cancelled'].includes(c.stage)),past=all.filter(c=>['closed','cancelled'].includes(c.stage));
   host.replaceChildren(node('h2','Help you’re giving'));
   if(!now.length)host.append(node('p','Nothing right now. When you offer to help someone, it shows up here.'));
   for(const c of now)host.append(card(name(c),turn(c),open(c)));
   host.append(link('Find someone to help','/opportunities/','btn'));
   finished(host,past.map(c=>card(name(c),turn(c),open(c))));
   if(guidance&&past.some(c=>c.stage==='closed')){const ticket=guidanceRevision;guidance.renderExperience({document,parent:host,records,userId:me,isCurrent:()=>ticket===guidanceRevision&&client.user()?.id===me,openContribution:selectTask});}
   renderCapabilityControls(host,records.profile);
  }
  function renderRequestSettings(host,task){
   const saved=(records.publicOpportunities||[]).find(c=>c.taskId===task.id),section=node('details');section.id='step-discovery-'+task.id;section.className='request-settings';section.append(node('summary','Change this request'));
   const skills=field(section,'What kind of help is it?',task.skills?.join(', ')||'');root.FBGuidedForms?.tagPicker?.(skills,{document});
   if(saved?.enabled)section.append(node('p','Changing this takes your request off the public page until you share it again.'));
   section.append(button('Save the kind of help',()=>client.execute('updateTaskSkills',{taskId:task.id,expectedVersion:task.version,skills:tags(skills.value)}),true));
   if(offerEditor){const offer=node('details');offer.append(node('summary','What I’m giving in return'));offerEditor(offer,task);section.append(offer);}
   const seen=node('details');seen.append(node('summary','Who can see it'));
   if(saved?.enabled)seen.append(node('p',task.paused?'It’s hidden from the public page while it’s paused.':'Anyone can see this, including AI assistants.'),node('p',saved.title+' · '+saved.summary),button('Take it off the public page',()=>client.execute('withdrawOpportunity',{taskId:task.id}),true));
   else if(task.visibility!=='public')seen.append(node('p','Only you can see this request.'));
   else if(task.paused)seen.append(node('p','Approved members can see it. Start it again before sharing it with everyone.'));
   else{
    seen.append(node('p','Approved members can see it now. To show it to everyone, including AI assistants, write a short version. Only what you type here becomes public.'));
    const title=field(seen,'Title everyone will see'),summary=field(seen,'What you need. Leave out anything private.','','textarea'),publicSkills=field(seen,'Kinds of help to show',task.skills?.join(', ')||''),support=field(seen,'How you’ll help them','','textarea'),offer=root.FBCompensation?.summary(task.brief);summary.maxLength=400;support.maxLength=400;
    if(offer)seen.append(node('p','You’re offering: '+[offer.label,offer.detail].filter(Boolean).join('. ')));
    const offered=check(seen,'I’ve checked what I’m offering in return.'),consent=check(seen,'I’m happy for this to be public.');
    seen.append(button('Share it with everyone',async()=>{if(!consent.checked||!offered.checked)throw Error('Check the details, then tick both boxes to share them.');return client.execute('publishOpportunity',{taskId:task.id,expectedVersion:task.version,expectedCardVersion:saved?.version||0,title:title.value,summary:summary.value,skills:tags(publicSkills.value),support:support.value,exchangeReviewed:true,confirm:true});}));
   }
   section.append(seen,node('p',task.paused?'It’s paused, so nobody new can offer to help.':'Found someone, or changed your mind? Pause it. Work you’ve already agreed carries on.'),button(task.paused?'Start it again':'Pause this request',()=>client.execute('setTaskPaused',{taskId:task.id,expectedVersion:task.version,paused:!task.paused}),true));
   host.append(section);
  }
  function renderCapabilityControls(host,profile){
   const saved=records.publicCapability;if(!profile||!saved?.enabled&&!profile.discoverable)return;const section=node('details');section.className='request-settings';section.append(node('summary','Let AI assistants find me'));
   if(saved?.enabled)section.append(node('p','AI assistants can find: '+saved.name+' · '+saved.skills.join(', ')),button('Stop showing this',()=>client.execute('withdrawCapability'),true));
   else{section.append(node('p','This makes a small public card that people’s AI assistants can search. Only what’s below becomes public, plus how long you can help at a time.'));const name=field(section,'Name to show'),skills=field(section,'What you’re good at',profile.skills.join(', ')),goal=field(section,'What you’d like to work on · optional','','textarea'),consent=check(section,'I’m happy for this to be public.');goal.maxLength=400;section.append(button('Share it',async()=>{if(!consent.checked)throw Error('Check the details, then tick the box to share them.');return client.execute('publishCapability',{expectedCardVersion:saved?.version||0,name:name.value,skills:tags(skills.value),goal:goal.value,confirm:true});}));}
   host.append(section);
  }
  function renderMatches(){
   const host=$('networkMatches'),me=client.user().id;host.replaceChildren();renderInvitations(host);
   if(mode==='builder'){
    host.append(node('h2','Requests that fit you'));
    if(!records.profile)host.append(node('p','Tell people what you’re good at and we’ll show you requests that fit.'),button('Fill in my profile',async()=>{show('myProfile');return {viewOnly:true};},true));
    else{
     const matches=newMatches(records,me).filter(m=>records.tasks.some(t=>t.id===m.taskId));if(!matches.length)host.append(node('p','Nothing fits right now. New requests show up here when they match what you’re good at.'));
     for(const m of matches)host.append(requestToRead(records.tasks.find(t=>t.id===m.taskId),m));
    }
    const fits=new Set(newMatches(records,me).map(m=>m.taskId)),available=records.tasks.filter(t=>t.ownerId!==me&&!t.paused&&!(records.profile&&fits.has(t.id)));if(available.length){const all=node('details');all.className='request-settings';all.append(node('summary',(records.profile&&fits.size?'Other requests · ':'See every request · ')+available.length));for(const t of available)all.append(requestToRead(t));host.append(all);}
    return;
   }
   // Suggestions cover every open request, whether or not it belongs to a project.
   const matches=(records.builderMatches||[]).filter(m=>{const t=records.tasks.find(t=>t.id===m.taskId);return t?.ownerId===me&&!isFinished(t);}),looking=records.tasks.some(t=>t.ownerId===me&&!t.paused&&t.visibility!=='private'&&!workOn(t));
   if(matches.length||looking){host.append(node('h2','People who may be able to help'),node('p',matches.length?'These are suggestions. Nobody has been contacted.':'Nobody yet. People show up here when they’re good at what you need and have asked to be suggested.'));}
   for(const id of new Set(matches.map(m=>m.builder.userId))){const theirs=matches.filter(m=>m.builder.userId===id),person=theirs[0].builder,el=node('article');el.className='network-match';el.append(node('h3',person.name),node('p','Good at '+[...new Set(theirs.flatMap(m=>m.sharedSkills))].join(', ')),node('p',person.goal));if(person.publicProfileId)el.append(link('See their profile','/people/'+encodeURIComponent(person.publicProfileId)));
    for(const m of theirs){const task=records.tasks.find(t=>t.id===m.taskId),contribution=records.contributions.find(c=>c.taskId===task.id&&c.builderId===id),invitation=(records.invitations||[]).find(i=>i.taskId===task.id&&i.builderId===id);
     if(contribution)el.append(button((contribution.stage==='interest'?'Read their offer: ':'Open your work together: ')+task.title,async()=>{selectTask(task.id,contribution.id);return {viewOnly:true};}));
     else if(invitation)el.append(node('p',task.title+' · '+({declined:'They said no this time.',applied:'They offered to help.',withdrawn:'You took this invitation back.'}[invitation.status]||'Invited. Waiting for their answer.')));
     else if(task.visibility==='public'){const details=node('details');details.append(node('summary','Invite them to help with: '+task.title),node('p','They’ll see your note the next time they sign in. They can say yes or no.'));const note=field(details,'Your note','','textarea');note.placeholder='For example: You’re good at design and I need help with one page. Want to take a look?';note.maxLength=800;details.append(button('Send the invitation',()=>client.execute('invite',{taskId:task.id,builderId:id,note:note.value})));el.append(details);}
    }host.append(el);
   }
   host.hidden=!host.children.length;
  }
  function requestToRead(t,match){const el=node('article');el.className='network-match';el.append(node('h3',t.title),node('p',t.brief?.deliverable&&t.brief.deliverable!==t.title?t.brief.deliverable:''),node('p',compensationText(t)),node('p','About '+t.minutes+' minutes'+(t.skills?.length?' · '+t.skills.join(', '):'')));const shared=match?(t.skills||[]).filter(skill=>records.profile?.skills?.some(mine=>mine.toLowerCase()===skill.toLowerCase())):[];if(shared.length)el.append(node('p','You said you’re good at '+shared.join(', ')+'.'));el.append(button('Read it',async()=>{selectTask(t.id);return {viewOnly:true};},true));return el;}
  function renderInvitations(host){
   const founder=mode!=='builder',user=client.user().id,invitations=(records.invitations||[]).filter(i=>founder?i.founderId===user&&i.status==='pending':i.builderId===user&&i.status==='pending').filter(i=>records.tasks.some(t=>t.id===i.taskId));if(!invitations.length)return;
   const section=node('section');section.append(node('h2',founder?'People you’ve invited':'You’re invited'),node('p',founder?'Waiting for their answer. You can take an invitation back.':'Someone thinks you’d be a good fit. Reading it doesn’t commit you to anything.'));
   for(const invitation of invitations){const task=records.tasks.find(t=>t.id===invitation.taskId),el=node('article');el.id='invitation-'+invitation.id;el.className='network-match';el.append(node('h3',task.title),node('p',compensationText(task)),node('p',invitation.note));
    if(task.paused)el.append(node('p','This request is paused right now.'));
    if(founder)el.append(button('Take it back',()=>client.execute('withdrawInvitation',{invitationId:invitation.id,expectedVersion:invitation.version}),true));
    else{if(!task.paused)el.append(button('Read it',async()=>{selectTask(task.id);return {viewOnly:true};}));el.append(button('No thanks',()=>client.execute('declineInvitation',{invitationId:invitation.id,expectedVersion:invitation.version}),true));}
    section.append(el);
   }host.append(section);
  }
  function renderSuggestions(){
   const host=$('networkSuggestions');host.replaceChildren();host.hidden=!(records.contributions||[]).length;if(host.hidden)return;if(guidance){const ticket=guidanceRevision,ownerId=client.user().id;host.hidden=!guidance.renderEvidence({document,parent:host,records,userId:ownerId,isCurrent:()=>ticket===guidanceRevision&&client.user()?.id===ownerId,openContribution:selectTask});return;}const insights=learningInsights(records,client.user().id);host.append(node('h2','Learn from your work'),node('p',insights.completed+' completed contributions · '+insights.receivedReviews+' received reviews · '+insights.inactiveHandoffs+' handoffs with no recorded update for 7+ days.'),node('p',insights.scope));if(insights.unknownTiming)host.append(node('p','Timing is unavailable for '+insights.unknownTiming+' active contributions; they are not classified as stalled.'));if(!insights.suggestions.length)host.append(node('p','As you complete contributions and receive feedback, this space will suggest specific improvements.'));for(const suggestion of insights.suggestions){const row=node('article');row.className='network-match';row.append(node('h3',suggestion.title),node('p',suggestion.reason));const evidence=node('details');evidence.append(node('summary','Why this suggestion?'),node('p',suggestion.evidence.type==='received_review'?'Based on a participant-private review addressed to you.':'Based on the saved contribution stage'+(suggestion.evidence.lastActivityAt?' and last recorded update at '+new Date(suggestion.evidence.lastActivityAt).toLocaleString():'')+'.'));row.append(evidence,button('Review this contribution',async()=>{selectTask(suggestion.taskId,suggestion.contributionId);return {viewOnly:true};},true));host.append(row);}
  }
  const setupIds=['setupProjectName','setupProjectOverview','setupProjectOutcome','setupProjectVisibility'];
  function rememberSetup(){for(const id of setupIds){const el=$(id);if(el&&el.value!==undefined)setupDrafts.set(id,{value:el.value,checked:el.checked});}}
  function restoreSetup(){for(const [id,draft] of setupDrafts){const el=$(id);if(el){el.value=draft.value;if(typeof draft.checked==='boolean')el.checked=draft.checked;}}}
  function forgetSetup(){setupDrafts.clear();}
  function validate(fields){for(const el of fields)if(!el.value.trim()){el.focus?.();throw Error('Fill in the three boxes before saving.');}}
  function show(id){if(['myProfile','shareOpportunity'].includes(id)&&root.dispatchEvent&&root.CustomEvent)root.dispatchEvent(new root.CustomEvent('fb:workspace',{detail:{section:'publish',target:id}}));else if(root.dispatchEvent&&root.CustomEvent)root.dispatchEvent(new root.CustomEvent('fb:workspace',{detail:'mine'}));const el=$(id);if(!el)return;for(let p=el;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;if(['myProfile','shareOpportunity'].includes(id))return;if(id.startsWith('step-discovery-'))el.open=true;el.scrollIntoView?.({block:'start',behavior:'auto'});}
  function defineStep(){ if(root.dispatchEvent&&root.CustomEvent)root.dispatchEvent(new root.CustomEvent('fb:workspace',{detail:{section:'work',view:'step'}}));$('cloudTaskSection').hidden=false;$('cloudTaskForm').parentElement.open=true;$('task_project').value=projectId||''; }
  function renderGuide(){const host=$('firstExperience');host.replaceChildren();const model=firstExperience(records,client.user().id,mode,projectId);host.append(node('p','Your next step'),node('h2',model.title),node('p',model.detail));
   if(model.kind==='choice'){const ways=node('div');ways.className='contribution-actions';for(const [label,target] of [['Ask for help','shareOpportunity'],['Offer my help','myProfile']])ways.append(button(label,async()=>{show(target);return {viewOnly:true};},target==='myProfile'));host.append(ways);return;}
   if(model.kind==='example'){const example=node('a',model.label);example.href='quick-tour.html';example.className='btn';host.append(example);return;}
   if(model.label)host.append(button(model.label,async()=>{rememberSetup();if(model.kind==='agent')openAgent?.(model.taskId,model.requestId);else if(model.kind==='contribution')selectTask(model.taskId,model.contributionId);else if(model.kind==='publish'){show('shareOpportunity');}else if(model.kind==='step')defineStep();else if(model.kind==='skills'){show('step-discovery-'+model.taskId);}else if(['preferences','profile'].includes(model.kind))show('myProfile');else show('networkMatches');return {viewOnly:true};}));
  }
  function choose(path){rememberSetup();mode=path;if(records)render(records);}
  $('networkFounder').addEventListener('click',()=>choose('founder'));$('networkBuilder').addEventListener('click',()=>choose('builder'));
  root.addEventListener?.('fb:asked',()=>{mode='founder';root.dispatchEvent(new root.CustomEvent('fb:workspace',{detail:'home'}));});
  function openInvitation(id){const invitation=(records?.invitations||[]).find(i=>i.id===id&&[i.founderId,i.builderId].includes(client.user()?.id));if(!invitation)return false;rememberSetup();mode=invitation.founderId===client.user().id?'founder':'builder';projectId=records.tasks.find(t=>t.id===invitation.taskId)?.projectId||projectId;render(records);show('invitation-'+invitation.id);return true;}
  return {render,clear,openInvitation};
 }
 const api={create,inferredPath,firstExperience,nextSteps,newMatches,conversationState,learningInsights};if(typeof module==='object'&&module.exports)module.exports=api;else root.FBProjectWorkspace=api;
})(typeof window==='undefined'?{}:window);
