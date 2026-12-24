/* Netlify adapter only. The behavior lives in sandbox/site-routes.mjs. */
import {createSiteRoutes} from '../../sandbox/site-routes.mjs';
import settings from '../../sandbox/generated/site-settings.mjs';
const handle=createSiteRoutes(settings);
export default request=>handle(request);
export const config={path:['/opportunities','/opportunities/*','/builders','/builders/*','/people','/people/*','/project','/project/*','/mcp','/assistant','/oauth/*','/.well-known/oauth-protected-resource/assistant','/.well-known/oauth-authorization-server','/a2a/founder','/a2a/sandbox-agent-card.json']};
