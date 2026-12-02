import type { ObjectPhoto } from '../types/domain'

export const defaultCategories: ReadonlyArray<readonly [string, string, string?]>
export function galleryCategory(photo: Partial<ObjectPhoto> & { category?: string }): string
export function makeThumbnail(file: Blob): Promise<Blob>
export function galleryWrite(
  db: IDBDatabase,
  update: (media: IDBObjectStore, blobs: IDBObjectStore, categories: IDBObjectStore) => void
): Promise<void>
export function hasNativePhotoFiles(): boolean
export function writeNativePhoto(id: string, file: Blob): Promise<void>
export function saveGalleryPhotos(
  db: IDBDatabase,
  items: Array<{ image: Blob; metadata: ObjectPhoto }>
): Promise<void>
