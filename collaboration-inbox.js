/* Read-only inbox derived from existing authorized collaboration records. */
(function(root){
 'use strict';
 function inbox(records,userId,nextSteps,now=Date.now()){
  const tasks=new Map((records.tasks||[]).map(t=>[t.id,t])),contributions=new Map((records.contributions||[]).filter(c=>[c.founderId,c.builderId].includes(userId)).map(c=>[c.id,c]));
  const time=(...values)=>values.filter(n=>Number.isFinite(n)&&n>0&&n<=now).sort((a,b)=>b-a)[0]??null;
  const items=[],seen=new Set();const add=item=>{if(!tasks.has(item.taskId)||seen.has(item.key))return;seen.add(item.key);const task=tasks.get(item.taskId),c=contributions.get(item.contributionId),kind=c?.terms?.compensation||c?.offeredCompensation?.compensation||task.compensation||task.brief?.compensation;items.push({...item,title:task.title||'Contribution',compensation:kind==='paid'?'Paid':''});};
  for(const mode of ['founder','builder'])for(const step of nextSteps(records,userId,mode)){
   const c=contributions.get(step.contributionId);if(!c||['cancelled'].includes(c.stage))continue;
   const at=time(c.lastActivityAt,...(c.messages||[]).filter(m=>[c.founderId,c.builderId].includes(m.actorId)).map(m=>m.at));
   add({key:'contribution:'+c.id,kind:'contribution',taskId:c.taskId,contributionId:c.id,waiting:step.waiting===true,label:step.waiting?'Open':step.label,summary:step.waiting?step.label:step.replyPending?'They sent you a message.':c.stage==='closed'?'The work is finished. How was it?':step.label,who:step.waiting?'Their turn':'Your turn',at});
  }
  for(const invitation of records.invitations||[]){
   if(invitation.status!=='pending'||![invitation.founderId,invitation.builderId].includes(userId)||[...contributions.values()].some(c=>c.taskId===invitation.taskId&&c.builderId===invitation.builderId&&c.founderId===invitation.founderId))continue;
   const founder=invitation.founderId===userId,paused=tasks.get(invitation.taskId)?.paused;
   add({key:'invitation:'+invitation.id,kind:'invitation',taskId:invitation.taskId,invitationId:invitation.id,waiting:founder,label:founder?'Open':'Read it',summary:paused?'This request is paused.':founder?'You invited someone. Waiting for their answer.':'Someone would like your help.',who:founder?'Their turn':'Reading it doesn’t commit you to anything',at:time(invitation.updatedAt,invitation.at,invitation.createdAt)});
  }
  for(const request of records.agentTasks||[]){
   if(request.ownerId!==userId||request.status!=='TASK_STATE_INPUT_REQUIRED')continue;
   add({key:'agent:'+request.id,kind:'agent',taskId:request.taskId,requestId:request.id,waiting:false,label:'Answer your assistant',summary:'Your assistant has a question for you.',who:'Your answer is next',at:time(request.updatedAt,request.createdAt)});
  }
  return {needs:items.filter(i=>!i.waiting).sort((a,b)=>(b.at||0)-(a.at||0)||a.key.localeCompare(b.key)),waiting:items.filter(i=>i.waiting).sort((a,b)=>(a.at===null)-(b.at===null)||(a.at||0)-(b.at||0)||a.key.localeCompare(b.key))};
 }
 function create({document,user,nextSteps,openContribution,openInvitation,openAgent}){
  const host=document.getElementById('collaborationInbox');let records=null,ownerId=null,revision=0;
  const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
  function clear(){revision++;records=null;ownerId=null;host.replaceChildren();host.hidden=true;}
  function render(data){
   const owner=user();if(!owner){clear();return false;}
   ownerId=owner.id;records=data;const ticket=++revision,who=owner.id,model=inbox(data,owner.id,nextSteps);
   host.replaceChildren();host.hidden=!model.needs.length&&!model.waiting.length;if(host.hidden)return false;
   function row(item){
    const el=node('article');el.className='inbox-item';el.append(node('h3',item.title),node('p',item.summary));
    if(item.at!==null){const date=new Date(item.at),stamp=node('time','Last update '+date.toLocaleDateString(undefined,{month:'short',day:'numeric'}));stamp.dateTime=date.toISOString();el.append(stamp);}
    const action=node('button',item.label);action.type='button';action.className=item.waiting?'btn btn--secondary':'btn';
    action.addEventListener('click',()=>{if(user()?.id!==who||ownerId!==who||ticket!==revision||!records)return;if(item.kind==='agent')openAgent(item.taskId,item.requestId);else if(item.kind==='invitation'&&openInvitation)openInvitation(item.invitationId);else openContribution(item.taskId,item.contributionId);});
    el.append(action);return el;
   }
   host.append(node('h2',model.needs.length?'Needs you':'Nothing needs you right now'));
   for(const item of model.needs)host.append(row(item));
   if(model.waiting.length){const later=node('details');later.className='inbox-waiting';later.append(node('summary','Waiting on others · '+model.waiting.length));for(const item of model.waiting)later.append(row(item));host.append(later);}
   return true;
  }
  return {render,clear};
 }
 const api={inbox,create};if(typeof module==='object'&&module.exports)module.exports=api;else root.FBCollaborationInbox=api;
})(typeof window==='undefined'?{}:window);
