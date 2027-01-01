/* Sends only when the form is submitted. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id),form=$('applyForm'),button=$('applySubmit'),status=$('applyStatus');let busy=false;
 const picked=name=>form.querySelector('input[name="'+name+'"]:checked')?.value;
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||!form.reportValidity())return;
  busy=true;button.disabled=true;status.textContent='Sending…';
  try{
   const text=id=>$(id).value.trim(),answers={list:'pitch-application',name:text('applyName'),ideaName:text('applyIdeaName'),idea:text('applyIdea'),problem:text('applyProblem'),stage:picked('applyStage'),attend:picked('applyAttend'),email:text('applyEmail'),consent:$('applyConsent').checked};
   if(text('applyLink'))answers.link=text('applyLink');
   const response=await fetch('https://ijvokvffhcvakaultzfk.supabase.co/functions/v1/fb-beta-access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(answers),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
   if(!response.ok){
    const said=response.status===400||response.status===409?(await response.json().catch(()=>null))?.message:'';
    status.textContent=said||(response.status===429?'Nothing was saved. Please try again in an hour. What you typed is still here.':'Something went wrong and nothing was saved. Please try again in a few minutes.');return;
   }
   const data=await response.json();if(data.received!==true)throw Error();
   status.textContent='Thank you. We have your application. Look for our confirmation email in the next few minutes, and check your spam folder if you don’t see it.';
   form.reset();form.hidden=true;status.focus?.();status.scrollIntoView?.({block:'center'});
  }catch{status.textContent='We couldn’t confirm that it went through. Check your connection and try again. What you typed is still here.';}
  finally{busy=false;button.disabled=false;}
 });
})();
