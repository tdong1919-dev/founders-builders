/* What runs on Cloudflare today, bundled as site.mjs. It sits in front of two modules already there: assistant.mjs
 * (member assistants) and worker.mjs (older routes, with a signing secret that is not in this repository).
 * Bundle: esbuild sandbox/live-entry.mjs --bundle --minify --format=esm --external:./assistant.mjs
 */
import {createPublicDirectory,createPeopleDirectory} from './public-directory.mjs';
import {createDiscoveryMcp} from './discovery-mcp.mjs';
import assistant from './assistant.mjs';
const redirects={'/about':'/about.html','/team':'/about.html','/contact':'/questions.html'};
const f=(...a)=>fetch(...a),directory=createPublicDirectory({fetcher:f}),people=createPeopleDirectory({fetcher:f});
// The look-up tools read the published files, so they always say what the site says.
const file=(env,name)=>async()=>{const r=await env.ASSETS.fetch(new Request('https://assets.local/'+name));if(!r.ok)throw Error(name);return r.json();};
const mcp=env=>createDiscoveryMcp({connection:file(env,'agent-connection.json'),card:file(env,'a2a-agent-card.json'),events:file(env,'events.json'),fetcher:f});
async function route(q,env,ctx){const url=new URL(q.url);
 if(url.pathname==='/mcp')return mcp(env)(q);
 if(redirects[url.pathname])return Response.redirect(new URL(redirects[url.pathname],url).href,302);
 if(/^\/(opportunities|builders|people|project)$/.test(url.pathname)){url.pathname+='/';q=new Request(url,q);}
 if(url.pathname==='/builders/'&&['GET','HEAD'].includes(q.method))return new Response(null,{status:302,headers:{Location:'/people/'+url.search}});
 if(/^\/(people|project)\//.test(url.pathname))return people(q);
 if(/^\/(opportunities|builders)\//.test(url.pathname))return directory(q);
 return assistant.fetch(q,env,ctx);}
export default {async fetch(q,env,ctx){const r=await route(q,env,ctx);
 if(r.status===404&&q.method==='GET'&&q.headers.get('accept')?.includes('text/html')&&!r.headers.get('content-type')?.includes('text/html')){
  const p=await env.ASSETS.fetch(new Request(new URL('/404.html',q.url),{headers:{accept:'text/html'}}));
  if(p.ok)return new Response(p.body,{status:404,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin'}});
 }return r;}};
