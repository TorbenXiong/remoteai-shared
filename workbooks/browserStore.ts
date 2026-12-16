import type { WorkbookData, WorkbookInfo, WorkbookStore } from './model';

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

function mutate(scope: string, info: WorkbookInfo, remove: boolean, bytes?: Uint8Array) {
  return transaction('readwrite', tx => {
    const key = [scope, info.id];
    const meta = tx.objectStore(index);
    const content = tx.objectStore(bodies);
    const before = meta.get(key);
    let applied = false;
    before.onsuccess = () => {
      const current: WorkbookInfo | undefined = before.result;
      const expected = remove ? info.version : info.version - 1;
      if ((current?.version ?? 0) !== expected || (!current && !bytes)) return;
      if (remove) {
        meta.delete(key);
        content.delete(key);
      } else {
        meta.put(info, key);
        if (bytes) content.put(bytes, key);
      }
      applied = true;
    };
    return () => applied;
  });
}

/** Listing titles never loads the compressed packages into memory. */
export function browserWorkbooks(scope: string): WorkbookStore {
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
    write: (info, bytes) => mutate(scope, info, false, bytes),
    remove: info => mutate(scope, info, true),
  };
}
