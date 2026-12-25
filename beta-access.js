/* Sends only when the form is submitted. No account or session is created here. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id),form=$('betaRequestForm'),button=$('betaSubmit'),status=$('betaRequestStatus');let busy=false;
 const questions={
  founder:['What do you need help with?','A sentence or two is plenty. What have you tried so far, and what would “done” look like?'],
  builder:['What could you help with?','A sentence or two is plenty. What are you good at, and what would you like to get better at?'],
  both:['What do you need, and what could you offer?','A sentence or two about each is plenty.']
 };
 function ask(){const [label,hint]=questions[$('betaRole').value]||questions.founder;$('betaNeedLabel').textContent=label;$('betaNeedHint').textContent=hint;}
 const wanted=(globalThis.location?.search||'').match(/[?&]role=(founder|builder|both)(?:&|$)/)?.[1];
 if(wanted)$('betaRole').value=wanted;
 ask();$('betaRole').addEventListener('change',ask);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||!form.reportValidity())return;
  busy=true;button.disabled=true;status.textContent='Sending…';
  try{
   const response=await fetch('https://ijvokvffhcvakaultzfk.supabase.co/functions/v1/fb-beta-access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('betaEmail').value.trim(),role:$('betaRole').value,need:$('betaNeed').value.trim(),consent:$('betaConsent').checked}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
   if(!response.ok){status.textContent=response.status===429?'We’re getting a lot of requests right now, so nothing was saved. Please try again in an hour.':'Something went wrong and nothing was saved. Please try again in a few minutes.';return;}
   const data=await response.json();if(data.received!==true)throw Error();
   status.textContent='Thank you. We have your request. Look for our confirmation email in the next few minutes, and check your spam folder if you don’t see it.';
   form.reset();form.hidden=true;status.focus?.();
  }catch{status.textContent='We couldn’t confirm that it went through. Check your connection and try again. What you typed is still here.';}
  finally{busy=false;button.disabled=false;}
 });
})();
