import type { MailboxCacheStorage } from './cache';
import { requestValue, useMailRecords } from './browserCacheRecords';
import type { MailRecordChange, MailRecordEdit, MailRecordMode } from './cacheRecords';

interface Owner { id: string; key: CryptoKey; detailEpoch: number }
interface Ciphertext { iv: ArrayBuffer; bytes: ArrayBuffer; revision: number }
interface Bundle { owner: Owner; index?: Ciphertext; list?: Ciphertext }
const sessions = new Map<string, BrowserMailboxCache>();
const removals = new Map<string, Promise<void>>();
const encoder = new TextEncoder();
const MAX_CONCURRENT_RETRIES = 8;

export function mailboxCacheScope(baseUrl?: string | null, userId?: string | null) {
  if (!baseUrl || !userId) return '';
  return JSON.stringify([baseUrl.trim().replace(/\/+$/, ''), userId]);
}

function getOwner(store: IDBObjectStore, scope: string): Promise<Owner | undefined> {
  return requestValue(store.get([scope, 'owner']));
}

function detailRange(scope: string, prefix: string) {
  return IDBKeyRange.bound([scope, 'detail', prefix], [scope, 'detail', prefix + '\uffff']);
}

async function putBody(store: IDBObjectStore, key: string[], encrypted: Ciphertext, replace: boolean) {
  // Previews never overwrite a reader's newer copy from another window.
  if (!replace && await requestValue(store.getKey(key))) return;
  if (replace) {
    const old: Ciphertext | undefined = await requestValue(store.get(key));
    encrypted.revision = (old?.revision ?? 0) + 1;
  }
  await requestValue(store.put(encrypted, key));
}

class BrowserMailboxCache implements MailboxCacheStorage {
  private owner?: Promise<Owner | undefined>;
  constructor(private scope: string) {}
  private active() { return sessions.get(this.scope) === this; }

  private async openOwner() {
    await removals.get(this.scope);
    if (!this.active()) return;
    const existing = await useMailRecords('readonly', store => getOwner(store, this.scope));
    if (existing) return existing;
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    return useMailRecords('readwrite', async store => {
      const competing = await getOwner(store, this.scope);
      if (!this.active() || competing) return competing;
      const owner: Owner = { key, id: crypto.randomUUID(), detailEpoch: 0 };
      await requestValue(store.put(owner, [this.scope, 'owner']));
      return owner;
    });
  }

  private async session() {
    this.owner ??= this.openOwner().catch(error => { this.owner = undefined; throw error; });
    const session = await this.owner;
    return this.active() ? session : undefined;
  }

  private async load(key: string[]) {
    const session = await this.session();
    if (!session) return;
    return useMailRecords('readonly', async store => {
      const owner = await getOwner(store, this.scope);
      if (owner?.id !== session.id) return;
      const record: Ciphertext | undefined = await requestValue(store.get(key));
      return { owner, record };
    });
  }

  private async decrypt(key: string[], owner: Owner, record?: Ciphertext) {
    if (!record) return null;
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv,
      additionalData: encoder.encode(JSON.stringify(key)) }, owner.key, record.bytes);
    try { return this.active() ? new TextDecoder().decode(plain) : null; }
    finally { new Uint8Array(plain).fill(0); }
  }

  private async encrypt(key: string[], owner: Owner, value: string, revision: number): Promise<Ciphertext> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = encoder.encode(value);
    try {
      const bytes = await crypto.subtle.encrypt({ name: 'AES-GCM', iv,
        additionalData: encoder.encode(JSON.stringify(key)) }, owner.key, plain);
      return { iv: iv.buffer, bytes, revision };
    } finally { plain.fill(0); }
  }

  private async save(key: string[], owner: Owner, encrypted: Ciphertext) {
    return useMailRecords('readwrite', async store => {
      const live = await getOwner(store, this.scope);
      if (!this.active() || owner.id !== live?.id) return 'retired';
      if (key[1] === 'detail' && owner.detailEpoch !== live.detailEpoch) return 'retired';
      const current: Ciphertext | undefined = await requestValue(store.get(key));
      if ((current?.revision ?? 0) + 1 !== encrypted.revision) return 'conflict';
      await requestValue(store.put(encrypted, key));
      if (key[1] === 'lists') await requestValue(store.delete([this.scope, 'preview-index']));
      return 'saved';
    });
  }

  private async readKey(key: string[]) {
    const data = await this.load(key);
    return data ? this.decrypt(key, data.owner, data.record) : null;
  }

  private async change(key: string[], value: string | ((previous: string | null) => string)) {
    for (let attempt = 0; attempt < MAX_CONCURRENT_RETRIES; attempt++) {
      const data = await this.load(key);
      if (!data) return;
      const next = typeof value === 'string' ? value :
        value(await this.decrypt(key, data.owner, data.record).catch(() => null));
      const encrypted = await this.encrypt(key, data.owner, next, (data.record?.revision ?? 0) + 1);
      if (await this.save(key, data.owner, encrypted) !== 'conflict') return;
    }
    throw new Error('mail-cache-contention');
  }

  read = () => this.readKey([this.scope, 'lists']);
  write = (value: string) => this.change([this.scope, 'lists'], value);
  update = (change: (current: string | null) => string) => this.change([this.scope, 'lists'], change);
  readDetail = (id: string) => this.readKey([this.scope, 'detail', id]);
  writeDetail = (id: string, value: string) => this.change([this.scope, 'detail', id], value);

  private async readBundle(mode: MailRecordMode): Promise<Bundle | undefined> {
    const session = await this.session();
    if (!session) return;
    return useMailRecords('readonly', async store => {
      const owner = await getOwner(store, this.scope);
      if (owner?.id !== session.id) return;
      const index: Ciphertext | undefined = await requestValue(store.get([this.scope, 'preview-index']));
      const list = mode === 'preview' && index ? undefined : await requestValue(store.get([this.scope, 'lists']));
      return { owner, index, list };
    });
  }

  private async commit(previous: Bundle, next: MailRecordChange) {
    const { owner } = previous;
    const indexKey = [this.scope, 'preview-index'];
    const listKey = [this.scope, 'lists'];
    const index = await this.encrypt(indexKey, owner, next.index, (previous.index?.revision ?? 0) + 1);
    const list = next.list && await this.encrypt(listKey, owner, next.list, (previous.list?.revision ?? 0) + 1);
    const bodies = await Promise.all(next.bodies.map(async ([id, value]) => {
      const key = [this.scope, 'detail', id];
      return { key, encrypted: await this.encrypt(key, owner, value, 1) };
    }));
    return useMailRecords('readwrite', async store => {
      const live = await getOwner(store, this.scope);
      if (!this.active() || live?.id !== owner.id) return 'retired';
      if (live.detailEpoch !== owner.detailEpoch) return list ? 'conflict' : 'retired';
      const current: Ciphertext | undefined = await requestValue(store.get(indexKey));
      if (current?.revision !== previous.index?.revision) return 'conflict';
      if (list || !current) {
        const snapshot: Ciphertext | undefined = await requestValue(store.get(listKey));
        if (snapshot?.revision !== previous.list?.revision) return 'conflict';
      }
      await Promise.all(bodies.map(({ key, encrypted }) => putBody(store, key, encrypted, !!list)));
      for (const prefix of next.clearedPrefixes ?? []) {
        await requestValue(store.delete(detailRange(this.scope, prefix)));
      }
      await Promise.all((next.removed ?? []).map(id => requestValue(store.delete([this.scope, 'detail', id]))));
      if (next.removed?.length || next.clearedPrefixes?.length) {
        await requestValue(store.put({ ...live, detailEpoch: live.detailEpoch + 1 }, [this.scope, 'owner']));
      }
      if (list) await requestValue(store.put(list, listKey));
      await requestValue(store.put(index, indexKey));
      return 'saved';
    });
  }

  async records(mode: MailRecordMode, change: MailRecordEdit) {
    for (let attempt = 0; attempt < MAX_CONCURRENT_RETRIES; attempt++) {
      const previous = await this.readBundle(mode);
      if (!previous) return;
      const { owner, index, list } = previous;
      const current = {
        index: await this.decrypt([this.scope, 'preview-index'], owner, index).catch(() => null),
        list: await this.decrypt([this.scope, 'lists'], owner, list).catch(() => null),
      };
      const edit = change(current);
      if (!edit || await this.commit(previous, edit) !== 'conflict') return;
    }
    throw new Error('mail-cache-contention');
  }

  clearDetails = async (prefix: string) => {
    const session = await (this.owner ??= this.openOwner());
    if (!session) return;
    await useMailRecords('readwrite', async store => {
      const owner = await getOwner(store, this.scope);
      if (!this.active() || owner?.id !== session.id) return;
      await requestValue(store.delete(detailRange(this.scope, prefix)));
      await requestValue(store.put({ ...owner, detailEpoch: owner.detailEpoch + 1 }, [this.scope, 'owner']));
    });
  };
}

export function browserMailboxCache(scope: string): MailboxCacheStorage | undefined {
  if (!scope || !globalThis.indexedDB || !globalThis.crypto?.subtle) return;
  const storage = sessions.get(scope) ?? new BrowserMailboxCache(scope);
  sessions.set(scope, storage);
  return storage;
}

export function clearBrowserMailboxCache(scope: string): Promise<void> {
  sessions.delete(scope);
  if (!scope || !globalThis.indexedDB) return Promise.resolve();
  const pending = removals.get(scope);
  if (pending) return pending;
  const clearing = useMailRecords('readwrite', async store => {
    // Compound keys for this identity sort between [scope] and [scope, []].
    await requestValue(store.delete(IDBKeyRange.bound([scope], [scope, []])));
  }).catch(() => undefined).finally(() => { removals.delete(scope); });
  removals.set(scope, clearing);
  return clearing;
}
