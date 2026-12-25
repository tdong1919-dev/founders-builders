/* Private, read-only record. It does not publish or export portfolio content. */
(function(root){'use strict';
 function model(c,userId,reviews=[]){
  if(!c||!userId||![c.founderId,c.builderId].includes(userId))return null;
  const participants=[c.founderId,c.builderId],shared=reviews.filter(r=>r.contributionId===c.id&&participants.includes(r.authorId)&&participants.includes(r.recipientId)&&r.authorId!==r.recipientId&&r.visibility==='participants'&&Number.isInteger(r.rating)&&r.rating>=1&&r.rating<=5&&typeof r.worked==='string'&&typeof r.improve==='string');
  const approved=c.portfolioAllowed===true&&typeof c.feedback?.creditText==='string';
  return {id:c.id,stage:c.stage,application:typeof c.note==='string'?c.note:null,feedback:typeof c.feedback?.notes==='string'?c.feedback.notes:null,reviews:shared.map(r=>({author:r.authorId===userId?'What you said':'What they said',rating:r.rating,worked:r.worked,improve:r.improve})),credit:{approved,text:approved?c.feedback.creditText:null,recorded:approved&&c.stage==='closed'&&c.creditRecorded===true},termsLabel:c.terms?(Number.isInteger(c.terms.version)&&c.terms.version>0&&c.acceptedTermsVersion===c.terms.version?'What you agreed':'Suggested, not agreed yet'):'Offered in return',terms:c.terms||c.offeredCompensation||null};
 }
 function agreement(c,userId){
  if(!c||![c.founderId,c.builderId].includes(userId)||!c.terms)return null;
  const confirmed=c.acceptedTermsVersion===c.terms.version&&Number.isInteger(c.terms.version);
  const labels={deliverable:'The work',acceptance:'It’s done when',outside:'Not included',minutes:'About how many minutes',support:'Help from the person asking',compensation:'In return',exchangeExplanation:'What the helper gets',paymentAmount:'Total amount',paymentCurrency:'Currency',paymentTiming:'When it’s paid',compensationDetails:'Details',ownership:'Who can use the work',feedbackTiming:'When they’ll reply about the work',credit:'What the helper can show others'};
  return ['Founders & Builders agreement',confirmed?'You both agreed to this · version '+c.terms.version:'Suggested. Not agreed until the helper says yes.',...Object.entries(labels).filter(([key])=>c.terms[key]!==undefined).map(([key,label])=>label+': '+(key==='compensation'?({paid:'Paid',nonmonetary:'Help in return, no money',both:'Paid, plus help in return',unpaid:'Nothing offered'}[c.terms[key]]||String(c.terms[key])):String(c.terms[key]))),'Both people should read this before starting. Messages sent later don’t change it.','Showing the work to others needs a separate yes. That yes never covers private information.','You handle payment or help in return directly with each other. Founders & Builders doesn’t process or check payments, and doesn’t promise future work.'].join('\n\n');
 }
 function render({document,parent,contribution,userId,reviews=[],context,compensation}){
  const data=model(contribution,userId,reviews);if(!data)return false;
  const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;},record=node('details');record.className='contribution-record';record.open=['delivered'].includes(data.stage);record.setAttribute('aria-label','What you agreed and did');record.append(node('summary','What you agreed and did'),node('p','Only the two of you can see this. We don’t check the work or any payment.'));
  const agreementPanel=node('section'),workPanel=node('section'),credit=node('section');agreementPanel.id='agreement-'+data.id;workPanel.id='delivery-'+data.id;credit.id='credit-'+data.id;
  if(compensation){const pay=compensation.summary(data.terms);agreementPanel.append(node('h3',data.termsLabel+' · '+pay.label),node('p',pay.detail));}
  const written=agreement(contribution,userId);if(written){const text=node('pre',written);text.className='agreement-text';agreementPanel.append(text);const copy=node('button','Copy the agreement');copy.type='button';copy.className='btn btn--secondary';const status=node('p');status.setAttribute('role','status');copy.addEventListener('click',async()=>{try{if(!root.navigator?.clipboard?.writeText)throw Error();await root.navigator.clipboard.writeText(written);status.textContent='Copied.';}catch{status.textContent='Select the text above and copy it yourself.';}});agreementPanel.append(copy,status);}else agreementPanel.append(node('p','Nothing agreed yet. The person asking writes the plan first.'));
  if(data.application){const details=node('details');details.append(node('summary','The first message'),node('p',data.application));agreementPanel.append(details);}
  context?.render({document,parent:workPanel,contribution:{...contribution,terms:null},userId});
  workPanel.append(node('h3','How it went'),node('p',data.feedback||'Nothing yet.'));
  const review=node('details');review.append(node('summary','What you said about each other'));for(const r of data.reviews)review.append(node('h4',r.author+' · '+r.rating+'/5'),node('p',r.worked),node('p','For next time: '+r.improve));if(data.reviews.length<2)review.append(node('p','You can each say how it went once the work is finished.'));workPanel.append(review);
  credit.append(node('h3','What the helper can show others'));if(data.credit.approved)credit.append(node('p','“'+data.credit.text+'”'),node('p',data.credit.recorded?'The helper has saved these words. Nothing is published by itself.':'The helper can use these words.'));else credit.append(node('p','Nothing yet. What you say to each other stays private.'));
  record.append(agreementPanel,workPanel,credit);root.FBGuidedForms?.tabs(record,[{label:'The plan',panel:agreementPanel},{label:'The work',panel:workPanel},{label:'Credit',panel:credit}],{document,label:'What you agreed and did',initial:['delivered','feedback'].includes(data.stage)?1:0});
  parent.append(record);return true;
 }
 const api={model,render,agreement};if(typeof module==='object'&&module.exports)module.exports=api;else root.FBContributionRecord=api;
})(typeof window==='undefined'?{}:window);
