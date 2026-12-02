import { execFileSync } from 'node:child_process';
import { build as buildComponents } from 'vite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
const assets={};for(const [f,type]of Object.entries({'index.html':'text/html; charset=utf-8','app.js':'text/javascript; charset=utf-8','md3-select.js':'text/javascript; charset=utf-8','print.js':'text/javascript; charset=utf-8','model.js':'text/javascript; charset=utf-8','seed.js':'text/javascript; charset=utf-8','pdf-catalog.js':'text/javascript; charset=utf-8','style.css':'text/css; charset=utf-8','sw.js':'text/javascript; charset=utf-8'}))assets['/'+f]={body:await readFile('src/'+f,'utf8'),type};
assets['/local-storage.js']={body:await readFile('src/services/local-storage.js','utf8'),type:'text/javascript; charset=utf-8'};
await buildComponents();
execFileSync(process.execPath, ['--input-type=module', '-e',
  "globalThis.process = undefined; const ui = await import('./dist/components/object-home.js'); if (typeof ui.createScreenRouter !== 'function' || typeof ui.mountObjectWorkspace !== 'function') throw new Error('Missing UI exports');"
], {stdio:'inherit'});
assets['/object-home.js']={body:await readFile('dist/components/object-home.js','utf8'),type:'text/javascript; charset=utf-8'};
let componentsCss='';try{componentsCss=await readFile('dist/components/object-home.css','utf8');}catch{}
assets['/object-home.css']={body:componentsCss,type:'text/css; charset=utf-8'};
assets['/object-card-art.png']={body:(await readFile('src/object-card-art.png')).toString('base64'),base64:true,type:'image/png'};
assets['/icon.svg']={body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="45" fill="#3d6748"/><g fill="none" stroke="#edf5e5" stroke-width="8" stroke-linejoin="round"><path d="M57 40h53l27 27v85H57zM108 40v29h29M76 94h43M76 115h35"/></g></svg>',type:'image/svg+xml'};
function crc32(b){let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(t,d){const b=Buffer.alloc(12+d.length);b.writeUInt32BE(d.length);b.write(t,4);d.copy(b,8);b.writeUInt32BE(crc32(b.subarray(4,8+d.length)),8+d.length);return b;}
function png(size){const raw=Buffer.alloc(size*(size*4+1));for(let y=0;y<size;y++)for(let x=0;x<size;x++){const p=y*(size*4+1)+1+x*4,X=x/size,Y=y/size;let ink=((X>.30&&X<.34&&Y>.23&&Y<.79)||(X>.66&&X<.70&&Y>.36&&Y<.79)||(Y>.23&&Y<.27&&X>.3&&X<.56)||(Y>.75&&Y<.79&&X>.3&&X<.7)||((Y>.47&&Y<.51||Y>.59&&Y<.63)&&X>.4&&X<.60)||Math.abs(Y-(X-.56+.23))<.025&&X>.54&&X<.70);raw[p]=ink?237:61;raw[p+1]=ink?245:103;raw[p+2]=ink?229:72;raw[p+3]=255;}const h=Buffer.alloc(13);h.writeUInt32BE(size);h.writeUInt32BE(size,4);h[8]=8;h[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
for(const size of [192,512])assets['/icon-'+size+'.png']={body:png(size).toString('base64'),base64:true,type:'image/png'};
assets['/manifest.webmanifest']={type:'application/manifest+json',body:JSON.stringify({id:'/',name:'Смета — инженерные работы',short_name:'Смета',lang:'ru',start_url:'/',scope:'/',display:'standalone',background_color:'#f7f9f3',theme_color:'#dce9d7',icons:[192,512].map(s=>({src:'/icon-'+s+'.png',sizes:s+'x'+s,type:'image/png',purpose:'any maskable'}))})};
const model=(await readFile('src/model.js','utf8')).replaceAll('export ','');const worker=(await readFile('src/worker.js','utf8')).replace("import {validRevision} from './model.js';",'').replace('export function createWorker','function createWorker');
await writeFile('dist/server/index.js',model+'\n'+worker+'\nconst assets='+JSON.stringify(assets)+';\nexport default createWorker(assets);\n');
await writeFile('dist/.openai/hosting.json',await readFile('.openai/hosting.json'));
console.log('Built Worker and '+Object.keys(assets).length+' offline assets');
