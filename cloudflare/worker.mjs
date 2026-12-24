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
 return routes(request);
}};
