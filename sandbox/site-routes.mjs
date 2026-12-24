/* Pages and endpoints that need a server. Standard Request/Response only, so any host can run it. */
import {createPublicDirectory,createPeopleDirectory} from './public-directory.mjs';
import {createSandbox} from './a2a-handler.mjs';
import {createDiscoveryMcp} from './discovery-mcp.mjs';
export function createSiteRoutes({connection,card,sandboxSecret,fetcher=fetch}){
 const directory=createPublicDirectory({fetcher}),people=createPeopleDirectory({fetcher}),mcp=createDiscoveryMcp({connection,card,fetcher}),sandbox=createSandbox({secret:sandboxSecret});
 return async request=>{
  const url=new URL(request.url);
  if(/^\/(opportunities|builders|people|project)$/.test(url.pathname)){url.pathname+='/';request=new Request(url,request);}
  if(/^\/(people|project)\//.test(url.pathname))return people(request);
  if(/^\/(opportunities|builders)\//.test(url.pathname))return directory(request);
  if(url.pathname==='/mcp')return mcp(request);
  if(url.pathname==='/a2a/founder'||url.pathname==='/a2a/sandbox-agent-card.json')return sandbox.fetch(request);
  return new Response('Not found',{status:404});
 };
}
