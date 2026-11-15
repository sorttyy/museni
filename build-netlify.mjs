// Netlify build: restore image packs, then publish only the browser-facing site.
import {cp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
await import('./unpack-assets.mjs');
const output=path.join(root,'public');
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
for(const name of ['index.html','privacy.html','app.js','styles.css','NUNITO-LICENSE.txt','FONT-LICENSE.txt'])await cp(path.join(root,name),path.join(output,name));
await cp(path.join(root,'assets'),path.join(output,'assets'),{recursive:true});
// This deployment fixes static content. AI is deliberately not advertised as connected.
await mkdir(path.join(output,'api','status'),{recursive:true});
await writeFile(path.join(output,'api','status','index.html'),JSON.stringify({mode:'local',provider:'не настроен',vision:false,freeOnly:true,verified:false,notice:'Static deployment: server-side AI is not connected.'}));
await writeFile(path.join(output,'_headers'),'/api/status\n  Content-Type: application/json; charset=utf-8\n  Cache-Control: no-store\n/api/status/\n  Content-Type: application/json; charset=utf-8\n  Cache-Control: no-store\n');
const assets=await readdir(path.join(output,'assets'));
if(assets.some(n=>/^3d-/.test(n)))throw new Error('Unexpected removed decoration');
const html=await readFile(path.join(output,'index.html'),'utf8');
if(!html.includes('app.js'))throw new Error('Site entry point missing');
console.log('MUSENI Netlify build complete: '+assets.length+' asset files in public/. AI remains disconnected.');
