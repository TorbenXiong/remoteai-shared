import { conversationRemovalKey, messageRemovalKey, parseHistoryRemovals, removalTarget } from './historyRemovals';
import { historyKey } from './archive';
import type { LoungeMessage } from './types';

export const HISTORY_REMOVALS_STORE = 'history-removals';
interface RemovalRow { scope: string; key: string; time: number }
interface HistoryMetadata { scope: string; key: string; time: number; conversation?: string }
const scopeRange = (scope: string) => IDBKeyRange.bound([scope, ''], [scope, []]);

export function readHistoryRemovals(tx: IDBTransaction, scope: string, loaded: (entries: Record<string, number>) => void) {
  const request = tx.objectStore(HISTORY_REMOVALS_STORE).getAll(scopeRange(scope));
  request.onsuccess = () => loaded(Object.fromEntries((request.result as RemovalRow[]).map(row => [row.key, row.time])));
}

/** Both marker reads and the write run in the same transaction as the archive save. */
export function saveUnlessHistoryRemoved(options: {
  tx: IDBTransaction; scope: string; message: LoungeMessage; save: () => void;
}) {
  const { tx, scope, message, save } = options, store = tx.objectStore(HISTORY_REMOVALS_STORE);
  const conversation = store.get([scope, conversationRemovalKey(message.conversation ?? '')]);
  conversation.onsuccess = () => {
    if (Date.parse(message.sentAt) <= (conversation.result?.time ?? 0)) return;
    const record = store.get([scope, messageRemovalKey(historyKey(message))]);
    record.onsuccess = () => { if (!record.result) save(); };
  };
}

export function applyHistoryRemovals(tx: IDBTransaction, scope: string, value: Record<string, number>) {
  const entries = parseHistoryRemovals(value), markers = tx.objectStore(HISTORY_REMOVALS_STORE);
  const metadata = tx.objectStore('metadata'), content = tx.objectStore('content');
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
        const message = row.value as HistoryMetadata;
        if ((message.conversation ?? '') === target.conversation && message.time <= through) {
          content.delete([scope, message.key]); row.delete();
        }
        row.continue();
      };
    };
  }
}
