const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const mail={from:'F&B <team@example.test>',to:['a@example.invalid'],reply_to:['team@example.test'],subject:'Hello',text:'Hi',html:'<p>Hi</p>'};
async function setup(results=[],options={}){
 const {createGmail}=await import('../supabase/functions/fb-auth-email/gmail.mjs'),opened=[],sent=[];let closed=0;
 const createTransport=o=>{opened.push(o);return {sendMail:async m=>{sent.push(m);const r=results.shift();if(r==='hang')return new Promise(()=>{});if(r)throw r;},close(){closed++;}};};
 return {gmail:createGmail({createTransport,address:'team@example.test',password:'abcd efgh ijkl mnop',...options}),opened,sent,closed:()=>closed};
}
test('mail goes to Gmail over an encrypted connection, with a stable id',async()=>{
 const s=await setup();await s.gmail.send(mail,'fb-key');
 assert.deepEqual([s.opened[0].host,s.opened[0].port,s.opened[0].secure],['smtp.gmail.com',465,true]);assert.deepEqual(s.opened[0].auth,{user:'team@example.test',pass:'abcdefghijklmnop'});
 assert.equal(s.sent[0].messageId,'<fb-key@example.test>');assert.deepEqual(s.sent[0].replyTo,mail.reply_to);assert.deepEqual(s.sent[0].to,mail.to);assert.equal(s.closed(),1);
});
test('only a connection that never opened is tried again, and errors never repeat private details',async()=>{
 const once=await setup([Object.assign(Error('x'),{command:'CONN',code:'ESOCKET'})]);await once.gmail.send(mail,'k');assert.equal(once.sent.length,2);
 for(const [error,shown] of [[Object.assign(Error('a@example.invalid refused, pass abcdefghijklmnop'),{code:'EAUTH',responseCode:535,command:'AUTH PLAIN'}),'Email delivery unconfirmed EAUTH 535'],[Object.assign(Error('cut off'),{code:'a@example.invalid',command:'DATA'}),'Email delivery unconfirmed']]){
  const s=await setup([error]);await assert.rejects(s.gmail.send(mail,'k'),e=>e.message===shown);assert.equal(s.sent.length,1);assert.equal(s.closed(),1);
 }
 const slow=await setup(['hang'],{timeout:20});await assert.rejects(slow.gmail.send(mail,'k'),/ETIMEDOUT/);assert.equal(slow.sent.length,1);
});
test('nothing is sent without a complete app password, and both copies match',async()=>{
 for(const password of [undefined,'','my normal password!','abcd efgh']){const s=await setup([],{password});assert.equal(s.gmail.ready,false);await assert.rejects(s.gmail.send(mail,'k'),/unavailable/);assert.equal(s.opened.length,0);}
 const read=f=>fs.readFileSync('supabase/functions/'+f+'/gmail.mjs','utf8');assert.equal(read('fb-auth-email'),read('fb-beta-access'));
});
