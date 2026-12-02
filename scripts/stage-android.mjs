import {readFile,writeFile,mkdir} from 'node:fs/promises';
import worker from '../dist/server/index.js';
const dest=new URL('../android/assets/www/',import.meta.url);await mkdir(dest,{recursive:true});
const files=['index.html','app.js','md3-select.js','object-home.js','object-home.css','object-card-art.png','local-storage.js','model.js','seed.js','pdf-catalog.js','print.js','style.css','icon.svg','icon-192.png','icon-512.png'];
for(const file of files){
 const response=await worker.fetch(new Request('https://local/'+file),{});
 if(!response.ok)throw Error('Missing asset: '+file);
 let bytes=Buffer.from(await response.arrayBuffer());
 if(file==='index.html'){
  let html=bytes.toString('utf8').replace('<link rel="manifest" href="/manifest.webmanifest">','');
  html=html.replace('<meta name="theme-color"',`<meta http-equiv="Content-Security-Policy" content="default-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'self'"><meta name="theme-color"`);
  bytes=Buffer.from(html);
 }
 const target=new URL(file,dest);
 await mkdir(new URL(".",target),{recursive:true});
 await writeFile(target,bytes);
}
console.log('Staged '+files.length+' bundled Android assets; no PWA or server dependency');

const notes=JSON.parse((await readFile(new URL('../android/release-notes.json',import.meta.url),'utf8')).replace(/^\uFEFF/,''));
if(!Array.isArray(notes.changes)||notes.changes.length>8||notes.changes.some(item=>typeof item!=='string'||!item.trim()||item.length>250)){
 throw new Error('release-notes.json must contain up to 8 short change descriptions');
}
await writeFile(new URL('release-notes.json',dest),JSON.stringify({heading:notes.heading,changes:notes.changes.map(item=>item.trim()),footer:notes.footer}));
