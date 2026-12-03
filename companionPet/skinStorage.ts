import type { PetSkin } from './skin';

const DATABASE = 'remoteai-companion-pet';
const STORE = 'skins';

async function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(DATABASE, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

async function transact<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? request.error);
    });
  } finally { db.close(); }
}

export const readPetSkin = (id: string): Promise<PetSkin | undefined> =>
  transact<PetSkin | undefined>('readonly', store => store.get(id));

export const writePetSkin = (id: string, skin: PetSkin) => transact('readwrite', store => store.put(skin, id));
export const deletePetSkin = (id: string) => transact('readwrite', store => store.delete(id));
