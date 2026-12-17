import type { WorkbookData, WorkbookInfo } from './model';
import type { Update, WorkbookDatabase } from './store';

let connection: Promise<IDBDatabase> | undefined;
const index = 'workbooks';
const bodies = 'packages';

function database() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('remoteai-workbooks', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(index);
      request.result.createObjectStore(bodies);
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
    request.onerror = () => { connection = undefined; reject(request.error); };
  });
  return connection;
}

async function transaction<T>(mode: IDBTransactionMode, start: (tx: IDBTransaction) => () => T) {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction([index, bodies], mode);
    const result = start(tx);
    tx.oncomplete = () => resolve(result());
    tx.onabort = tx.onerror = () => reject(tx.error);
  });
}

function mutate(scope: string, id: string, update: Update) {
  return transaction('readwrite', tx => {
    const key = [scope, id];
    const meta = tx.objectStore(index);
    const content = tx.objectStore(bodies);
    const before = meta.get(key);
    let applied = false;
    before.onsuccess = () => {
      const change = update(before.result);
      if (!change) return;
      const { info, bytes, fork } = change;
      if (fork) {
        const target = [scope, fork.id];
        const original = content.get(key);
        original.onsuccess = () => {
          if (!original.result) return tx.abort();
          meta.add(fork, target);
          content.add(original.result, target);
        };
      }
      if (info) meta.put(info, key);
      else meta.delete(key);
      if (bytes) content.put(bytes, key);
      else if (!info || fork || bytes === null) content.delete(key);
      applied = true;
    };
    return () => applied;
  });
}

/** Listing titles never loads the compressed packages into memory. */
export function browserWorkbooks(scope: string): WorkbookDatabase {
  return {
    list: () => transaction('readonly', tx => {
      const query = tx.objectStore(index).getAll(IDBKeyRange.bound([scope], [scope, []]));
      return () => query.result as WorkbookInfo[];
    }),
    read: id => transaction<WorkbookData | undefined>('readonly', tx => {
      const info = tx.objectStore(index).get([scope, id]);
      const bytes = tx.objectStore(bodies).get([scope, id]);
      return () => info.result && bytes.result ? { info: info.result, bytes: bytes.result } : undefined;
    }),
    mutate: (id, update) => mutate(scope, id, update),
  };
}
