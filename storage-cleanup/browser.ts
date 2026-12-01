import { randomUUID } from '../crypto/randomUUID';
import type { CleanupRequest, CleanupResult, CleanupService } from './types';

// Only downloaded home packages are replaceable. IndexedDB includes offline messages and attachments.
const CACHE_NAME = 'remoteai-browser-home-packages';
const SCAN_LIFETIME = 15 * 60 * 1000;
interface Entry { request: Request; bytes: number; digest: string }
let snapshot: { id: string; time: number; entries: Entry[] } | null = null;
let busy = false;

async function fingerprint(response: Response) {
  const bytes = await response.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return { bytes: bytes.byteLength, digest: Array.from(new Uint8Array(hash)).join(',') };
}

async function cache() {
  if (!globalThis.caches || !globalThis.crypto?.subtle) throw new Error('client.cleanup.unavailable');
  return (await caches.keys()).includes(CACHE_NAME) ? caches.open(CACHE_NAME) : null;
}

async function scan() {
  if (busy) throw new Error('client.cleanup.busy');
  busy = true;
  try {
    const store = await cache();
    const entries: Entry[] = [];
    for (const request of await store?.keys() ?? []) {
      const response = await store?.match(request);
      if (response) entries.push({ request, ...await fingerprint(response) });
    }
    snapshot = { id: randomUUID(), time: Date.now(), entries };
    return { scanId: snapshot.id, groups: [{ id: 'browserCache' as const,
      bytes: entries.reduce((sum, entry) => sum + entry.bytes, 0), files: entries.length, skipped: 0 }] };
  } finally { busy = false; }
}

async function clean(request: CleanupRequest): Promise<CleanupResult> {
  if (busy) throw new Error('client.cleanup.busy');
  if (request.categories.length !== 1 || request.categories[0] !== 'browserCache') {
    throw new Error('client.cleanup.invalidSelection');
  }
  const scanned = snapshot;
  if (!scanned || request.scanId !== scanned.id || Date.now() - scanned.time > SCAN_LIFETIME) {
    throw new Error('client.cleanup.expired');
  }
  busy = true;
  snapshot = null;
  try {
    const store = await cache();
    const result: CleanupResult = { freedBytes: 0, removedFiles: 0, skippedFiles: 0, failedFiles: 0 };
    for (const entry of scanned.entries) {
      try {
        const response = await store?.match(entry.request);
        if (!response || (await fingerprint(response)).digest !== entry.digest) { result.skippedFiles++; continue; }
        if (await store?.delete(entry.request)) { result.freedBytes += entry.bytes; result.removedFiles++; }
        else result.skippedFiles++;
      } catch { result.failedFiles++; }
    }
    return result;
  } finally { busy = false; }
}

export const browserCleanup: CleanupService = { scope: 'browser', scan, clean };
