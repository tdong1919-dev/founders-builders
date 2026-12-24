const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),core=require('../collaboration-core.js');
const SITE='https://community.foundersandbuilders.workers.dev',CLAUDE='https://claude.ai/api/mcp/auth_callback';
const CALLBACKS={ChatGPT:'https://chatgpt.com/connector_platform_oauth_redirect',Claude:CLAUDE,Gemini:'https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-123',Grok:'https://grok.com/connectors-oauth-exchange-code/','Grok Bot':'https://www.cursor.com/agents/mcp/oauth/callback'};
const people={founder_session_ok:{id:'f',email:'f@example.test'},builder_session_ok:{id:'b',email:'b@example.test'},other_session_okay:{id:'o',email:'o@example.test'}};
const brief={deliverable:'Notes',acceptance:'Three observations',outside:'No private access',minutes:45,support:'Ask questions',compensation:'nonmonetary',exchangeExplanation:'Feedback in return',compensationDetails:'A feedback swap',ownership:'Builder owns notes',feedbackTiming:'Two days',credit:'Approved credit'};
async function setup(){
 const dir='../supabase/functions/fb-collaboration/',{createCloudHandler}=await import(dir+'handler.mjs'),{createAssistants}=await import(dir+'assistants.mjs'),{createSiteRoutes}=await import('../sandbox/site-routes.mjs');
 let state=core.initial(),revision=0,time=1800000000000;const approvedPeople=new Set(Object.values(people).map(p=>p.email)),now=()=>time;
 const load=async()=>({state:structuredClone(state),revision}),commit=async(r,s)=>{if(r!==revision)return false;state=JSON.parse(JSON.stringify(s));revision++;return true;};
 const assistants=createAssistants({secret:'a private key for tests',site:SITE,load,commit,approved:async e=>approvedPeople.has(e),now});
 const command=createCloudHandler({origins:[SITE],load,commit,now,assistants,verifySession:async t=>people[t]||people[t.split('.')[2]]||null,reserveLogin:async()=>false,sendCode:async()=>{}});
 // Everything an assistant does goes through the website's own forwarding, as it will when live.
 const site=createSiteRoutes({connection:{},card:{},sandboxSecret:'x'.repeat(64),fetcher:(u,o)=>assistants.route(new Request(u,o))});
 const raw=async(op,params={},token='founder_session_ok',key=crypto.randomUUID())=>{const r=await command(new Request('https://x.test/fb',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,'Idempotency-Key':key},body:JSON.stringify({operation:op,params})}));return {status:r.status,...await r.json()};};
 const call=async(...a)=>{const r=await raw(...a);assert.equal(r.status,200,a[0]+': '+r.message);return r.data;};
 const register=async(uris,extra={})=>{const r=await site(new Request(SITE+'/oauth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client_name:'Anything',redirect_uris:uris,...extra})}));return {status:r.status,...await r.json()};};
 const token=async(fields,headers={})=>{const r=await site(new Request(SITE+'/oauth/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',...headers},body:new URLSearchParams(fields)}));return {status:r.status,...await r.json()};};
 const request=async(uri=CLAUDE,extra={})=>{const app=await register([uri],extra),verifier=crypto.randomBytes(40).toString('base64url');return {app,verifier,params:{response_type:'code',client_id:app.client_id,redirect_uri:uri,code_challenge:crypto.createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',state:'st&te=1',resource:SITE+'/assistant',scope:'member'}};};
 const approve=async(q,level='ask',who='builder_session_ok')=>{const r=await raw('assistantApprove',{...q.params,level,confirm:true},who);assert.equal(r.status,200,r.message);return new URL(r.redirectUrl);};
 const exchange=(q,code,extra={})=>token({grant_type:'authorization_code',code,client_id:q.app.client_id,redirect_uri:q.params.redirect_uri,code_verifier:q.verifier,resource:SITE+'/assistant',...(q.app.client_secret?{client_secret:q.app.client_secret}:{}),...extra});
 const connect=async(level='ask',{uri=CLAUDE,who='builder_session_ok',extra}={})=>{const q=await request(uri,extra),url=await approve(q,level,who),keys=await exchange(q,url.searchParams.get('code'));assert.equal(keys.status,200,JSON.stringify(keys));return {q,keys,code:url.searchParams.get('code'),url};};
 const rpc=async(access,method,params={},headers={})=>{const r=await site(new Request(SITE+'/assistant',{method:'POST',headers:{'Content-Type':'application/json',...(access?{Authorization:'Bearer '+access}:{}),...headers},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}));const text=await r.text();return {status:r.status,headers:r.headers,body:text?JSON.parse(text):null};};
 const tool=async(access,name,args={})=>{const r=await rpc(access,'tools/call',{name,arguments:args});if(!r.body?.result)return {status:r.status,refused:true,...r.body};return {error:r.body.result.isError,...JSON.parse(r.body.result.content[0].text)};};
 const refresh=(c,value=c.keys.refresh_token)=>token({grant_type:'refresh_token',refresh_token:value,client_id:c.q.app.client_id,...(c.q.app.client_secret?{client_secret:c.q.app.client_secret}:{})});
 const need=(await call('createTask',{title:'Interview five customers',brief,visibility:'public',skills:['research']})),secret=await call('createTask',{title:'Secret launch plan',brief});
 return {site,raw,call,register,token,request,approve,exchange,connect,rpc,tool,refresh,need,secret,state:()=>state,pass:ms=>{time+=ms;},approvedPeople};
}
test('each of the four assistants can register, be approved and connect',async()=>{
 const s=await setup();
 for(const [name,uri] of Object.entries(CALLBACKS)){
  const extra=name==='Gemini'?{token_endpoint_auth_method:'client_secret_post'}:{},q=await s.request(uri,extra),review=await s.call('assistantReview',q.params,'builder_session_ok');
  assert.equal(review.assistant,name);assert.equal(review.returnsTo,new URL(uri).hostname);
  const c=await s.connect('look',{uri,extra});assert.equal(c.url.origin+c.url.pathname,uri);assert.equal(c.url.searchParams.get('state'),'st&te=1');assert.equal(c.url.searchParams.get('iss'),SITE);
  const init=await s.rpc(c.keys.access_token,'initialize',{protocolVersion:'2025-06-18'});assert.equal(init.body.result.protocolVersion,'2025-06-18');
  const renewed=await s.refresh(c);assert.equal(renewed.status,200,name);assert.equal((await s.rpc(renewed.access_token,'ping')).status,200);
 }
 assert.equal((await s.call('list',{},'builder_session_ok')).assistants.connections.length,5);
});
test('assistants find out how to sign in from the address alone',async()=>{
 const s=await setup(),first=await s.rpc(null,'initialize');assert.equal(first.status,401);
 const where=/resource_metadata="([^"]+)"/.exec(first.headers.get('www-authenticate'))[1],about=await (await s.site(new Request(where))).json();assert.equal(about.resource,SITE+'/assistant');
 const server=await (await s.site(new Request(about.authorization_servers[0]+'/.well-known/oauth-authorization-server'))).json();
 assert.equal(server.issuer,about.authorization_servers[0]);assert.deepEqual(server.code_challenge_methods_supported,['S256']);assert.ok(server.token_endpoint_auth_methods_supported.includes('none'));assert.equal(server.registration_endpoint,SITE+'/oauth/register');
 assert.ok(require('node:fs').existsSync(require('node:path').join(__dirname,'..',new URL(server.authorization_endpoint).pathname)));
 const opened=await s.site(new Request(SITE+'/assistant',{headers:{Accept:'text/html'}}));assert.equal(opened.headers.get('location'),'/connect-agent.html');
 assert.equal((await s.site(new Request(SITE+'/assistant'))).status,401);
 // The older public discovery endpoint still needs no sign-in, so it must not advertise one.
 assert.equal((await s.site(new Request(SITE+'/.well-known/oauth-protected-resource'))).status,404);
});
test('only approved return addresses can register, whatever the app calls itself',async()=>{
 const s=await setup();
 for(const bad of ['https://evil.test/cb','https://claude.ai.evil.test/api/mcp/auth_callback','https://claude.ai/api/mcp/auth_callback?x=1','http://claude.ai/api/mcp/auth_callback','https://claude.ai/api/mcp/auth_callback/../../x','https://chatgpt.com/connector/oauth/a/b','https://grok.com/','https://oauth-redirect-test.googleusercontent.com/r/abc','https://www.cursor.com/agents/mcp/oauth/callback#x','javascript:alert(1)'])assert.equal((await s.register([bad],{client_name:'Claude'})).error,'invalid_redirect_uri',bad);
 for(const input of [null,[],{},{redirect_uris:'x'},{redirect_uris:[null,5]}]){const r=await s.site(new Request(SITE+'/oauth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}));assert.equal(r.status,400);}
 const google=['sandbox-','test-',''].flatMap(h=>['r','a'].map(p=>'https://oauth-redirect'+(h?'-'+h.slice(0,-1):'')+'.googleusercontent.com/'+p+'/user_bound_1')),g=await s.register(google,{token_endpoint_auth_method:'client_secret_post'});
 assert.deepEqual(g.redirect_uris,google.slice(4));assert.ok(g.client_secret);
 const before=JSON.stringify(s.state());for(let i=0;i<20;i++)await s.register([CLAUDE]);assert.equal(JSON.stringify(s.state()),before,'registering stores nothing');
});
test('a tampered or mismatched connection request is refused before anyone can approve it',async()=>{
 const s=await setup(),q=await s.request(),[a,body,sig]=q.app.client_id.split('.'),forged=Buffer.from(JSON.stringify({r:['https://evil.test/cb'],m:'none',t:1})).toString('base64url');
 for(const change of [{client_id:[a,forged,sig].join('.')},{client_id:'fbc.x.y'},{client_id:undefined},{redirect_uri:CALLBACKS.ChatGPT},{redirect_uri:'https://evil.test/cb'},{response_type:'token'},{code_challenge_method:'plain'},{code_challenge:undefined},{resource:'https://elsewhere.test'},{state:'x'.repeat(5000)}])for(const op of ['assistantReview','assistantApprove','assistantDecline']){const r=await s.raw(op,{...q.params,level:'ask',confirm:true,...change},'builder_session_ok');assert.equal(r.status,400,JSON.stringify(change));assert.equal(r.redirectUrl,undefined);}
 assert.equal((await s.raw('assistantApprove',{...q.params,level:'everything',confirm:true})).status,400);assert.equal((await s.raw('assistantApprove',{...q.params,level:'ask'})).status,400);
 const no=await s.raw('assistantDecline',q.params);assert.equal(new URL(no.redirectUrl).searchParams.get('error'),'access_denied');assert.equal(new URL(no.redirectUrl).searchParams.get('code'),null);
});
test('approval codes work once, briefly, and only for the app that asked',async()=>{
 const s=await setup(),q=await s.request(),code=(await s.approve(q)).searchParams.get('code');
 const thief=await s.request();assert.equal((await s.exchange(thief,code)).error,'invalid_grant');
 for(const extra of [{code_verifier:'x'.repeat(43)},{code_verifier:''},{redirect_uri:CALLBACKS.Grok},{code:'guess'}])assert.equal((await s.exchange(q,code,extra)).error,'invalid_grant');
 assert.equal((await s.exchange(q,code,{client_id:'fbc.a.b'})).error,'invalid_client');assert.equal((await s.exchange(q,code,{resource:'https://elsewhere.test'})).error,'invalid_target');
 const keys=await s.exchange(q,code);assert.equal(keys.status,200);
 assert.equal((await s.exchange(q,code)).error,'invalid_grant');assert.equal((await s.rpc(keys.access_token,'ping')).status,401,'a reused code closes the connection');
 const late=await s.request(),old=(await s.approve(late)).searchParams.get('code');s.pass(5*60000+1);assert.equal((await s.exchange(late,old)).error,'invalid_grant');
});
test('approval codes and keys are never stored in readable form',async()=>{
 const s=await setup(),c=await s.connect(),saved=JSON.stringify(s.state());for(const v of [c.code,c.keys.access_token,c.keys.refresh_token,c.q.app.client_id])assert.ok(!saved.includes(v));
 const q=await s.request(),key=crypto.randomUUID(),p={...q.params,level:'ask',confirm:true},first=await s.raw('assistantApprove',p,'builder_session_ok',key),again=await s.raw('assistantApprove',p,'builder_session_ok',key);assert.ok(first.redirectUrl);assert.equal(again.redirectUrl,undefined);
});
test('confidential apps must prove who they are',async()=>{
 const s=await setup(),q=await s.request(CALLBACKS.Gemini,{token_endpoint_auth_method:'client_secret_post'}),code=(await s.approve(q)).searchParams.get('code');
 for(const client_secret of ['','wrong'])assert.equal((await s.exchange(q,code,{client_secret})).status,401);
 const basic={Authorization:'Basic '+Buffer.from(encodeURIComponent(q.app.client_id)+':'+encodeURIComponent(q.app.client_secret)).toString('base64')};
 const keys=await s.token({grant_type:'authorization_code',code,redirect_uri:q.params.redirect_uri,code_verifier:q.verifier},basic);assert.equal(keys.status,200);
 const r=await s.refresh({q,keys});assert.equal(r.refresh_token,keys.refresh_token,'Google keeps one refresh key');s.pass(3*3600000);assert.equal((await s.refresh({q,keys})).status,200);
});
test('refresh keys are replaced, tolerate a quick retry, and close the connection when replayed later',async()=>{
 const s=await setup(),c=await s.connect(),one=await s.refresh(c);assert.notEqual(one.refresh_token,c.keys.refresh_token);
 const retry=await s.refresh(c);assert.equal(retry.status,200);assert.equal((await s.rpc(one.access_token,'ping')).status,200);assert.equal((await s.refresh(c,one.refresh_token)).status,200);
 const other=await s.request();assert.equal((await s.token({grant_type:'refresh_token',refresh_token:retry.refresh_token,client_id:other.app.client_id})).error,'invalid_grant');
 s.pass(61000);assert.equal((await s.refresh(c)).error,'invalid_grant');assert.equal((await s.refresh(c,retry.refresh_token)).error,'invalid_grant');assert.equal((await s.rpc(retry.access_token,'ping')).status,401);
});
test('access ends after an hour, after 90 unused days, and when membership ends',async()=>{
 const s=await setup(),c=await s.connect();s.pass(3600001);const expired=await s.rpc(c.keys.access_token,'ping');assert.equal(expired.status,401);assert.match(expired.headers.get('www-authenticate'),/invalid_token/);
 const next=await s.refresh(c);assert.equal((await s.rpc(next.access_token,'ping')).status,200);
 s.approvedPeople.delete('b@example.test');assert.equal((await s.rpc(next.access_token,'ping')).status,401);assert.equal((await s.refresh(c,next.refresh_token)).error,'invalid_grant');s.approvedPeople.add('b@example.test');
 const d=await s.connect();s.pass(90*86400000+1);assert.equal((await s.refresh(d)).error,'invalid_grant');
});
test('an assistant key is never accepted as the person',async()=>{
 const s=await setup(),c=await s.connect('send');
 for(const t of [c.keys.access_token,c.keys.refresh_token])for(const op of ['list','createTask','assistantApprove','setAssistantLevel','grant'])assert.equal((await s.raw(op,{},t)).status,401);
 const jwt=claims=>['e30',Buffer.from(JSON.stringify(claims)).toString('base64url'),'builder_session_ok'].join('.');
 assert.equal((await s.raw('list',{},jwt({sub:'b'}))).status,200);assert.equal((await s.raw('list',{},jwt({sub:'b',client_id:'some-app'}))).status,401);
 const grant=await s.raw('grant',{taskId:s.need.id,actions:['read'],maxActions:5,maxTaskMinutes:60,expiresInMinutes:5});const id=Object.keys(s.state().assistants.connections)[0];
 for(const op of ['assistantApprove','setAssistantLevel','disconnectAssistant','decideAssistantRequest'])assert.equal((await s.raw(op,{connectionId:id,level:'send'},grant.agentToken)).error,'human_required');
});
test('looking shows only what the member may see, and nothing can be done',async()=>{
 const s=await setup(),{keys}=await s.connect('look'),a=keys.access_token,names=(await s.rpc(a,'tools/list')).body.result.tools;
 assert.ok(names.every(t=>t.annotations.readOnlyHint));assert.equal(names.length,6);
 assert.equal((await s.tool(a,'read_opportunity',{opportunityId:s.need.id})).title,'Interview five customers');
 assert.equal((await s.tool(a,'read_opportunity',{opportunityId:s.secret.id})).error,'not_found');
 const mine=await s.call('interest',{taskId:s.need.id,note:'Hello'},'builder_session_ok'),other=await s.connect('look',{who:'other_session_okay'});
 assert.equal((await s.tool(a,'read_conversation',{collaborationId:mine.id})).openingNote.from,'this member');assert.equal((await s.tool(other.keys.access_token,'read_conversation',{collaborationId:mine.id})).error,'not_found');
 for(const name of ['my_work','my_matches','find_people','find_opportunities']){const r=await s.tool(a,name);assert.equal(r.error,false,name);const text=JSON.stringify(r);assert.doesNotMatch(text,/Secret launch plan|example\.test/);}
 for(const name of ['offer_help','send_message','draft_need','accept','review','grant','publishPerson','constructor'])assert.equal((await s.tool(a,name,{})).refused,true,name);
});
test('by default everything waits for the member, who sees the exact words',async()=>{
 const s=await setup(),{keys}=await s.connect('ask'),a=keys.access_token,args={opportunityId:s.need.id,note:'I can run these interviews.'};
 assert.equal((await s.tool(a,'offer_help',args)).status,'waiting_for_approval');assert.equal((await s.tool(a,'offer_help',args)).status,'waiting_for_approval');
 assert.equal(Object.keys(s.state().contributions).length,0);let list=(await s.call('list',{},'builder_session_ok')).assistants.requests;assert.equal(list.length,1,'a retry does not ask twice');assert.equal(list[0].text,args.note);assert.match(list[0].title,/Interview five customers/);
 assert.equal((await s.call('list')).assistants.requests.length,0);assert.equal((await s.raw('decideAssistantRequest',{requestId:list[0].id,approve:true})).status,404,'nobody else can answer it');
 await s.call('decideAssistantRequest',{requestId:list[0].id,approve:true},'builder_session_ok');const c=Object.values(s.state().contributions)[0];assert.equal(c.note,args.note);assert.equal(c.builderId,'b');
 assert.equal((await s.raw('decideAssistantRequest',{requestId:list[0].id,approve:true},'builder_session_ok')).status,409);
 await s.tool(a,'send_message',{collaborationId:c.id,text:'One question'});await s.call('message',{contributionId:c.id,expectedVersion:1,text:'Meanwhile'});
 list=(await s.call('list',{},'builder_session_ok')).assistants.requests;await s.call('decideAssistantRequest',{requestId:list.find(r=>r.status==='waiting').id,approve:true},'builder_session_ok');assert.deepEqual(s.state().contributions[c.id].messages.map(m=>m.text),['Meanwhile','One question']);
 const draft={title:'Logo refresh',...brief,skills:['design']};assert.equal((await s.tool(a,'draft_need',draft)).status,'waiting_for_approval');
 const request=(await s.call('list',{},'builder_session_ok')).assistants.requests.find(r=>r.status==='waiting');assert.ok(request.details.some(([k,v])=>k==='outside'&&v==='No private access'));
 await s.call('decideAssistantRequest',{requestId:request.id,approve:true},'builder_session_ok');const task=Object.values(s.state().tasks).find(t=>t.title==='Logo refresh');assert.equal(task.visibility,'private');assert.equal(task.ownerId,'b');
 await s.tool(a,'send_message',{collaborationId:c.id,text:'Declined words'});const last=(await s.call('list',{},'builder_session_ok')).assistants.requests.find(r=>r.status==='waiting');await s.call('decideAssistantRequest',{requestId:last.id,approve:false},'builder_session_ok');assert.ok(!JSON.stringify(s.state().contributions).includes('Declined words'));
});
test('sending directly is marked, limited each day, and never covers new needs',async()=>{
 const s=await setup(),{keys}=await s.connect('send',{uri:CALLBACKS.ChatGPT}),a=keys.access_token;
 assert.equal((await s.tool(a,'offer_help',{opportunityId:s.need.id,note:'I can help.'})).status,'sent');const c=Object.values(s.state().contributions)[0];assert.equal(c.assistant,'ChatGPT');
 for(let i=0;i<9;i++)assert.equal((await s.tool(a,'send_message',{collaborationId:c.id,text:'Message '+i})).status,'sent');
 assert.equal((await s.tool(a,'send_message',{collaborationId:c.id,text:'Message 8'})).status,'already_sent');assert.equal((await s.tool(a,'send_message',{collaborationId:c.id,text:'One too many'})).status,'waiting_for_approval');
 const messages=s.state().contributions[c.id].messages;assert.equal(messages.length,9);assert.ok(messages.every(m=>m.assistant==='ChatGPT'));
 const events=(await s.call('activity',{taskId:s.need.id})).filter(e=>e.actorId==='b');assert.ok(events.length&&events.every(e=>e.grantId==='assistant'));
 assert.equal((await s.tool(a,'draft_need',{title:'X',...brief})).status,'waiting_for_approval');
 await s.call('blockParticipant',{contributionId:c.id,blocked:true});s.pass(86400001);const fresh=await s.refresh({q:{app:{client_id:'x'}},keys});assert.equal(fresh.error,'invalid_client');
});
test('blocked members, bad details and floods are refused',async()=>{
 const s=await setup(),c=await s.call('interest',{taskId:s.need.id,note:'Hello'},'builder_session_ok');await s.call('blockParticipant',{contributionId:c.id,blocked:true});
 for(const level of ['ask','send']){const {keys}=await s.connect(level),r=await s.tool(keys.access_token,'send_message',{collaborationId:c.id,text:'Hi'});assert.equal(r.error,'forbidden');}
 const {keys}=await s.connect('ask'),a=keys.access_token;
 for(const [name,args] of [['send_message',{collaborationId:c.id}],['send_message',{collaborationId:c.id,text:'x'.repeat(1501)}],['send_message',{collaborationId:c.id,text:'x',asUser:'f'}],['find_people',{limit:500}],['find_people',{skills:'x'}],['draft_need',{title:'X',...brief,compensation:'unpaid'}],['draft_need',{title:'X',...brief,compensation:'paid'}],['read_opportunity',{opportunityId:'__proto__'}]])assert.ok((await s.tool(a,name,args)).error,name);
 for(let i=0;i<20;i++)assert.equal((await s.tool(a,'draft_need',{title:'Need '+i,...brief})).status,'waiting_for_approval');assert.equal((await s.tool(a,'draft_need',{title:'Need 21',...brief})).error,'quota');
 let limited=0;for(let i=0;i<130;i++)if((await s.rpc(a,'ping')).status===429)limited++;assert.ok(limited>0);
 const big=await s.site(new Request(SITE+'/assistant',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+a},body:'x'.repeat(20001)}));assert.equal(big.status,413);
});
test('the member can change or end access and it takes effect at once',async()=>{
 const s=await setup(),{keys}=await s.connect('send'),a=keys.access_token,id=(await s.call('list',{},'builder_session_ok')).assistants.connections[0].id;
 for(const op of ['setAssistantLevel','disconnectAssistant'])assert.equal((await s.raw(op,{connectionId:id,level:'look'},'founder_session_ok')).status,404);
 await s.call('setAssistantLevel',{connectionId:id,level:'look'},'builder_session_ok');assert.equal((await s.tool(a,'offer_help',{opportunityId:s.need.id,note:'x'})).refused,true);
 await s.call('setAssistantLevel',{connectionId:id,level:'ask'},'builder_session_ok');await s.tool(a,'offer_help',{opportunityId:s.need.id,note:'x'});
 await s.call('disconnectAssistant',{connectionId:id},'builder_session_ok');assert.equal((await s.rpc(a,'ping')).status,401);assert.equal((await s.token({grant_type:'refresh_token',refresh_token:keys.refresh_token,client_id:'x'})).status,401);
 const after=(await s.call('list',{},'builder_session_ok')).assistants;assert.equal(after.connections.length,0);assert.equal(after.requests[0].status,'cancelled');assert.equal((await s.raw('decideAssistantRequest',{requestId:after.requests[0].id,approve:true},'builder_session_ok')).status,409);
 const first=await s.connect(),second=await s.connect();assert.equal((await s.rpc(first.keys.access_token,'ping')).status,401,'connecting again replaces the earlier connection');
 const out=await s.site(new Request(SITE+'/oauth/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:second.keys.refresh_token})}));assert.equal(out.status,200);assert.equal((await s.rpc(second.keys.access_token,'ping')).status,401);
});
