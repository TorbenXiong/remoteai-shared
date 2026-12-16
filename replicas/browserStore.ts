import { randomUUID } from '../crypto/randomUUID';
import type { ReplicaRecord, ReplicaStore } from './model';

const connections = new Map<string, Promise<IDBDatabase>>();
const table = 'replicas';

function database(name: string) {
  const cached = connections.get(name);
  if (cached) return cached;
  const connection = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(table);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connections.delete(name); };
      resolve(db);
    };
    request.onerror = () => { connections.delete(name); reject(request.error); };
  });
  connections.set(name, connection);
  return connection;
}

async function read<T>(name: string, query: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await database(name);
  return new Promise<T>((resolve, reject) => {
    const request = query(db.transaction(table).objectStore(table));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

type StoredReplica<Body> = ReplicaRecord<Body> & { stamp: string };

export function browserStore<Body>(name: string, scope: string): ReplicaStore<Body> {
  // Use a local write stamp as two tabs may edit the same offline revision.
  const seen = new Map<string, string>();
  return {
    async list() {
      const rows = await read<StoredReplica<Body>[]>(name, store => store.getAll(IDBKeyRange.bound([scope], [scope, []])));
      for (const row of rows) seen.set(row.id, row.stamp);
      return rows;
    },
    read: id => read<ReplicaRecord<Body> | undefined>(name, store => store.get([scope, id])),
    async write(records) {
      const db = await database(name);
      return new Promise<ReplicaRecord<Body>[]>((resolve, reject) => {
        const transaction = db.transaction(table, 'readwrite');
        const store = transaction.objectStore(table);
        const conflicts: StoredReplica<Body>[] = [];
        const stamps = new Map<string, string>();
        for (const row of records) {
          const key = [scope, row.id];
          const request = store.get(key);
          request.onsuccess = () => {
            const stored: StoredReplica<Body> | undefined = request.result;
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
