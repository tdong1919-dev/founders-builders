const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
function setup(){
 const handlers={},events={},classes=new Set();let focused=false;
 const links={classList:{remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle:k=>{if(classes.has(k)){classes.delete(k);return false;}classes.add(k);return true;}},querySelectorAll:()=>[link]};
 let destination='workspace.html';const link={getAttribute:()=>destination,setAttribute:(k,v)=>destination=v,addEventListener:(name,fn)=>handlers['link-'+name]=fn};
 const attrs={},toggle={setAttribute:(k,v)=>attrs[k]=v,addEventListener:(name,fn)=>handlers['toggle-'+name]=fn,focus:()=>focused=true};
 const nav={classList:{toggle(){}},contains:target=>target==='inside'};
 const document={getElementById:id=>({nav,primaryLinks:links,navToggle:toggle}[id]||null),addEventListener:(name,fn)=>handlers[name]=fn};
 vm.runInNewContext(fs.readFileSync(require.resolve('../navigation.js'),'utf8'),{document,window:{scrollY:0,addEventListener:(name,fn)=>events[name]=fn}});
 return {destination:()=>destination,handlers,attrs,classes,focused:()=>focused};
}
test('shared mobile menu updates aria and returns focus when Escape closes it',()=>{
 const s=setup();s.handlers['toggle-click']();assert.equal(s.attrs['aria-expanded'],'true');
 s.handlers.keydown({key:'Escape'});assert.equal(s.attrs['aria-expanded'],'false');assert.equal(s.classes.has('open'),false);assert.equal(s.focused(),true);
});
test('navigation closes after following a link or clicking outside',()=>{
 const s=setup();s.handlers['toggle-click']();s.handlers['link-click']();assert.equal(s.attrs['aria-expanded'],'false');
 s.handlers['toggle-click']();s.handlers.click({target:'outside'});assert.equal(s.classes.has('open'),false);
});
test('the home page, the one live page in the original look, keeps its four primary destinations',()=>{
 const root=path.resolve(__dirname,'..'),retired=require('../scripts/retired-pages.json');let count=0;
 for(const name of fs.readdirSync(root).filter(n=>n.endsWith('.html'))){
  const html=fs.readFileSync(path.join(root,name),'utf8');if(retired[name]||!html.includes('brand-system.css'))continue;count++; // The social pages have their own bar: tests/feed-pages.test.cjs.
  const nav=html.match(/<nav class="nav__links"[^>]*>([\s\S]*?)<\/nav>/);assert.ok(nav, name);
  assert.deepEqual([...nav[1].matchAll(/href="([^"]+)"/g)].map(m=>m[1].replace(/^\//,'')),['quick-tour.html','community.html','pitch.html','cloud-workspace.html'],name);
  assert.ok(html.includes('navigation.js'),name);assert.ok(html.includes('aria-controls="primaryLinks"'),name);
 }
 assert.equal(count,1);
});
test('direct links reveal collapsed journey steps on initial load and hash changes',()=>{
 const events={},outer={tagName:'DETAILS',open:false,parentElement:null};
 let scrolled=0;
 const step={tagName:'DETAILS',open:false,parentElement:outer,scrollIntoView:()=>scrolled++};
 const window={location:{hash:'#founder-return'},addEventListener:(name,fn)=>events[name]=fn};
 const document={getElementById:id=>id==='founder-return'?step:null};
 vm.runInNewContext(fs.readFileSync(require.resolve('../navigation.js'),'utf8'),{document,window});
 assert.equal(step.open,true);assert.equal(outer.open,true);assert.equal(scrolled,1);
 step.open=false;events.hashchange();assert.equal(step.open,true);assert.equal(scrolled,2);
 window.location.hash='#%ZZ';assert.doesNotThrow(()=>events.hashchange());
 window.location.hash='#missing';assert.doesNotThrow(()=>events.hashchange());assert.equal(scrolled,2);
});

test('Workspace navigation opens the real cloud entry point',()=>{assert.equal(setup().destination(),'cloud-workspace.html');});

test('production entry points share the same header structure and menu semantics',()=>{
 const root=path.resolve(__dirname,'..');
 const pages=fs.readdirSync(root).filter(n=>n.endsWith('.html')&&!['atelier-concept.html','brand-kit.html'].includes(n));
 for(const name of pages){
  const html=fs.readFileSync(path.join(root,name),'utf8');if(html.includes('<body class="feed">'))continue; // Checked in tests/feed-pages.test.cjs.
  assert.match(html,/<header class="nav scrolled" id="nav">/,name);
  assert.match(html,/<span class="brand__name">Founders <span class="amp">&amp;<\/span> Builders<\/span>/,name);
  assert.match(html,/id="navToggle"[^>]*aria-controls="primaryLinks"[^>]*aria-expanded="false"/,name);
  assert.ok(html.includes('navigation.js'),name);
 }
 assert.ok(pages.length>=65);
});

test('copying a public card never includes workspace tokens, filters or an external destination',async()=>{const fs=require('node:fs'),vm=require('node:vm');const callbacks=[],copied=[],status={textContent:''};const make=path=>({getAttribute:()=>path,nextElementSibling:status,addEventListener:(k,fn)=>callbacks.push(fn)});const buttons=[make('/people/public-person'),make('https://evil.example/private'),make('/cloud-workspace.html#access_token=private')];const document={getElementById:()=>null,querySelectorAll:()=>buttons};vm.runInNewContext(fs.readFileSync(require.resolve('../navigation.js'),'utf8'),{document,window:{location:{origin:'https://site.test',hash:''},addEventListener(){},navigator:{clipboard:{writeText:async v=>copied.push(v)}}}});for(const fn of callbacks)await fn();assert.deepEqual(copied,['https://site.test/people/public-person']);assert.match(status.textContent,/Link copied/);});
