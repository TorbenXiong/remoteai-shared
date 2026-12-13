import type { MapAssets } from './model';
import { browserThumbnail } from './browserThumbnail';

let database: Promise<IDBDatabase> | undefined;
function open() {
  if (!database) database = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('remoteai-mind-map-assets', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { database = undefined; reject(req.error); };
  });
  return database;
}
export function browserMapAssets(scope: string): MapAssets {
  async function query<T>(request: (store: IDBObjectStore) => IDBRequest<T>) {
    const db = await open();
    return new Promise<T>((resolve,reject) => {
      const req = request(db.transaction('files').objectStore('files'));
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
    });
  }
  async function put(key: string[], data: Uint8Array | string) {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put(data, key);
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  }
  return {
    read: hash => query(store => store.get([scope, hash])),
    has: async hash => !!await query(store => store.count([scope, hash])),
    write: (hash, bytes) => put([scope, hash], bytes),
    thumbnails: {
      create: (_, bytes, mime) => browserThumbnail(bytes, mime),
      read: hash => query(store => store.get([scope, hash, 'thumbnail'])),
      write: (hash, url) => put([scope, hash, 'thumbnail'], url),
    },
  };
}
