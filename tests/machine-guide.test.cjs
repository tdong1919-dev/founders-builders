const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const events=require('../community-events.js'),read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const schema=page=>JSON.parse(read(page).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
test('the guide and event list for AI match the schedule, and never share a call link',async()=>{
 const {guide,eventsFeed}=await import('../scripts/machine-guide.mjs'),text=guide(),feed=eventsFeed();
 assert.deepEqual(feed.weekly.map(e=>[e.title,e.day,e.startTime,e.endTime]),[['Scale Up Sunday','Sunday','14:00','14:30'],['Late Night Code & Connect','Tuesday','20:30','21:30']]);
 for(const e of [...events.WEEKLY,...events.DATED])assert.ok(text.includes(e.title));
 assert.doesNotMatch(text+JSON.stringify(feed),/meet\.google\.com|@|JIDOKA/i);
});
test('every address in the guide is a page, file or route we publish',async()=>{
 const {buildSite}=await import('../scripts/build-site.mjs'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'fb-guide-')),out=path.join(temp,'site');
 buildSite({root:path.join(__dirname,'..'),out,generated:path.join(temp,'generated')});
 const text=fs.readFileSync(path.join(out,'llms.txt'),'utf8'),routes=['/opportunities/','/people/','/mcp','/assistant'];
 for(const [,p] of text.matchAll(/https:\/\/community\.foundersandbuilders\.workers\.dev([^)\s]*)/g))assert.ok(routes.includes(p)||fs.existsSync(path.join(out,p)),p);
 assert.equal(JSON.parse(fs.readFileSync(path.join(out,'events.json'),'utf8')).weekly.length,2);fs.rmSync(temp,{recursive:true});
});
test('search and AI data on the pages says only what the pages say',()=>{
 const faq=schema('questions.html')['@graph'].find(x=>x['@type']==='FAQPage'),shown=(read('questions.html').match(/<details class="fold">/g)||[]).length;
 assert.equal(faq.mainEntity.length,shown);assert.ok(faq.mainEntity.every(q=>q.name&&q.acceptedAnswer.text&&!/[<>]/.test(q.acceptedAnswer.text)));
 const pitch=schema('pitch.html')['@graph'].find(x=>x['@type']==='Event');assert.equal(pitch.startDate,'2027-02-27');assert.equal(pitch.offers,undefined);
 assert.equal(schema('calendar.html')['@graph'].filter(x=>x['@type']==='EventSeries').length,2);
});
test('the live entry answers look-ups from the published files',async()=>{
 const s=read('sandbox/live-entry.mjs');for(const n of ['agent-connection.json','a2a-agent-card.json','events.json'])assert.ok(s.includes(n));
});
