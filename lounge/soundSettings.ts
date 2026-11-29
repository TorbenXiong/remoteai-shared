export const BUILTIN_SOUNDS = ['chime', 'bell', 'bubble'] as const;
export type BuiltinSound = typeof BUILTIN_SOUNDS[number];
export interface LoungeSoundSettings {
  enabled: boolean;
  sound: BuiltinSound | 'custom';
  custom?: { name: string; audio: Blob };
}

const DATABASE = 'remoteai.lounge-sound.local';
const STORE = 'settings';
const KEY = 'private-messages';
const defaults: LoungeSoundSettings = { enabled: true, sound: 'chime' };
let snapshot: { settings: LoungeSoundSettings; loading: boolean; error?: string } = {
  settings: defaults, loading: true,
};
const listeners = new Set<() => void>();
let loaded: Promise<void> | undefined;
let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  return database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { database = undefined; reject(request.error); };
  });
}

function normalize(value: Partial<LoungeSoundSettings> | undefined): LoungeSoundSettings {
  const custom = value?.custom?.audio instanceof Blob && typeof value.custom.name === 'string'
    ? value.custom : undefined;
  const sound = value?.sound === 'custom' && custom ? 'custom'
    : BUILTIN_SOUNDS.find(sound => sound === value?.sound) ?? defaults.sound;
  return { enabled: typeof value?.enabled === 'boolean' ? value.enabled : true, sound, custom };
}

function publish(settings: LoungeSoundSettings, error?: string) {
  snapshot = { settings, loading: false, error };
  listeners.forEach(listener => listener());
}

/** Device-local preferences and audio bytes never enter the account or message sync stores. */
export const loungeSoundSettings = {
  snapshot: () => snapshot,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  load() {
    return loaded ??= openDatabase().then(db => new Promise<void>((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).get(KEY);
      request.onsuccess = () => { publish(normalize(request.result)); resolve(); };
      request.onerror = () => reject(request.error);
    })).catch(() => {
      loaded = undefined;
      publish(snapshot.settings, 'client.lounge.soundStorageFailed');
    });
  },
  async save(settings: LoungeSoundSettings) {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).put(settings, KEY);
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
    publish(settings);
  },
};
