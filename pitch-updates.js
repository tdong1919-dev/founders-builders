/* Sends only when the form is submitted. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id),form=$('pitchForm'),button=$('pitchSubmit'),status=$('pitchStatus');let busy=false;
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||!form.reportValidity())return;
  busy=true;button.disabled=true;status.textContent='Sending…';
  try{
   const response=await fetch('https://ijvokvffhcvakaultzfk.supabase.co/functions/v1/fb-beta-access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('pitchEmail').value.trim(),list:'pitch',consent:true}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
   if(!response.ok){status.textContent=response.status===429?'We’re getting a lot of requests right now, so nothing was saved. Please try again in an hour.':'Something went wrong and nothing was saved. Please try again in a few minutes.';return;}
   const data=await response.json();if(data.received!==true)throw Error();
   status.textContent='You’re on the list. We’ll email you when applications open.';form.reset();form.hidden=true;status.focus?.();
  }catch{status.textContent='We couldn’t confirm that it went through. Check your connection and try again.';}
  finally{busy=false;button.disabled=false;}
 });
})();
