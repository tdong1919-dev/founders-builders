/* Switches whose side the example is told from. All three steps stay on the page and nothing is sent. */
(function(){
 'use strict';const $=id=>document.getElementById(id);
 const copy={
  founder:['You’re Maria. You run a bakery.','We suggest Alex, who builds simple websites.','You both say yes to the same short list.','You get a page that takes orders while you bake.'],
  builder:['You’re Alex. You build simple websites.','You see Maria’s request and say hello.','You both say yes to the same short list.','You get paid, and real work to show if Maria agrees.']
 };
 function select(role){for(const [i,id] of ['tourPerspective','tourFit','tourWork','tourOutcome'].entries())$(id).textContent=copy[role][i];for(const name of ['founder','builder']){const button=$(name==='founder'?'tourFounder':'tourBuilder');button.setAttribute('aria-pressed',String(role===name));button.className=role===name?'btn':'btn btn--secondary';}}
 $('tourFounder').addEventListener('click',()=>select('founder'));$('tourBuilder').addEventListener('click',()=>select('builder'));select('founder');
})();
