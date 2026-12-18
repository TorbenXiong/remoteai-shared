import { randomUUID } from '../crypto/randomUUID';
import type { BrowserClient } from './automation';

/** Open an explicitly chosen link on the computer serving the hosted app. */
export async function openHostedStandalone(client: BrowserClient, source: 'lounge' | 'mailbox' | 'notes', url: string) {
  const requestId = randomUUID();
  const { tab } = await client.request({ threadId: `${source}-${requestId}`,
    command: { action: 'open', destination: 'standalone', url, requestId } });
  if (!tab) throw new Error('Browser unavailable');
  return tab;
}
