// Draws the feed's pictures with the same dotted shapes and glowing dot as the home page.
// Run: node scripts/draw-dots.mjs   (writes assets/feed/*.svg)
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
const {shapes}=createRequire(import.meta.url)('../journey.js'),forms=shapes(),PI=Math.PI;
const line=(points,step)=>{const out=[];let left=0;for(let i=1;i<points.length;i++){const [a,b]=[points[i-1],points[i]],far=Math.hypot(b[0]-a[0],b[1]-a[1]);let d=left;for(;d<far;d+=step)out.push([a[0]+(b[0]-a[0])*d/far,a[1]+(b[1]-a[1])*d/far]);left=d-far;}return out;};
const arc=(cx,cy,rx,ry,from,to)=>Array.from({length:49},(_,i)=>{const a=from+(to-from)*i/48;return [cx+Math.cos(a)*rx,cy+Math.sin(a)*ry];});
// Two layers, icing, a plate, and a candle. Its flame is the glowing dot.
const cake=[[0,-.86],...line([[-.62,.1],[.62,.1],[.62,.66],[-.62,.66],[-.62,.1]],.066),...line([[-.4,-.36],[.4,-.36],[.4,.1]],.066),...line([[-.4,.1],[-.4,-.36]],.066),...line([[0,-.4],[0,-.68]],.066),...line([0,1,2,3].flatMap(i=>arc(-.465+i*.31,.12,.155,.14,PI,0)),.066),...line([[-.92,.78],[.92,.78]],.066)];
const day={ground:'#efe8db',dot:'#242421'},night={ground:'#201f1e',dot:'#f0e6d6'},dawn={ground:'#f7eadb',dot:'#242421'};
const beam='<defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ecc48c" stop-opacity="0"/><stop offset="1" stop-color="#ecc48c" stop-opacity=".34"/></linearGradient></defs><path d="M179 4l34 73a34 10 0 0 1-68 0z" fill="url(#b)"/>';
const tall={scale:128,y:128,high:250}; // The three story cards.
const pictures={table:[forms.table,night],stage:[forms.stage,night,{scale:92,y:88,under:beam}],cake:[cake,dawn,{y:96}],meet:[forms.meet,day],idea:[forms.bulb,dawn,{y:88}],and:[forms.and,day],ask:[forms.bubble,day],say:[forms.bubble,day,tall],agree:[forms.meet,night,tall],done:[forms.done,dawn,tall]};
for(const [name,[form,{ground,dot},{scale=74,y=90,high=180,under=''}={}]] of Object.entries(pictures)){
 const seen=new Set(),at=([px,py])=>[179+px*scale,y+py*scale].map(n=>+n.toFixed(1)),[gx,gy]=at(form[0]);
 const dots=form.slice(1).map(at).filter(p=>{const k=p.map(n=>Math.round(n/2)).join();return !seen.has(k)&&seen.add(k);}).map(([a,b])=>`M${a} ${b}h0`).join('');
 writeFileSync(new URL(`../assets/feed/${name}.svg`,import.meta.url),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 358 ${high}"><rect width="358" height="${high}" fill="${ground}"/>${under}<path d="${dots}" stroke="${dot}" stroke-width="3" stroke-linecap="round"/><circle cx="${gx}" cy="${gy}" r="17" fill="#cd803e" opacity=".14"/><circle cx="${gx}" cy="${gy}" r="11" fill="#cd803e" opacity=".28"/><circle cx="${gx}" cy="${gy}" r="5.5" fill="#c9803e"/></svg>\n`);
}
