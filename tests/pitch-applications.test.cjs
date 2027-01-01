const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {settings,state}=require('../pitch-settings.js'),read=n=>fs.readFileSync(n,'utf8');
const valid={list:'pitch-application',email:'New@Example.test',name:'Maria  Santos',ideaName:'Cake page',idea:'A page to order cakes.',problem:'Bakers lose orders\r\nin messages.',stage:'building',attend:'dc',link:'example.com/cakes',consent:true};
async function api(outcome='applied',extra={}){
 const {createBetaHandler,origins}=await import('../supabase/functions/fb-beta-access/handler.mjs'),saved=[],mails=[],notes=[];
 const handler=createBetaHandler({save:async()=>{throw Error('wrong list');},savePitch:async()=>{throw Error('wrong list');},apply:async a=>{saved.push(a);return outcome;},sendMail:async(...m)=>{mails.push(m);},alertApplication:async a=>{notes.push(a);},networkHash:async()=>'a'.repeat(64),...extra});
 return {saved,mails,notes,send:body=>handler(new Request('https://x.test/fb-beta-access',{method:'POST',headers:{Origin:origins[0],'Content-Type':'application/json'},body:JSON.stringify(body)}))};
}
test('applications open on the website only with a prize, a closing date and a published rules page',()=>{
 const ready={open:true,prize:'$1',closes:'2027-02-13',rules:'pitch.html'},at=Date.parse;
 assert.equal(state(ready,at('2027-02-14T04:59:00Z')),'open');assert.equal(state(ready,at('2027-02-14T05:00:00Z')),'closed');
 for(const missing of ['prize','closes','rules'])assert.equal(state({...ready,[missing]:''},0),'soon');assert.equal(state({...ready,open:false},0),'soon');
 if(settings.open){assert.notEqual(state(settings,0),'soon');assert.ok(fs.existsSync(settings.rules),'rules page');assert.ok(settings.closes<'2027-02-27');assert.doesNotMatch(read('pitch.html'),/not open yet/);}
});
test('the page starts closed, and each part shows only in its own state',()=>{
 for(const name of ['pitch.html','pitch-apply.html']){const html=read(name),parts=[...html.matchAll(/<[a-z]+[^>]* data-pitch="([^"]+)"([^>]*)>/g)];assert.ok(parts.length>=3,name);for(const [,when,rest] of parts)assert.equal(/ hidden/.test(rest),!when.split(' ').includes('soon'),name+' '+when);}
 assert.match(read('pitch-apply.html'),/name="robots" content="noindex/);assert.ok(read('privacy.html').includes('When you apply to pitch'));assert.match(read('pitch-apply.html'),/contact me about other opportunities/);assert.match(read('privacy.html'),/We keep applications after the competition/);assert.doesNotMatch(read('privacy.html'),/deleted within 90 days after/);
 const ids=['applyName','applyIdeaName','applyIdea','applyProblem','applyLink','applyEmail','applyConsent'];for(const id of ids)assert.doesNotMatch(read('pitch-apply.html').match(new RegExp('<(?:input|textarea) id="'+id+'"[^>]*>'))[0],/ name=/);
});
test('a good application is cleaned, saved, confirmed and passed to the owner',async()=>{
 const a=await api(),r=await a.send(valid);assert.equal(r.status,200);
 assert.deepEqual(a.saved,[{email:'new@example.test',name:'Maria Santos',ideaName:'Cake page',idea:'A page to order cakes.',problem:'Bakers lose orders\nin messages.',stage:'building',attend:'dc',link:'https://example.com/cakes',networkHash:'a'.repeat(64)}]);
 assert.deepEqual(a.mails,[['applied','new@example.test']]);assert.equal(a.notes[0].ideaName,'Cake page');
 const again=await api('applied_quiet'),r2=await again.send({...valid,link:undefined});assert.equal(await r2.text(),await r.text());assert.equal(again.mails.length,0);assert.equal(again.notes.length,1);assert.equal(again.saved[0].link,null);
});
test('nothing incomplete, unsafe or out of time is saved or confirmed',async()=>{
 const a=await api();for(const change of [{name:' '},{idea:'a'.repeat(301)},{problem:'a'.repeat(601)},{stage:'rich'},{attend:''},{link:'javascript:alert(1)'},{link:'not a link'},{link:{}},{consent:false},{email:'x'},{role:'founder'},{extra:1}])assert.equal((await a.send({...valid,...change})).status,400,JSON.stringify(change));assert.equal(a.saved.length,0);
 for(const [outcome,status] of [['closed',409],['limited',429],['odd',503]]){const b=await api(outcome),r=await b.send(valid);assert.equal(r.status,status);assert.match(await r.text(),/othing was saved/);assert.equal(b.mails.length+b.notes.length,0);}
 const down=await api('applied',{sendMail:async()=>{throw Error('PROVIDER');},alertApplication:async()=>{throw Error('PROVIDER');}});assert.equal((await (await down.send(valid)).json()).received,true);
});
test('the longest allowed answers fit in one request, in any alphabet',async()=>{const a=await api();assert.equal((await a.send({...valid,name:'字'.repeat(100),ideaName:'字'.repeat(100),idea:'字'.repeat(300),problem:'字'.repeat(600)})).status,200);});
test('the owner note is plain text, and replying writes to the founder',async()=>{
 const {applicationNote,message}=await import('../supabase/functions/fb-beta-access/emails.mjs'),note=applicationNote('owner@example.test',{email:'a@b.co',name:'<b>M</b>',ideaName:'Cake',idea:'x',problem:'y',stage:'idea',attend:'online',link:null});
 assert.deepEqual(note.reply_to,['a@b.co']);assert.equal(note.html,undefined);assert.match(note.text,/<b>M<\/b>/);assert.doesNotMatch(note.text+note.subject,/undefined|null/);
 assert.match(message('applied','a@b.co').text,/Saturday, February 27, 2027/);assert.match(message('welcome','a@b.co').text,/workers\.dev\/cloud-workspace\.html/);
});
test('approval emails need the schedule secret, go once each, and one failure never stops the rest',async()=>{
 const {createApprovalSender,createBetaHandler}=await import('../supabase/functions/fb-beta-access/handler.mjs'),{createMailer}=await import('../supabase/functions/fb-beta-access/emails.mjs');
 const keys=[],marked=[],token='b'.repeat(64),mailer=createMailer({apiKey:'re_test',fetcher:async(u,o)=>{keys.push(o.headers['Idempotency-Key']);return new Response('{}',{status:o.body.includes('bad@')?422:200});}});
 const sendApprovals=createApprovalSender({authorize:async t=>t===token,claim:async()=>[{id:'1',email:'bad@example.test'},{id:'2',email:'good@example.test'}],markSent:async id=>{marked.push(id);},sendMail:mailer.sendMail});
 const handler=createBetaHandler({save:async()=>'none',networkHash:async()=>'x',sendApprovals}),call=(auth,method='POST')=>handler(new Request('https://x.test/fb-beta-access/approvals',{method,headers:auth?{Authorization:'Bearer '+auth}:{}}));
 for(const wrong of [undefined,'c'.repeat(64),'short'])assert.equal((await call(wrong)).status,401);assert.equal((await call(token,'GET')).status,404);assert.equal(keys.length,0);
 const r=await call(token),body=await r.text();assert.deepEqual(JSON.parse(body),{sent:1,failed:1});assert.doesNotMatch(body,/@/);assert.deepEqual(keys,['fb-approved-1','fb-approved-2']);assert.deepEqual(marked,['2']);
});
test('the form sends once, keeps what was typed after a problem, and repeats the reason',async()=>{
 const page=(status,body)=>{const nodes={},sent=[],get=id=>nodes[id]??={value:id==='applyLink'?'':' '+id+' ',checked:true,listeners:{},addEventListener(k,f){this.listeners[k]=f;},reportValidity:()=>true,reset(){this.cleared=true;},querySelector:()=>({value:'idea'})};
  vm.runInNewContext(read('pitch-apply.js'),{document:{getElementById:get},AbortSignal,fetch:async(u,o)=>{sent.push(JSON.parse(o.body));return Response.json(body,{status});}});return {get,sent,go:()=>get('applyForm').listeners.submit({preventDefault(){}})};};
 const ok=page(200,{received:true});await Promise.all([ok.go(),ok.go()]);assert.equal(ok.sent.length,1);assert.equal(ok.sent[0].name,'applyName');assert.equal('link' in ok.sent[0],false);assert.equal(ok.get('applyForm').hidden,true);
 const closed=page(409,{message:'Applications aren’t open right now, so nothing was saved.'});await closed.go();assert.match(closed.get('applyStatus').textContent,/aren’t open/);assert.ok(!closed.get('applyForm').cleared);
 const odd=page(200,{});await odd.go();assert.match(odd.get('applyStatus').textContent,/couldn’t confirm/);
});
