// Restore original, checksummed assets before starting the server. No external packages.
import {readFile,readdir,mkdir,writeFile,rename,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const packs=(await readdir(root)).filter(n=>/^asset-pack-\d+\.json$/.test(n)).sort();
if(!packs.length)throw new Error('Asset packs missing. Upload every asset-pack file.');
let restored=0,total=0;const seen=new Set();
for(const pack of packs){const manifest=JSON.parse(await readFile(path.join(root,pack),'utf8'));if(manifest.version!==1||!Array.isArray(manifest.files))throw new Error('Invalid asset pack');
 for(const f of manifest.files){if(!['assets','data'].includes(f.dir)||typeof f.name!=='string'||!/^[-a-zA-Z0-9_.]+$/.test(f.name)||['.','..'].includes(f.name)||!/[.](?:webp|png|jpe?g|svg|woff2?|ttf|txt|json|gif|avif)$/i.test(f.name)||!/^([a-f0-9]{64})$/.test(f.sha256)||typeof f.base64!=='string')throw new Error('Invalid asset record');
 const key=f.dir+'/'+f.name;if(seen.has(key))throw new Error('Duplicate asset');seen.add(key);total++;
 const bytes=Buffer.from(f.base64,'base64');if(hash(bytes)!==f.sha256)throw new Error('Corrupted asset pack');
 const dir=path.join(root,f.dir),dest=path.join(dir,f.name);await mkdir(dir,{recursive:true});let same=false;try{same=hash(await readFile(dest))===f.sha256}catch{}if(same)continue;
 const temp=dest+'.tmp-'+process.pid;try{await writeFile(temp,bytes);await rename(temp,dest)}finally{await rm(temp,{force:true})}restored++;
 }}
console.log('MUSENI: checked '+total+' original files; restored '+restored+'.');
