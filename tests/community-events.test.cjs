const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const events=require('../community-events.js');
test('weekly sessions keep their weekday across a daylight-saving change and use the Eastern date',()=>{
 const list=events.upcoming(new Date('2027-03-08T04:30:00Z'),4); // Still Sunday, March 7 in Eastern time.
 const day=iso=>new Date(iso+'T12:00:00Z').getUTCDay();
 const sundays=list.filter(e=>e.title==='Scale Up Sunday'),tuesdays=list.filter(e=>e.title==='Late Night Code & Connect');
 assert.deepEqual(sundays.map(e=>e.date),['2027-03-07','2027-03-14','2027-03-21','2027-03-28']);
 assert.ok(tuesdays.length===4&&tuesdays.every(e=>day(e.date)===2));
});
test('dated events stay through their day in Eastern time, then drop off',()=>{
 const has=when=>events.next(new Date(when)).some(e=>e.id==='pitch-competition-2027');
 assert.equal(has('2027-02-28T04:59:00Z'),true);assert.equal(has('2027-02-28T05:01:00Z'),false);
});
test('weekly sessions are described as recorded Google Meet calls everywhere',()=>{
 for(const e of events.next().filter(e=>e.repeats))assert.match(e.location,/Google Meet.*recorded/);
 for(const f of ['calendar.html','questions.html'])assert.match(fs.readFileSync(f,'utf8'),/Google Meet[^<]*recorded/,f);
 for(const f of ['community-events.js','calendar.html','questions.html'])assert.doesNotMatch(fs.readFileSync(f,'utf8'),/voice room/i,f);
});
test('events are sorted, have unique IDs and link to a real destination',()=>{
 const list=events.upcoming(new Date('2026-12-24T17:00:00Z'));
 assert.deepEqual(list.map(e=>e.date),list.map(e=>e.date).sort());assert.equal(new Set(list.map(e=>e.id)).size,list.length);
 for(const e of list){if(e.detailsPage)assert.ok(fs.existsSync(e.detailsPage));else assert.match(e.rsvpLink,/^https:\/\/www\.meetup\.com\/dmv_builders\//);}
});
test('public directories contain no invented people, companies or events',()=>{
 for(const n of ['profiles','business','marketplace','jobs','mentors','help','funding','podcasts','collaborate','resources','calendar','platform']){
  const s=fs.readFileSync(n+'.js','utf8');assert.doesNotMatch(s,/Demo (?:Member|Startup|Advisor|founder|mentor)|example\.(?:com|invalid)|Showing sample/,n);
 }
});
test('an empty directory explains itself and hides its search tools; a populated one is untouched',()=>{
 const run=total=>{const toolbar={hidden:false},meta={textContent:'3 mentors'},text={textContent:'No match'};
  const document={getElementById:id=>id==='resultsMeta'?meta:null,querySelector:q=>q==='.toolbar'?toolbar:q==='#emptyState p'?text:null,querySelectorAll:()=>[],addEventListener(){}};
  const window={addEventListener(){}};vm.runInNewContext(fs.readFileSync('script.js','utf8'),{document,window,localStorage:{getItem:()=>null},setTimeout(){}});
  window.FBDirectoryEmpty(total,'None yet.');return {toolbar,meta,text};};
 const none=run(0);assert.equal(none.toolbar.hidden,true);assert.equal(none.text.textContent,'None yet.');
 const some=run(3);assert.equal(some.toolbar.hidden,false);assert.equal(some.text.textContent,'No match');
});
test('the pitch page states the confirmed facts without promising an open application or a prize amount',()=>{
 const s=fs.readFileSync('pitch.html','utf8');assert.match(s,/February 27, 2027/);assert.match(s,/Applications are not open yet/);assert.doesNotMatch(s,/\$\s?\d/);
 assert.ok(fs.readFileSync('sitemap.xml','utf8').includes('/pitch.html'));
});
