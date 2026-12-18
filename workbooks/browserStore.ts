import type { WorkbookData, WorkbookInfo } from './model';
import type { Mutation, Update, WorkbookDatabase } from './store';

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

function apply(tx: IDBTransaction, key: string[], { info, bytes, fork }: Mutation) {
  const meta = tx.objectStore(index);
  const content = tx.objectStore(bodies);
  if (fork) {
    const target = [key[0], fork.id];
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
}

function mutateBatch(scope: string, updates: ReadonlyMap<string, Update>) {
  return transaction('readwrite', tx => {
    const changes = new Map<string[], Mutation>();
    const meta = tx.objectStore(index);
    for (const [id, update] of updates) {
      const key = [scope, id];
      const before = meta.get(key);
      before.onsuccess = () => {
        const change = update(before.result);
        if (!change) return;
        changes.set(key, change);
        if (changes.size === updates.size) changes.forEach((value, key) => apply(tx, key, value));
      };
    }
    return () => changes.size === updates.size;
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
    mutate: (id, update) => mutateBatch(scope, new Map([[id, update]])),
    mutateBatch: updates => mutateBatch(scope, updates),
  };
}
