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
 assert.equal(has('2027-04-18T03:59:00Z'),true);assert.equal(has('2027-04-18T04:01:00Z'),false);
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
test('the pitch page states the confirmed facts and prize without promising an open application',()=>{
 const s=fs.readFileSync('pitch.html','utf8');assert.match(s,/April 17, 2027/);assert.match(s,/Applications are not open yet/);assert.deepEqual([...new Set(s.match(/\$\s?\d+/g))],[require('../pitch-settings.js').settings.prize]);
 assert.ok(fs.readFileSync('sitemap.xml','utf8').includes('/pitch.html'));
});
test('a weekly session links to its own Meetup page when we have it, and to the full list when we do not',()=>{
 const by=Object.fromEntries(events.upcoming(new Date('2026-12-25T17:00:00Z')).map(e=>[e.id,e.rsvpLink]));
 assert.equal(by['scale-up-sunday-2026-12-27'],'https://www.meetup.com/dmv_builders/events/317739414/');
 assert.equal(by['late-night-code-connect-2027-01-12'],'https://www.meetup.com/dmv_builders/events/317941292/');
 assert.equal(by['scale-up-sunday-2027-01-17'],events.LINKS.meetupEvents);
});
test('calendar links and files agree with the schedule, stay in Eastern time and never share the call link',()=>{
 for(const e of events.next(new Date('2026-12-25T17:00:00Z'))){
  const link=events.googleCalendar(e);if(!e.clock&&!e.allDay){assert.equal(link,null);continue;}
  const q=new URL(link).searchParams,ics=fs.readFileSync('assets/calendar/'+e.series+'.ics','utf8'),d=e.date.replace(/-/g,'');
  if(e.clock){assert.equal(q.get('dates'),d+'T'+e.clock[0]+'/'+d+'T'+e.clock[1]);assert.equal(q.get('ctz'),'America/New_York');assert.equal(q.get('recur'),'RRULE:FREQ=WEEKLY');assert.ok(ics.includes('DTSTART;TZID=America/New_York:'+d+'T'+e.clock[0]));assert.match(ics,/RRULE:FREQ=WEEKLY/);}
  else{assert.equal(q.get('dates'),'20270417/20270418');assert.match(ics,/DTSTART;VALUE=DATE:20270417/);}
  assert.doesNotMatch(link+ics,/meet\.google\.com/);assert.ok(ics.split('\r\n').every(l=>l.length<=75));
 }
});
test('the pitch email box sends only the address for the pitch list, once, and says what happened',async()=>{
 const vm=require('node:vm'),page=status=>{const nodes={},sent=[],get=id=>nodes[id]??={value:'',textContent:'',hidden:false,listeners:{},addEventListener(k,f){this.listeners[k]=f;},reportValidity:()=>true,reset(){},focus(){}};
  vm.runInNewContext(fs.readFileSync('pitch-updates.js','utf8'),{document:{getElementById:get},AbortSignal,fetch:async(u,o)=>{sent.push(JSON.parse(o.body));return new Response('{"received":true}',{status});}});get('pitchEmail').value=' a@example.invalid ';return {get,sent,go:()=>get('pitchForm').listeners.submit({preventDefault(){}})};};
 const ok=page(200);await Promise.all([ok.go(),ok.go()]);assert.deepEqual(ok.sent,[{email:'a@example.invalid',list:'pitch',consent:true}]);assert.match(ok.get('pitchStatus').textContent,/on the list/);assert.equal(ok.get('pitchForm').hidden,true);
 const busy=page(429);await busy.go();assert.match(busy.get('pitchStatus').textContent,/nothing was saved/);assert.equal(busy.get('pitchForm').hidden,false);
 const html=fs.readFileSync('pitch.html','utf8');assert.doesNotMatch(html.match(/<input id="pitchEmail"[^>]*>/)[0],/ name=/);
});
