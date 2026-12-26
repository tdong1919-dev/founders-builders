/* Pages and endpoints that need a server. Standard Request/Response only, so any host can run it. */
import {createPublicDirectory,createPeopleDirectory} from './public-directory.mjs';
import {createSandbox} from './a2a-handler.mjs';
import {createDiscoveryMcp} from './discovery-mcp.mjs';
const SITE='https://community.foundersandbuilders.workers.dev',BACKEND='https://ijvokvffhcvakaultzfk.supabase.co/functions/v1/fb-collaboration/assistant/';
/* Members connect ChatGPT, Claude, Gemini or Grok to SITE/assistant. These documents tell the assistant how to ask for access. */
const documents={
 '/.well-known/oauth-protected-resource/assistant':{resource:SITE+'/assistant',authorization_servers:[SITE],scopes_supported:['member'],bearer_methods_supported:['header'],resource_name:'Founders & Builders',resource_documentation:SITE+'/connect-agent.html',resource_policy_uri:SITE+'/privacy.html',resource_tos_uri:SITE+'/terms.html'},
 '/.well-known/oauth-authorization-server':{issuer:SITE,authorization_endpoint:SITE+'/assistant-approve.html',token_endpoint:SITE+'/oauth/token',registration_endpoint:SITE+'/oauth/register',revocation_endpoint:SITE+'/oauth/revoke',scopes_supported:['member'],response_types_supported:['code'],response_modes_supported:['query'],grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],token_endpoint_auth_methods_supported:['none','client_secret_post','client_secret_basic'],revocation_endpoint_auth_methods_supported:['none'],authorization_response_iss_parameter_supported:true,service_documentation:SITE+'/connect-agent.html'}
};
const forwarded={'/assistant':'mcp','/oauth/token':'token','/oauth/register':'register','/oauth/revoke':'revoke'};
async function forward(request,name,fetcher){
 const headers={};for(const k of ['authorization','content-type','mcp-protocol-version'])if(request.headers.has(k))headers[k]=request.headers.get(k);
 let body;if(request.method==='POST'){if(Number(request.headers.get('content-length'))>20000)return new Response(null,{status:413});body=await request.arrayBuffer();if(body.byteLength>20000)return new Response(null,{status:413});}
 try{
  const r=await fetcher(BACKEND+name,{method:request.method,headers,body,redirect:'manual',signal:AbortSignal.timeout(25000)}),out={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  for(const k of ['content-type','www-authenticate','allow','retry-after'])if(r.headers.has(k))out[k]=r.headers.get(k);
  return new Response([202,204,205].includes(r.status)?null:await r.arrayBuffer(),{status:r.status,headers:out});
 }catch{return Response.json({error:'temporarily_unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
export function createSiteRoutes({connection,card,events,sandboxSecret,fetcher=fetch}){
 const directory=createPublicDirectory({fetcher}),people=createPeopleDirectory({fetcher}),mcp=createDiscoveryMcp({connection,card,events,fetcher}),sandbox=createSandbox({secret:sandboxSecret});
 return async request=>{
  const url=new URL(request.url);
  if(Object.hasOwn(documents,url.pathname))return ['GET','HEAD'].includes(request.method)?Response.json(documents[url.pathname],{headers:{'Cache-Control':'public, max-age=300','Access-Control-Allow-Origin':'*'}}):new Response(null,{status:405,headers:{Allow:'GET'}});
  // Someone opening the connection address in a browser wants the instructions.
  if(url.pathname==='/assistant'&&request.method==='GET'&&request.headers.get('accept')?.includes('text/html'))return new Response(null,{status:302,headers:{Location:'/connect-agent.html'}});
  if(Object.hasOwn(forwarded,url.pathname))return forward(request,forwarded[url.pathname],fetcher);
  if(/^\/(opportunities|builders|people|project)$/.test(url.pathname)){url.pathname+='/';request=new Request(url,request);}
  // One list of people. Links to a single helper's card keep working.
  if(url.pathname==='/builders/'&&['GET','HEAD'].includes(request.method))return new Response(null,{status:302,headers:{Location:'/people/'+url.search}});
  if(/^\/(people|project)\//.test(url.pathname))return people(request);
  if(/^\/(opportunities|builders)\//.test(url.pathname))return directory(request);
  if(url.pathname==='/mcp')return mcp(request);
  if(url.pathname==='/a2a/founder'||url.pathname==='/a2a/sandbox-agent-card.json')return sandbox.fetch(request);
  return new Response('Not found',{status:404});
 };
}
