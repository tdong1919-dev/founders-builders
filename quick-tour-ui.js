/* Switches whose side the example is told from. All three steps stay on the page and nothing is sent. */
(function(){
 'use strict';const $=id=>document.getElementById(id);
 const copy={
  founder:['You’re Maria. You know cakes. You don’t know websites.','You write: “I need a page where customers can order a cake.” We suggest Alex, who builds simple websites and has a free evening.','You talk first. Then you both say yes to the same short list.','You get a page that takes orders while you bake. You tell Alex what went well, and agree that Alex can show it to others.'],
  builder:['You’re Alex. You build simple websites and want real work to show.','You see Maria’s request: “I need a page where customers can order a cake.” It fits your skills and your free evening, so you say hello.','You ask questions first. Then you both say yes to the same short list, and you start.','You get paid, you get feedback, and Maria agrees that you can show the page to others.']
 };
 function select(role){for(const [i,id] of ['tourPerspective','tourFit','tourWork','tourOutcome'].entries())$(id).textContent=copy[role][i];for(const name of ['founder','builder']){const button=$(name==='founder'?'tourFounder':'tourBuilder');button.setAttribute('aria-pressed',String(role===name));button.className=role===name?'btn':'btn btn--secondary';}}
 $('tourFounder').addEventListener('click',()=>select('founder'));$('tourBuilder').addEventListener('click',()=>select('builder'));select('founder');
})();
