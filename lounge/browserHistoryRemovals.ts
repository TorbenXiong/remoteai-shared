import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';
import { conversationRemovalKey, messageRemovalKey, parseHistoryRemovals, removalTarget } from './historyRemovals';
import { historyKey } from './archive';
import type { LoungeMessage } from './types';

export const HISTORY_REMOVALS_STORE = 'history-removals';
interface RemovalRow { scope: string; key: string; time: number }
interface HistoryMetadata { scope: string; key: string; time: number; conversation?: string }
const scopeRange = (scope: string) => IDBKeyRange.bound([scope, ''], [scope, []]);

// The relay stamps retries with the current time. Keep only a digest of each cleared group identity.
// A separate compound scope keeps these point lookups out of startup memory and device sync pages.
const clearedGroupScope = (scope: string) => [scope, 'cleared-group'];
const groupDigest = (key: string) => bytesToHex(sha256(utf8ToBytes(key)));

// Only send an invalidation. Each open page reads its own account's durable markers from IndexedDB.
function removalChannel() {
  if (typeof BroadcastChannel === 'undefined') return;
  try { return new BroadcastChannel('remoteai-lounge-history-removals'); }
  catch { return; } // Some embedded browsers disable messaging between pages.
}

export function subscribeHistoryRemovals(refresh: () => void) {
  const channel = removalChannel();
  if (channel) channel.onmessage = refresh;
  return () => channel?.close();
}

export function notifyHistoryRemovals() {
  const channel = removalChannel();
  channel?.postMessage(null);
  channel?.close();
}

export function readHistoryRemovals(tx: IDBTransaction, scope: string, loaded: (entries: Record<string, number>) => void) {
  const request = tx.objectStore(HISTORY_REMOVALS_STORE).getAll(scopeRange(scope));
  request.onsuccess = () => loaded(Object.fromEntries((request.result as RemovalRow[])
    .filter(Boolean).map(row => [row.key, row.time])));
}

// WebKit's in-memory store may retain keys with undefined values after an abort.
// Re-read inside the deleting transaction so a successful write in a different tab always wins.
export function deleteEmptyHistoryRow(store: IDBObjectStore, key: IDBValidKey) {
  const read = store.get(key);
  read.onsuccess = () => { if (read.result === undefined) store.delete(key); };
}

/** Both marker reads and the write run in the same transaction as the archive save. */
export function saveUnlessHistoryRemoved(options: {
  tx: IDBTransaction; scope: string; message: LoungeMessage; save: () => void;
}) {
  const { tx, scope, message, save } = options, store = tx.objectStore(HISTORY_REMOVALS_STORE);
  const key = historyKey(message);
  const checkRecord = () => {
    const record = store.get([scope, messageRemovalKey(key)]);
    record.onsuccess = () => { if (!record.result) save(); };
  };
  const conversation = store.get([scope, conversationRemovalKey(message.conversation ?? '')]);
  conversation.onsuccess = () => {
    if (Date.parse(message.sentAt) <= (conversation.result?.time ?? 0)) return;
    if (message.conversation || !conversation.result) { checkRecord(); return; }
    const cleared = store.get([clearedGroupScope(scope), groupDigest(key)]);
    cleared.onsuccess = () => { if (!cleared.result) checkRecord(); };
  };
}

export function applyHistoryRemovals(tx: IDBTransaction, scope: string, value: Record<string, number>,
  failedKeys: readonly string[] = []) {
  const entries = parseHistoryRemovals(value), markers = tx.objectStore(HISTORY_REMOVALS_STORE);
  const metadata = tx.objectStore('metadata'), content = tx.objectStore('content');
  const remember = (key: string) => markers.put({ scope: clearedGroupScope(scope), key: groupDigest(key) });
  // Aborted writes have no metadata for the cursor to visit. Protect them in the same clear transaction.
  for (const key of failedKeys) remember(key);
  for (const [key, time] of Object.entries(entries)) {
    const target = removalTarget(key), previous = markers.get([scope, key]);
    previous.onsuccess = () => {
      const through = Math.max(time, previous.result?.time ?? 0);
      markers.put({ scope, key, time: through });
      if ('message' in target) {
        metadata.delete([scope, target.message]); content.delete([scope, target.message]); return;
      }
      const cursor = metadata.openCursor(scopeRange(scope));
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        const message = row.value as HistoryMetadata | undefined;
        if (!message) {
          deleteEmptyHistoryRow(content, row.primaryKey);
          row.delete();
        } else if ((message.conversation ?? '') === target.conversation && message.time <= through) {
          if (!target.conversation) remember(message.key);
          content.delete([scope, message.key]); row.delete();
        }
        row.continue();
      };
    };
  }
}
