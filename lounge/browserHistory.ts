import { historyKey, historyPage, historyPageLimit, historyScope, historyText, historyTerms,
  messageBytes, RECENT_BYTE_LIMIT,
  type GroupHistoryObserver, type HistoryQuery, type LoungeHistoryStore } from './archive';
import { parseMessage, type LoungeMessage } from './types';
import { mergeContact, parseContact, type LoungeContact } from './contacts';
import { mergeDelivery, needsDeliveryWork } from './delivery';
import type { GroupAttempt, GroupAttemptStore } from './groupAttempts';
import { conversationRemovalKey } from './historyRemovals';
import { HISTORY_REMOVALS_STORE, applyHistoryRemovals, deleteEmptyHistoryRow, notifyHistoryRemovals,
  readHistoryRemovals, saveUnlessHistoryRemoved, subscribeHistoryRemovals } from './browserHistoryRemovals';

const DATABASE = 'remoteai-lounge-history-v1';
const META = 'metadata';
const CONTENT = 'content';
const CONTACTS = 'contacts';
const DELETIONS = 'deletions';
interface Metadata {
  scope: string; key: string; time: number; search: string; conversation?: string; pending?: boolean; generation?: number;
  broadcast?: { receivedAt: number; observers: string[] };
}
let opening: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  return opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 4);
    let blocked = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(META)) {
        const metadata = request.result.createObjectStore(META, { keyPath: ['scope', 'key'] });
        metadata.createIndex('timeline', ['scope', 'time', 'key']);
        request.result.createObjectStore(CONTENT);
      }
      if (!request.result.objectStoreNames.contains(CONTACTS)) {
        request.result.createObjectStore(CONTACTS, { keyPath: ['scope', 'id'] });
      }
      if (!request.result.objectStoreNames.contains(DELETIONS)) {
        request.result.createObjectStore(DELETIONS, { keyPath: ['scope', 'peer'] });
      }
      if (!request.result.objectStoreNames.contains(HISTORY_REMOVALS_STORE)) {
        request.result.createObjectStore(HISTORY_REMOVALS_STORE, { keyPath: ['scope', 'key'] });
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) { database.close(); return; }
      database.onversionchange = () => { database.close(); opening = undefined; };
      database.onclose = () => { opening = undefined; };
      resolve(database);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => { blocked = true; reject(new Error('History database is blocked')); };
  }).catch((error: unknown) => { opening = undefined; throw error; });
}

function complete(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('History transaction aborted'));
    transaction.onerror = () => reject(transaction.error);
  });
}

interface GroupWrite { observer: GroupHistoryObserver; saved: Map<string, LoungeMessage> }
interface HistoryWrite { tx: IDBTransaction; scope: string; group?: GroupWrite }

function stageMessage(batch: HistoryWrite, message: LoungeMessage) {
  const { tx, scope } = batch;
  const deletion = tx.objectStore(DELETIONS).get([scope, message.conversation ?? '']);
  deletion.onsuccess = () => {
    if (Date.parse(message.sentAt) <= (deletion.result?.deletedAt ?? 0)) return;
    saveUnlessHistoryRemoved({ tx, scope, message, save: () => writeMessage(batch, message) });
  };
}

// Only controllers already open when the row was inserted can share its live notification.
// Record the claim in the same transaction, so exact replays stay silent after memory eviction.
function shareBroadcast(metadata: IDBObjectStore, scope: string, saved: LoungeMessage, group: GroupWrite) {
  const key = historyKey(saved);
  const read = metadata.get([scope, key]);
  read.onsuccess = () => {
    const row = read.result as Metadata | undefined;
    if (!row?.broadcast) return;
    const delivery = row.broadcast;
    if (group.observer.since > delivery.receivedAt || delivery.observers.includes(group.observer.id)) return;
    delivery.observers.push(group.observer.id);
    metadata.put(row);
    group.saved.set(key, saved);
  };
}

function writeMessage({ tx, scope, group }: HistoryWrite, message: LoungeMessage) {
  const key = historyKey(message);
  const content = tx.objectStore(CONTENT), metadata = tx.objectStore(META);
  const write = (delivery = message.delivery) => {
    metadata.put({ scope, key, time: Date.parse(message.sentAt), search: historyText(message),
      ...(group && { broadcast: { receivedAt: Date.now(), observers: [group.observer.id] } }),
      conversation: message.conversation ?? '', pending: needsDeliveryWork(delivery), generation: message.generation });
    content.put({ ...message, delivery }, [scope, key]);
    group?.saved.set(key, message);
  };
  if (!group && !message.delivery) { write(); return; }
  const previous = content.get([scope, key]);
  previous.onsuccess = () => {
    const saved = parseMessage(previous.result);
    if (!group) { write(mergeDelivery(saved?.delivery, message.delivery)); return; }
    // All tabs get the same relay timestamp for one broadcast. A later rebroadcast of its ID
    // is already in history, even if it has fallen out of the controller's visible 200 messages.
    if (!saved) write();
    else if (!saved.recipient && !saved.conversation && historyKey(saved) === key
      && saved.sentAt === message.sentAt) shareBroadcast(metadata, scope, saved, group);
  };
}

async function save(scope: string, messages: readonly LoungeMessage[], group?: GroupWrite) {
  const database = await openDatabase();
  const stores = [META, CONTENT, DELETIONS, HISTORY_REMOVALS_STORE];
  const tx = database.transaction(stores, 'readwrite', { durability: 'strict' });
  const finished = complete(tx);
  for (const message of messages) stageMessage({ tx, scope, group }, message);
  try { await finished; }
  catch (error) {
    try { await removeAbortedRows(database, scope, messages); }
    catch { /* Storage may still be unavailable. Preserve the original failure for the retry queue. */ }
    throw error;
  }
}

async function removeAbortedRows(database: IDBDatabase, scope: string, messages: readonly LoungeMessage[]) {
  const tx = database.transaction([META, CONTENT], 'readwrite');
  const done = complete(tx);
  for (const message of messages) {
    const key = [scope, historyKey(message)];
    deleteEmptyHistoryRow(tx.objectStore(META), key);
    deleteEmptyHistoryRow(tx.objectStore(CONTENT), key);
  }
  await done;
}

async function search(scope: string, query: HistoryQuery) {
  const database = await openDatabase();
  const transaction = database.transaction([META, CONTENT]);
  const finished = complete(transaction);
  const terms = historyTerms(query.query);
  const upper = query.before ? [scope, query.before.time, query.before.key] : [scope, Number.MAX_SAFE_INTEGER, []];
  const lower = query.after ? [scope, query.after.time, query.after.key] : [scope, -Number.MAX_SAFE_INTEGER, ''];
  const range = IDBKeyRange.bound(lower, upper, !!query.after, !!query.before);
  const values: LoungeMessage[] = [];
  let bytes = 0;
  const cursor = transaction.objectStore(META).index('timeline').openCursor(range, query.after ? 'next' : 'prev');
  cursor.onsuccess = () => {
    const row = cursor.result;
    if (!row || values.length > historyPageLimit(query) || bytes > RECENT_BYTE_LIMIT) return;
    const metadata = row.value as Metadata;
    if (query.pendingOnly && !metadata.pending) { row.continue(); return; }
    if (query.conversation !== undefined && (metadata.conversation ?? '') !== query.conversation) {
      row.continue(); return;
    }
    if (!terms.every(term => metadata.search.includes(term))) { row.continue(); return; }
    const content = transaction.objectStore(CONTENT).get([scope, metadata.key]);
    content.onsuccess = () => {
      const message = parseMessage(content.result);
      if (message) { values.push(message); bytes += messageBytes(message); }
      row.continue();
    };
  };
  await finished;
  return historyPage(values, query);
}

/** Account-scoped local storage; same-account devices exchange records through the encrypted sync transport. */
export function browserLoungeHistory(baseUrl: string, account: string): LoungeHistoryStore {
  const scope = historyScope(baseUrl, account);
  const remove = async (entries: Record<string, number>, failedKeys?: readonly string[]) => {
    const db = await openDatabase();
    const tx = db.transaction([HISTORY_REMOVALS_STORE, META, CONTENT], 'readwrite'), done = complete(tx);
    applyHistoryRemovals(tx, scope, entries, failedKeys);
    await done;
    notifyHistoryRemovals();
  };
  return { save: message => save(scope, [message]), page: query => search(scope, query),
    saveGroup: async (messages, observer) => {
      const saved = new Map<string, LoungeMessage>();
      await save(scope, messages, { observer, saved });
      return messages.flatMap(message => saved.get(historyKey(message)) ?? []);
    },
    removals: {
      subscribe: subscribeHistoryRemovals,
      load: async () => {
        const db = await openDatabase(), tx = db.transaction(HISTORY_REMOVALS_STORE), done = complete(tx);
        let entries: Record<string, number> = {};
        readHistoryRemovals(tx, scope, value => { entries = value; });
        await done; return entries;
      },
      apply: remove,
      clearGroup: (through, keys) => remove({ [conversationRemovalKey('')]: through }, keys),
    },
    groupAttempts: groupAttempts(scope), contacts: () => contacts(scope), saveContact: contact => saveContact(scope, contact),
    get: key => get(scope, key), deleteConversation: (peer, generation) => deleteConversation(scope, peer, generation),
    deletions: () => deletions(scope), deleteBefore: (peer, time) => deleteBefore(scope, peer, time) };
}

function groupAttempts(scope: string): GroupAttemptStore {
  // These non-timeline records share the content database but never enter the history metadata index.
  async function change(key: string, id: string, candidate?: GroupAttempt) {
    const db = await openDatabase();
    const tx = db.transaction(CONTENT, 'readwrite');
    const done = complete(tx), store = tx.objectStore(CONTENT);
    const path = [scope, 'group-attempt', key];
    const read = store.get(path);
    let attempt = candidate;
    read.onsuccess = () => {
      const previous = read.result as GroupAttempt | undefined;
      if (candidate && !previous) store.put(candidate, path);
      if (!candidate && previous?.id === id) store.delete(path);
      attempt = previous ?? candidate;
    };
    await done;
    return attempt;
  }
  return { claim: async (key, candidate) => (await change(key, candidate.id, candidate))!,
    finish: async (key, id) => { await change(key, id); } };
}

async function deletions(scope: string) {
  const db = await openDatabase();
  const tx = db.transaction(DELETIONS); const done = complete(tx);
  const request = tx.objectStore(DELETIONS).getAll(IDBKeyRange.bound([scope, ''], [scope, []]));
  let times: Record<string, number> = {};
  request.onsuccess = () => { times = Object.fromEntries(request.result.map(row => [row.peer, row.deletedAt])); };
  await done; return times;
}

/** Persist the tombstone and remove content atomically, including delayed writes from another tab. */
async function deleteBefore(scope: string, peer: string, time: number) {
  const db = await openDatabase();
  const tx = db.transaction([DELETIONS, META, CONTENT, CONTACTS], 'readwrite'); const done = complete(tx);
  const store = tx.objectStore(DELETIONS);
  const previous = store.get([scope, peer]);
  previous.onsuccess = () => {
    const deletedAt = Math.max(time, previous.result?.deletedAt ?? 0);
    store.put({ scope, peer, deletedAt });
    let retained = false;
    const cursor = tx.objectStore(META).openCursor(IDBKeyRange.bound([scope, ''], [scope, []]));
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) { if (!retained) tx.objectStore(CONTACTS).delete([scope, peer]); return; }
      const metadata = row.value as Metadata;
      if (metadata?.conversation === peer) {
        if (metadata.time <= deletedAt) { tx.objectStore(CONTENT).delete([scope, metadata.key]); row.delete(); }
        else retained = true;
      }
      row.continue();
    };
  };
  await done;
}

async function deleteConversation(scope: string, peer: string, generation = Number.MAX_SAFE_INTEGER) {
  const db = await openDatabase();
  const tx = db.transaction([META, CONTENT, CONTACTS], 'readwrite'); const done = complete(tx);
  let retained = false;
  const cursor = tx.objectStore(META).openCursor(IDBKeyRange.bound([scope, ''], [scope, []]));
  cursor.onsuccess = () => {
    const row = cursor.result;
    if (!row) { if (!retained) tx.objectStore(CONTACTS).delete([scope, peer]); return; }
    const metadata = row.value as Metadata;
    if (metadata?.conversation === peer) {
      if ((metadata.generation ?? 0) < generation) {
        tx.objectStore(CONTENT).delete([scope, metadata.key]); row.delete();
      } else retained = true;
    }
    row.continue();
  };
  await done;
}

async function get(scope: string, key: string) {
  const db = await openDatabase();
  const tx = db.transaction(CONTENT); const done = complete(tx);
  const request = tx.objectStore(CONTENT).get([scope, key]);
  let message: LoungeMessage | undefined;
  request.onsuccess = () => { message = parseMessage(request.result); };
  await done; return message;
}

async function contacts(scope: string) {
  const db = await openDatabase();
  const tx = db.transaction([CONTACTS, META], 'readwrite'); const done = complete(tx);
  const store = tx.objectStore(CONTACTS);
  const request = store.getAll(IDBKeyRange.bound([scope, ''], [scope, []]));
  const values: LoungeContact[] = [];
  request.onsuccess = () => {
    for (const row of request.result) { const value = parseContact(row); if (value) values.push(value); }
    restoreContactTimes({ tx, scope, values });
  };
  await done; return values;
}

async function saveContact(scope: string, contact: LoungeContact) {
  const db = await openDatabase();
  const tx = db.transaction(CONTACTS, 'readwrite'); const done = complete(tx);
  const store = tx.objectStore(CONTACTS);
  const previous = store.get([scope, contact.user.id]);
  previous.onsuccess = () => {
    const saved = parseContact(previous.result);
    const [value] = mergeContact(saved ? [saved] : [], contact);
    store.put({ scope, id: value.user.id, ...parseContact(value) });
  };
  await done;
}

/** Upgrade old contacts from lightweight timeline metadata without loading image payloads. */
function restoreContactTimes({ tx, scope, values }: {
  tx: IDBTransaction; scope: string; values: LoungeContact[];
}) {
  const missing = new Map(values.filter(value => value.direct && value.lastMessageAt === undefined)
    .map(value => [value.user.id, value]));
  if (!missing.size) return;
  const cursor = tx.objectStore(META).index('timeline').openCursor(
    IDBKeyRange.bound([scope, -Number.MAX_SAFE_INTEGER, ''], [scope, Number.MAX_SAFE_INTEGER, []]), 'prev');
  const save = (contact: LoungeContact, time: number) => {
    contact.lastMessageAt = time;
    tx.objectStore(CONTACTS).put({ scope, id: contact.user.id, ...contact });
    missing.delete(contact.user.id);
  };
  cursor.onsuccess = () => {
    const row = cursor.result;
    if (!row) { for (const contact of missing.values()) save(contact, 0); return; }
    const metadata = row.value as Metadata;
    const contact = missing.get(metadata.conversation ?? '');
    if (contact) save(contact, metadata.time);
    if (missing.size) row.continue();
  };
}
