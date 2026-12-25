/* Cloudflare adapter only. Static files are served first; this runs for everything else. */
import {createSiteRoutes} from '../sandbox/site-routes.mjs';
import settings from '../sandbox/generated/site-settings.mjs';
let routes;
const redirects={'/about':'/about.html','/team':'/about.html','/contact':'/questions.html','/favicon.ico':'/assets/brand/fb-connection-mark.svg'};
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname==='/')return env.ASSETS.fetch(new Request(new URL('/index.html',url),request));
 if(redirects[url.pathname])return Response.redirect(new URL(redirects[url.pathname],url).href,302);
 // Created per isolate, with fetch wrapped because Workers reject a detached global.
 routes??=createSiteRoutes({...settings,fetcher:(...args)=>fetch(...args)});
 const response=await routes(request);
 // A person who follows a wrong link gets a friendly page. Programs keep the short answer.
 if(response.status===404&&request.method==='GET'&&request.headers.get('accept')?.includes('text/html')&&!response.headers.get('content-type')?.includes('text/html')){
  const page=await env.ASSETS.fetch(new Request(new URL('/404.html',url),{headers:{accept:'text/html'}}));
  if(page.ok)return new Response(page.body,{status:404,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin'}});
 }
 return response;
}};
