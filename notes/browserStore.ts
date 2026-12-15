import { randomUUID } from '../crypto/randomUUID';
import type { NoteRecord, NoteStore } from './model';

let connection: Promise<IDBDatabase> | undefined;
const table = 'replicas';

function database() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('remoteai-notes', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(table);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
    request.onerror = () => { connection = undefined; reject(request.error); };
  });
  return connection;
}

async function read<T>(query: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const request = query(db.transaction(table).objectStore(table));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

interface StoredNote extends NoteRecord { stamp: string }

export function browserNotes(scope: string): NoteStore {
  // Use a local write stamp as two tabs may edit the same offline revision.
  const seen = new Map<string, string>();
  return {
    async list() {
      const rows = await read<StoredNote[]>(store => store.getAll(IDBKeyRange.bound([scope], [scope, []])));
      for (const row of rows) seen.set(row.id, row.stamp);
      return rows;
    },
    read: id => read<NoteRecord | undefined>(store => store.get([scope, id])),
    async write(records) {
      const db = await database();
      return new Promise<NoteRecord[]>((resolve, reject) => {
        const transaction = db.transaction(table, 'readwrite');
        const store = transaction.objectStore(table);
        const conflicts: StoredNote[] = [];
        const stamps = new Map<string, string>();
        for (const row of records) {
          const key = [scope, row.id];
          const request = store.get(key);
          request.onsuccess = () => {
            const stored: StoredNote | undefined = request.result;
            if (stored && seen.get(row.id) !== stored.stamp) {
              stamps.set(row.id, stored.stamp);
              conflicts.push(stored);
              return;
            }
            const stamp = randomUUID();
            stamps.set(row.id, stamp);
            store.put({ ...row, stamp }, key);
          };
        }
        transaction.oncomplete = () => {
          for (const [id, stamp] of stamps) seen.set(id, stamp);
          resolve(conflicts);
        };
        transaction.onerror = transaction.onabort = () => reject(transaction.error);
      });
    },
  };
}
