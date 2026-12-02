import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultCategories, galleryCategory, saveGalleryPhotos } from '../src/services/gallery.js';

function database(fail = false) {
 const data = new Map(['objectMedia','photoFiles','photoCategories'].map(name=>[name,new Map()]));
 return {
  data,
  transaction(names, mode) {
   assert.equal(mode,'readwrite');
   const changes=[];
   const tx={
    objectStore(name){
     assert.ok(names.includes(name));
     return {put(value,key=value.id){changes.push([name,key,structuredClone(value)]);}};
    },
    abort(){queueMicrotask(()=>tx.onabort());}
   };
   queueMicrotask(()=>{
    if(fail){tx.error=new Error('Quota exceeded');tx.onabort();return;}
    for(const [name,key,value] of changes) data.get(name).set(key,value);
    tx.oncomplete();
   });
   return tx;
  }
 };
}

test('legacy photo labels map to the new default categories',()=>{
 assert.equal(defaultCategories.length,9);
 assert.equal(galleryCategory({category:'Первичный осмотр'}),'inspection');
 assert.equal(galleryCategory({category:'В процессе монтажа'}),'installation');
 assert.equal(galleryCategory({category:'Завершённый объект'}),'completed');
 assert.equal(galleryCategory({categoryId:'custom',category:'Котельная'}),'custom');
 assert.equal(galleryCategory({}),'other');
});

test('200 photos keep originals out of gallery metadata and failed writes commit no partial records',async()=>{
 const items=Array.from({length:200},(_,i)=>{
  const id='photo-'+i;
  return {
   image:new Blob(['original '+i],{type:'image/jpeg'}),
   metadata:{id,storageKey:id,objectId:i<199?'object-a':'object-b',thumbnail:new Blob(['preview '+i])}
  };
 });
 const db=database();
 await saveGalleryPhotos(db,items);
 const metadata=[...db.data.get('objectMedia').values()];
 assert.equal(metadata.filter(item=>item.objectId==='object-a').length,199);
 assert.ok(metadata.every(item=>!item.image&&item.thumbnail instanceof Blob));
 assert.equal(await db.data.get('photoFiles').get(metadata[199].storageKey).text(),'original 199');
 const full=database(true);
 await assert.rejects(saveGalleryPhotos(full,items),/Quota exceeded/);
 assert.equal(full.data.get('objectMedia').size,0);
 assert.equal(full.data.get('photoFiles').size,0);
});

test('native photo files are rolled back when database metadata cannot be saved',async()=>{
 const files=new Map(),removed=[];
 const previousWindow=globalThis.window;
 globalThis.window={SmetaAndroid:{
  writePhotoChunk(id,encoded,first){
   if(first)files.set(id,[]);
   files.get(id).push(Buffer.from(encoded,'base64'));
   return true;
  },
  commitPhotoFile:id=>files.has(id),
  removePhotoFile(id){removed.push(id);files.delete(id);}
 }};
 try{
  const image=new Blob([new Uint8Array(300000).fill(42)]);
  const item={image,metadata:{id:'native-photo',storageKey:'native-photo',nativeFile:true}};
  const saved=database();
  await saveGalleryPhotos(saved,[item]);
  assert.equal(Buffer.concat(files.get('native-photo')).length,300000);
  assert.equal(saved.data.get('photoFiles').size,0);
  await assert.rejects(saveGalleryPhotos(database(true),[{image,metadata:{...item.metadata,id:'failed',storageKey:'failed'}}]),/Quota exceeded/);
  assert.deepEqual(removed,['failed']);
  assert.equal(files.has('failed'),false);
 }finally{globalThis.window=previousWindow;}
});
