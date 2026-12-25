/* Presentation only: one home list and simple screens behind it. Never changes authorization or records. */
(function(root){'use strict';
 const screens=[
  ['home',['assistantApprovals','collaborationInbox','firstExperience']],
  ['publish',['peopleWorkspace']],
  ['mine',['networkPaths','founderJourney','builderJourney','networkMatches','networkSuggestions']],
  ['work',['cloudTaskSection']],
  ['settings',['workspaceAccount','assistantConnections','cloudPasswordSettings','workspaceControls']]
 ];
 const menu=[
  ['Ask for help','Three short questions. You check it before anyone sees it.',{section:'publish',target:'shareOpportunity'}],
  ['Find someone to help','See what other owners need right now.','/opportunities/'],
  ['My requests and work','Everything you’ve asked for or offered to do.',{section:'mine'}],
  ['My profile','What people see when they look you up.',{section:'publish',target:'myProfile'}],
  ['Settings','Sign out, email, password and your assistants.',{section:'settings'}]
 ];
 function create(document){
  const host=document.getElementById('cloudAccount');if(!host?.prepend)return {show(){}};
  const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
  const panels=new Map(),back=make('button','Back to your workspace');let current='home';
  back.type='button';back.className='workspace-back';back.hidden=true;
  for(const [key,ids] of screens){
   const panel=make('section');panel.id='workspace-'+key;panel.className='workspace-screen';
   for(const id of ids){const el=document.getElementById(id);if(el)panel.append(el);}
   panels.set(key,panel);host.append(panel);
  }
  host.prepend(back);
  function draw(key){current=key;for(const [name,panel] of panels)panel.hidden=name!==key;back.hidden=key==='home';}
  function show(key,{record=true}={}){
   if(!panels.has(key))return;const changed=key!==current;draw(key);
   // The phone's own Back button returns to the list instead of leaving the site.
   if(changed&&record){const inside=Boolean(root.history?.state?.fbScreen);if(key==='home'){if(inside)root.history.replaceState(null,'');}else root.history?.[inside?'replaceState':'pushState']?.({fbScreen:key},'');}
   if(changed)root.scrollTo?.(0,0);
  }
  const list=make('nav');list.className='workspace-menu';list.setAttribute('aria-label','Your workspace');
  for(const [label,detail,target] of menu){
   const row=make(typeof target==='string'?'a':'button');row.append(make('strong',label),make('span',detail));
   if(typeof target==='string')row.href=target;
   else{row.type='button';row.addEventListener('click',()=>root.dispatchEvent(new root.CustomEvent('fb:workspace',{detail:target})));}
   list.append(row);
  }
  panels.get('home').append(list);
  back.addEventListener('click',()=>{show('home');panels.get('home').querySelector?.('.workspace-menu button')?.focus?.({preventScroll:true});});
  root.addEventListener?.('popstate',event=>show(event.state?.fbScreen||'home',{record:false}));
  host.addEventListener('click',event=>{if(event.target.closest?.('a[href="#networkMatches"]'))show('mine');});
  const hash=root.location?.hash;
  draw(['#myProfile','#shareOpportunity'].includes(hash)?'publish':['#builderProfile','#networkMatches'].includes(hash)?'mine':'home');
  return {show,current:()=>current};
 }
 const api={create};if(typeof module==='object'&&module.exports)module.exports=api;else root.FBWorkspaceNavigation=api;
})(typeof window==='undefined'?{}:window);
