export const defaultCategories = [
 ['inspection','Осмотр','Первичный осмотр'],['before','До начала работ'],
 ['installation','Монтаж','В процессе монтажа'],['hidden','Скрытые коммуникации'],
 ['heating','Отопление'],['water','Водоснабжение'],['sewer','Канализация'],
 ['boiler','Котельная'],['other','Прочее'],
];

export function galleryCategory(photo) {
 return photo.categoryId ?? defaultCategories.find(([,name,legacy])=>photo.category && (photo.category===name || photo.category===legacy))?.[0]
  ?? (photo.category==='Завершённый объект'?'completed':'other');
}

export async function makeThumbnail(file) {
 const bitmap=await createImageBitmap(file);
 try {
  const scale=Math.min(1,480/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Thumbnail failed')),'image/webp',.82));
 }finally{bitmap.close();}
}

export function galleryWrite(db, update) {
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['objectMedia','photoFiles','photoCategories'],'readwrite');
  tx.oncomplete=()=>resolve();
  tx.onabort=()=>reject(tx.error ?? new Error('Gallery transaction cancelled'));
  try{update(tx.objectStore('objectMedia'),tx.objectStore('photoFiles'),tx.objectStore('photoCategories'));}
  catch(error){tx.abort();reject(error);}
 });
}

export function hasNativePhotoFiles(){
 return typeof window.SmetaAndroid?.writePhotoChunk==='function';
}

export async function writeNativePhoto(id,file){
 const bridge=window.SmetaAndroid;
 try{
  for(let offset=0;offset<file.size;offset+=262144){
   const bytes=new Uint8Array(await file.slice(offset,offset+262144).arrayBuffer());
   let binary='';
   for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
   if(!bridge.writePhotoChunk(id,btoa(binary),offset===0)) throw new Error('Photo write failed');
  }
  if(!bridge.commitPhotoFile(id)) throw new Error('Photo commit failed');
 }catch(error){
  bridge.removePhotoFile(id);
  throw error;
 }
}

export async function saveGalleryPhotos(db,items){
 const written=[];
 try{
  for(const {image,metadata} of items){
   if(metadata.nativeFile){
    await writeNativePhoto(metadata.storageKey,image);
    written.push(metadata.storageKey);
   }
  }
  await galleryWrite(db,(media,blobs)=>{
   for(const {image,metadata} of items){
    if(!metadata.nativeFile) blobs.put(image,metadata.storageKey);
    media.put(metadata);
   }
  });
 }catch(error){
  for(const key of written) window.SmetaAndroid.removePhotoFile(key);
  throw error;
 }
}
