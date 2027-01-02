/* The one switch for pitch applications on the website. The database has its own switch (see BETA-ACCESS-REVIEW.md).
 * Don't set open to true until the prize, closing date and rules page are real. A test checks that they are filled in. */
(function(root){
 'use strict';
 const settings={
  open:false,
  prize:'$200', // Decided by the owner on January 1, 2027.
  closes:'2027-03-31', // The last day to apply in Washington, DC.
  rules:''   // The published rules page, such as "pitch-rules.html".
 };
 // Applications close at the end of that day in Washington, DC (UTC-4 from March 14, 2027; use -05:00 for an earlier date).
 function state(s,now){if(!s.open)return 'soon';const end=Date.parse(s.closes+'T23:59:59-04:00');return Number.isFinite(end)&&s.prize&&s.rules?(now<=end?'open':'closed'):'soon';}
 if(typeof module==='object'&&module.exports){module.exports={settings,state};return;}
 const d=root.document,now=state(settings,Date.now());
 // Each part of the page names the state it belongs to. Without JavaScript only the "soon" parts show.
 d.querySelectorAll('[data-pitch]').forEach(el=>{el.hidden=!el.dataset.pitch.split(' ').includes(now);});
 if(now!=='open')return;
 const day=new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(settings.closes+'T12:00:00Z'));
 d.querySelectorAll('[data-pitch-prize]').forEach(el=>{el.textContent=settings.prize;});
 d.querySelectorAll('[data-pitch-closes]').forEach(el=>{el.textContent=day;});
 d.querySelectorAll('[data-pitch-rules]').forEach(el=>{el.href=settings.rules;});
})(typeof window==='object'?window:globalThis);
