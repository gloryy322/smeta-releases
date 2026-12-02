export function openLocalDatabase(): Promise<IDBDatabase>
export function localTransaction<T = unknown>(
  database: IDBDatabase,
  name: string,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T>
export function loadSnapshot(database: IDBDatabase): Promise<unknown>
export function storeSnapshot(database: IDBDatabase, snapshot: unknown): Promise<IDBValidKey>
export function newObject(
  fields: Record<string, string>,
  normalizePhone: (value: string) => string,
  now?: string
): Record<string, unknown>
export function readObjectMediaRecords(database: IDBDatabase, objectId: string): Promise<any[]>
export function saveObjectRecord<T>(objects: T[], previous: T | null, next: T, persist: () => Promise<void>): Promise<T>
export function saveObjectNote(database: IDBDatabase, objectId: string, note: unknown): Promise<IDBValidKey>
export function deleteObjectNote(database: IDBDatabase, id: string): Promise<void>
