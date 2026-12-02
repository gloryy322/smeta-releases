import {validRevision} from './model.js';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function createWorker(assets){return {async fetch(request,env){try{const url=new URL(request.url);if(url.pathname==='/api/revisions'){
 const user=request.headers.get('oai-authenticated-user-id');if(!user)return json({error:'Sign in required'},401);
 if(!env.BUCKET)return json({error:'Storage unavailable'},503);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(user)))).map(b=>b.toString(16).padStart(2,'0')).join('');
 const prefix='users/'+hash+'/revisions/';
 if(request.method==='GET'){const output=[];let cursor;do{const result=await env.BUCKET.list({prefix,cursor,limit:500});for(let i=0;i<result.objects.length;i+=30){const chunk=await Promise.all(result.objects.slice(i,i+30).map(async o=>{const r=await env.BUCKET.get(o.key);return r?await r.json():null;}));output.push(...chunk.filter(Boolean));}cursor=result.truncated?result.cursor:undefined;}while(cursor);return json(output);}
 if(request.method==='POST'){if(request.headers.get('Sec-Fetch-Site')==='cross-site')return json({error:'Forbidden'},403);const origin=request.headers.get('Origin');if(origin&&origin!==url.origin)return json({error:'Forbidden'},403);if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'JSON required'},415);const body=await request.text();if(body.length>2000000)return json({error:'Too large'},413);let revisions;try{revisions=JSON.parse(body);}catch{return json({error:'Invalid JSON'},400);}if(!Array.isArray(revisions)||revisions.length>25||!revisions.every(validRevision))return json({error:'Invalid revisions'},400);for(const r of revisions){await env.BUCKET.put(prefix+r.id,JSON.stringify(r),{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});}return json({ok:true});}
 return json({error:'Method not allowed'},405);
 }
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405});
 const asset=assets[url.pathname==='/'?'/index.html':url.pathname];if(!asset)return new Response('Not found',{status:404});
 const body=asset.base64?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body;
 return new Response(request.method==='HEAD'?null:body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Service-Worker-Allowed':'/'}});
 }catch{return json({error:'Service unavailable'},503);}}};}
