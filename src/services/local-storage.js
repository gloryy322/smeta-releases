export function openLocalDatabase() {
 return new Promise((resolve, reject) => {
  const request = indexedDB.open('smeta-v1', 3);
  request.onupgradeneeded = () => {
   const database = request.result;
   if (!database.objectStoreNames.contains('state')) database.createObjectStore('state');
   if (!database.objectStoreNames.contains('objectMedia')) {
    database.createObjectStore('objectMedia', {keyPath:'id'}).createIndex('objectId','objectId');
   }
   if(!database.objectStoreNames.contains('photoFiles')) database.createObjectStore('photoFiles');
   if(!database.objectStoreNames.contains('photoCategories')) database.createObjectStore('photoCategories');
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
 });
}

export async function localTransaction(database, name, mode, operation) {
 const transaction = database.transaction(name, mode);
 return new Promise((resolve, reject) => {
  transaction.onabort = () => reject(transaction.error ?? new Error('Транзакция отменена'));
  try {
   const request = operation(transaction.objectStore(name));
   transaction.oncomplete = () => resolve(request?.result);
  } catch (error) {
   transaction.abort();
   reject(error);
  }
 });
}

export const loadSnapshot = database => localTransaction(database, 'state', 'readonly', store => store.get('main'));
export const storeSnapshot = (database, snapshot) => localTransaction(database, 'state', 'readwrite', store => store.put(snapshot, 'main'));

export function newObject(fields, normalizePhone, now = new Date().toISOString()) {
 const title = String(fields.title || '').trim();
 const area = fields.area === '' || fields.area == null ? null : Number(fields.area);
 if (!title) throw new Error('Введите название объекта');
 if (area !== null && (!Number.isFinite(area) || area < 0 || area > 100000000)) {
  throw new Error('Проверьте площадь объекта');
 }
 return {
  id:crypto.randomUUID(), title, address:String(fields.address || '').trim(), customer:String(fields.customer || '').trim(),
  customerPhone:normalizePhone(fields.customerPhone || ''), area, description:String(fields.description || '').trim(),
  status:String(fields.status || '').trim() || 'Новый', createdAt:now, updatedAt:now, estimateIds:[],
  history:[{id:crypto.randomUUID(),at:now,text:'Объект создан'}],
 };
}

export function readObjectMediaRecords(database, objectId) {
 return localTransaction(database,'objectMedia','readonly',store=>store.index('objectId').getAll(objectId));
}
export async function saveObjectRecord(objects, previous, next, persist) {
 const index=previous ? objects.indexOf(previous) : objects.length;
 if(index<0) throw new Error('Объект не найден');
 objects[index]=next;
 try { await persist(); }
 catch(error) {
  if(previous) objects[index]=previous;
  else objects.splice(index,1);
  throw error;
 }
 return next;
}

export function saveObjectNote(database, objectId, note) {
 return localTransaction(database,'objectMedia','readwrite',store=>store.put({...note,objectId}));
}

export function deleteObjectNote(database, id) {
 return localTransaction(database,'objectMedia','readwrite',store=>store.delete(id));
}
