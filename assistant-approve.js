/* A member decides whether an assistant may help them. Nothing is granted until they press Connect. */
(function(){
 'use strict';const $=id=>document.getElementById(id),show=id=>{for(const step of ['approveProblem','approveSignin','approveChoice'])$(step).hidden=step!==id;};
 const query=new URLSearchParams(location.search),request={};let busy=false;
 for(const key of ['response_type','client_id','redirect_uri','code_challenge','code_challenge_method','state','resource'])if(query.has(key))request[key]=query.get(key);
 const status=text=>{$('approveStatus').textContent=text;};
 function problem(text){$('approveProblemText').textContent=text;show('approveProblem');status('');}
 // Another site must not be able to place this page in a frame and trick someone into pressing Connect.
 if(window.top!==window.self){problem('Open this page in its own window to continue.');return;}
 if(!request.client_id||!request.redirect_uri){problem('Start from your assistant instead. Our short guide shows you how.');return;}
 const client=window.FBCloudClient.create(window.FB_CLOUD_CONFIG);
 async function attempt(action){
  if(busy)return;busy=true;const buttons=document.querySelectorAll('main button');buttons.forEach(b=>{b.disabled=true;});
  try{await action();}catch(e){if(e.code==='invalid')problem(e.message);else{status(e.message);if(!client.user())show('approveSignin');}}
  finally{busy=false;buttons.forEach(b=>{b.disabled=false;});}
 }
 async function review(){
  const details=await client.execute('assistantReview',request);
  for(const e of document.querySelectorAll('[data-assistant]'))e.textContent=details.assistant;
  $('approveAccount').textContent='You’re signed in as '+client.user().email+'.';$('approveReturn').textContent=details.returnsTo;$('approveReplaces').hidden=!details.replaces;
  document.title='Connect '+details.assistant+' | Founders & Builders';status('');show('approveChoice');$('approveTitle').focus();
 }
 function leave(result){if(!result?.redirectUrl)throw Error('This request was already used. Start again from your assistant.');client.suspend();status('Taking you back…');location.replace(result.redirectUrl);}
 $('approveEmailForm').addEventListener('submit',e=>{e.preventDefault();attempt(async()=>{await client.sendEmail($('approveEmail').value);$('approveCodeForm').hidden=false;status('If this address belongs to a member, a code is on its way. Check your spam folder too. Nothing after two minutes? Try again. We send up to three codes an hour, so after that, wait an hour.');$('approveCode').focus();});});
 $('approveCodeForm').addEventListener('submit',e=>{e.preventDefault();attempt(async()=>{await client.verifyCode($('approveEmail').value,$('approveCode').value.trim());$('approveCode').value='';await review();});});
 $('approvePasswordForm').addEventListener('submit',e=>{e.preventDefault();attempt(async()=>{try{await client.signInPassword($('approvePasswordEmail').value,$('approvePassword').value);}finally{$('approvePassword').value='';}await review();});});
 $('approveForm').addEventListener('submit',e=>{e.preventDefault();attempt(async()=>{const level=document.querySelector('input[name="level"]:checked').value;leave(await client.execute('assistantApprove',{...request,level,confirm:true}));});});
 $('approveDecline').addEventListener('click',()=>attempt(async()=>{leave(await client.execute('assistantDecline',request));}));
 $('approveSwitch').addEventListener('click',()=>attempt(async()=>{await client.signOut().catch(()=>{});status('');show('approveSignin');}));
 attempt(async()=>{const user=await client.restore().catch(()=>null);if(user)await review();else{status('');show('approveSignin');}});
})();
