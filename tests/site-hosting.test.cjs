const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.join(__dirname,'..'),NEW='https://community.foundersandbuilders.workers.dev',EARLIER='https://founders-builders-ux-review.hello978822.chatgpt.site';
async function built(t){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'fb-site-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const out=path.join(temp,'site'),generated=path.join(temp,'generated'),{buildSite}=await import('../scripts/build-site.mjs');buildSite({root,out,generated});
 return {out,settings:(await import(path.join(generated,'site-settings.mjs'))).default};
}
test('the published folder holds public files only and never the sandbox signing value',async t=>{
 const {out,settings}=await built(t),names=fs.readdirSync(out,{recursive:true}).map(String);
 for(const wanted of ['index.html','pitch.html','community-events.js','.well-known/agent-card.json','assets/brand/fb-connection-mark.svg'])assert.ok(names.includes(wanted),wanted);
 for(const name of names)assert.ok(!/\.(mjs|md|ts|sql|py|toml|cjs)$|^(supabase|tests|server|scripts|sandbox|docs|netlify|node_modules)(\/|$)/.test(name),name);
 assert.match(settings.sandboxSecret,/^[a-f0-9]{64}$/);
 for(const name of names){const file=path.join(out,name);if(fs.statSync(file).isFile())assert.ok(!fs.readFileSync(file).includes(settings.sandboxSecret),name);}
});
test('retired pages are left out and every old address leads to a published page',async t=>{
 const {out}=await built(t),retired=require('../scripts/retired-pages.json'),rules=fs.readFileSync(path.join(out,'_redirects'),'utf8');
 for(const [from,to] of Object.entries(retired)){
  assert.ok(fs.existsSync(path.join(root,from)),from+' stays in the repository');assert.ok(!fs.existsSync(path.join(out,from)),from);
  assert.ok(rules.includes('/'+from+' '+to+' 302\n'),from);assert.ok(['/opportunities/','/people/'].includes(to)||fs.existsSync(path.join(out,to==='/'?'index.html':to)),to);
 }
});
test('server routes answer directories, profiles, discovery and the fictional sandbox',async t=>{
 const {settings}=await built(t),{createSiteRoutes}=await import('../sandbox/site-routes.mjs');
 const handle=createSiteRoutes({...settings,fetcher:async()=>Response.json({data:{items:[],nextOffset:null}})}),get=(p,o)=>handle(new Request(NEW+p,o));
 for(const p of ['/opportunities','/opportunities/','/people','/people/']){const r=await get(p);assert.equal(r.status,200,p);assert.match(await r.text(),/<main/);}
 const old=await get('/builders?skills=design');assert.equal(old.status,302);assert.equal(old.headers.get('location'),'/people/?skills=design');
 assert.equal((await get('/opportunities/missing')).status,404);assert.equal((await get('/elsewhere')).status,404);
 const tools=await (await get('/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})})).json();assert.equal(tools.result.tools.length,6);
 const {create}=require('../a2a-sandbox-client.js'),client=create({fetcher:(u,o)=>handle(new Request(u,o)),origin:NEW,uuid:()=>crypto.randomUUID(),onEvent(){}});
 await client.start();assert.equal((await client.decide(true)).phase,'prepared');
});
test('access requests work from the new and earlier addresses and no other',async()=>{
 const {createBetaHandler}=await import('../supabase/functions/fb-beta-access/handler.mjs'),handler=createBetaHandler({save:async()=>'none',networkHash:async()=>'x'});
 const send=Origin=>handler(new Request('https://example.test/access',{method:'POST',headers:{'Content-Type':'application/json',Origin},body:JSON.stringify({email:'person@example.invalid',role:'both',consent:true})}));
 for(const origin of [NEW,EARLIER]){const r=await send(origin);assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),origin);}
 for(const origin of ['https://deploy-preview-1--community.foundersandbuilders.workers.dev','https://community.foundersandbuilders.workers.dev.evil.test']){const r=await send(origin);assert.equal(r.status,403);assert.equal(r.headers.get('access-control-allow-origin'),null);}
});
test('sign-in emails and requests return people to the new address',()=>{
 const read=f=>fs.readFileSync(path.join(root,f),'utf8'),index=read('supabase/functions/fb-collaboration/index.ts');
 assert.ok(index.includes("redirect_to='+encodeURIComponent('"+NEW+"/cloud-workspace.html')"));
 assert.ok(read('supabase/functions/fb-auth-email/handler.mjs').includes("WORKSPACE='"+NEW+"/cloud-workspace.html'"));
});
test('the Cloudflare adapter serves the homepage, short links and server routes',async t=>{
 const {settings}=await built(t),dir=path.join(root,'sandbox/generated'),had=fs.existsSync(dir);
 if(!had){fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'site-settings.mjs'),'export default '+JSON.stringify(settings));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));}
 const worker=(await import('../cloudflare/worker.mjs')).default,asked=[],env={ASSETS:{fetch:async r=>{asked.push(new URL(r.url).pathname);return new Response('home');}}},get=(p,headers)=>worker.fetch(new Request(NEW+p,{headers}),env);
 assert.equal(await (await get('/')).text(),'home');assert.deepEqual(asked,['/index.html']);
 const contact=await get('/contact');assert.equal(contact.status,302);assert.equal(contact.headers.get('location'),NEW+'/questions.html');
 assert.equal((await (await get('/a2a/sandbox-agent-card.json')).json()).supportedInterfaces[0].url,NEW+'/a2a/founder');assert.equal((await get('/README.md')).status,404);assert.equal(asked.length,1);
 const lost=await get('/no-such-page',{accept:'text/html,*/*'});assert.equal(lost.status,404);assert.match(lost.headers.get('content-type'),/text\/html/);assert.equal(asked.at(-1),'/404.html');
});
test('the Not found page works from any address and leads home',()=>{const html=fs.readFileSync(path.join(root,'404.html'),'utf8');assert.match(html,/href="\/">Go to the home page/);assert.match(html,/noindex/);for(const [,link] of html.matchAll(/(?:href|src)="([^"]+)"/g))assert.match(link,/^(\/|https:|mailto:|#)/,link);});
