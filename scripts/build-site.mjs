/* Build the public site folder: reviewed public files only, plus settings for the server routes. */
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {eventsFeed,guide} from './machine-guide.mjs';
const publicTypes=new Set(['.html','.js','.css','.json','.svg','.xml','.txt','.png']);
export function buildSite({root,out=path.join(root,'site-dist'),generated=path.join(root,'sandbox/generated')}){
 fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
 // Retired pages stay in the repository but are not published. Delete a line there to bring a page back.
 const retired=JSON.parse(fs.readFileSync(path.join(root,'scripts/retired-pages.json'),'utf8'));
 const files=fs.readdirSync(root,{withFileTypes:true}).filter(f=>f.isFile()&&!f.name.startsWith('.')&&publicTypes.has(path.extname(f.name))&&!retired[f.name]).map(f=>f.name);
 for(const name of files){
  const source=path.join(root,name);
  if(path.extname(name)!=='.png'&&fs.readFileSync(source,'utf8').includes('script.google.com/macros/s/'))throw Error('The site must not include a live Sheets endpoint: '+name);
  fs.copyFileSync(source,path.join(out,name));
 }
 for(const name of ['index.html','cloud-workspace.html','404.html'])if(!files.includes(name))throw Error('Missing page: '+name);
 if(!fs.readFileSync(path.join(root,'secure-config.js'),'utf8').includes('enabled: false'))throw Error('Keep the legacy private forms disabled.');
 for(const name of ['assets','.well-known'])fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true});
 // What AI assistants read first.
 fs.writeFileSync(path.join(out,'llms.txt'),guide());
 fs.writeFileSync(path.join(out,'events.json'),JSON.stringify(eventsFeed(),null,2)+'\n');
 // Read by Cloudflare. Netlify uses the same rules from netlify.toml.
 fs.writeFileSync(path.join(out,'_headers'),'/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: same-origin\n  X-Frame-Options: DENY\n'+['/llms.txt','/events.json','/agent-connection.json','/.well-known/agent-card.json'].map(p=>p+'\n  Access-Control-Allow-Origin: *\n').join(''));
 fs.writeFileSync(path.join(out,'_redirects'),Object.entries(retired).map(([from,to])=>'/'+from+' '+to+' 302\n').join('')+'/.well-known/agent.json /.well-known/agent-card.json 302\n');
 // Signs ten-minute fictional sandbox runs only. New for every build, never published or committed.
 const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
 fs.mkdirSync(generated,{recursive:true});
 fs.writeFileSync(path.join(generated,'site-settings.mjs'),'export default '+JSON.stringify({sandboxSecret:randomBytes(32).toString('hex'),connection:read('agent-connection.json'),card:read('a2a-agent-card.json'),events:eventsFeed()})+';\n');
 return files.length;
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log('Built site-dist with '+buildSite({root:path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')})+' top-level public files.');
