const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8'),retired=require('../scripts/retired-pages.json');
const PAGES=['404','about','assistant-approve','beta-access','calendar','cloud-workspace','community','connect-agent','pitch','pitch-apply','post','privacy','project-preview','questions','quick-tour','report-listing','resources','terms'].map(n=>n+'.html');
const part=(html,tag)=>html.match(new RegExp('<'+tag+' class="(?:bar|foot)">[\\s\\S]*?</'+tag+'>'))?.[0].replaceAll(' aria-current="page"','');
test('every social page shares one bar and one footer, including the pages the server builds',async()=>{
 const {createPublicDirectory,createPeopleDirectory}=await import('../sandbox/public-directory.mjs'),empty={fetcher:async()=>Response.json({data:{items:[],nextOffset:null}})};
 const served=[await createPublicDirectory(empty)(new Request('https://site.test/opportunities/')),await createPeopleDirectory(empty)(new Request('https://site.test/people/'))];
 const [work,people]=await Promise.all(served.map(r=>r.text())),bar=part(work,'header'),foot=part(work,'footer');assert.ok(bar&&foot);
 for(const [name,html] of [['people',people],...PAGES.map(n=>[n,read(n)])]){assert.equal(part(html,'header'),bar,name);assert.equal(part(html,'footer'),foot,name);assert.match(html,/<body class="feed">/,name);assert.match(html,/feed\.css"/,name);assert.match(html,/navigation\.js/,name);assert.equal((html.match(/<h1/g)||[]).length>0,true,name);assert.equal((html.match(/<main id="main/g)||[]).length,1,name);}
 assert.deepEqual([...bar.match(/<nav[\s\S]*?<\/nav>/)[0].matchAll(/href="([^"#]+)"(?: class="[^"]*")?>/g)].map(m=>m[1]),['/community.html','/opportunities/','/post.html','/people/','/cloud-workspace.html']);
 assert.match(work,/<a href="\/opportunities\/" aria-current="page">/);assert.match(people,/<a href="\/people\/" aria-current="page">/);
});
test('nothing on the live site is left in the old look by accident',()=>{
 for(const name of PAGES)assert.ok(!retired[name],name);
 const icons=new Set([...read('assets/feed/icons.svg').matchAll(/<symbol id="([^"]+)"/g)].map(m=>m[1]));
 for(const name of PAGES)for(const [,icon] of read(name).matchAll(/icons\.svg#([a-z]+)/g))assert.ok(icons.has(icon),name+' '+icon);
});
test('made-up people are labelled and the feed invents no activity',()=>{
 const feed=read('community.html');assert.match(feed,/Maria[\s\S]{0,300}>Example</);assert.doesNotMatch(feed,/\d+ (likes|comments|members|followers)/i);assert.match(read('quick-tour.html'),/Maria and Alex are made up/);
});
test('feed cards show a price, a time and steady initials without trusting member text',()=>{
 const {time,initials,hue,pay}=require('../feed.js');
 assert.equal(pay({compensation:'paid',exchange:{paymentAmount:'150.00',paymentCurrency:'USD'}}),'$150');assert.equal(pay({compensation:'paid',exchange:{paymentAmount:'<b>'}}),'Paid');assert.equal(pay({compensation:'nonmonetary'}),'Swap');
 assert.equal(time(60),'1 hour');assert.equal(time(90),'1 hr 30 min');assert.equal(time(undefined),'');assert.equal(initials('Maria de Santos'),'MD');assert.equal(initials('<script>'),'?');assert.equal(hue('p1'),hue('p1'));
 assert.doesNotMatch(read('feed.js'),/innerHTML|localStorage|sessionStorage/);
});
test('Home keeps its plain event words while the feed gets date tiles',()=>{
 const run=className=>{const node=tag=>({tag,className:'',children:[],textContent:'',append(...c){this.children.push(...c);},setAttribute(){},hidden:true,classList:{contains:k=>className===k}}),list=node('ul');
  require('node:vm').runInNewContext(read('community-events.js'),{window:{document:{getElementById:id=>id==='nextEvents'?list:null,createElement:node}}});return list;};
 const home=run('next-events'),feed=run('dates');assert.equal(home.hidden,false);assert.ok(home.children.length&&feed.children.length);
 assert.deepEqual(home.children[0].children.map(c=>c.className||c.tag),['next-events__when','a','next-events__where']);assert.deepEqual(feed.children[0].children.map(c=>c.className),['day','dates__text']);
});
test('the feed wears the Founders & Builders brand and loads no outside fonts',()=>{
 const css=read('feed.css');assert.match(css,/#f5f2eb/);assert.match(css,/Georgia/);assert.doesNotMatch(css,/@font-face|https?:/);for(const name of PAGES)assert.match(read(name),/fb-monogram\.svg/,name);
});
