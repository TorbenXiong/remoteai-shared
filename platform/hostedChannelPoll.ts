import {
  STREAM_CLOSED, StreamFailure, streamExchange, type StreamIdentity, type StreamPoll,
} from './hostedStreamRequest';

const MAX_STREAMS = 64;
interface Reader extends StreamIdentity { cursor: number }
interface Reply { id: string; poll?: StreamPoll<unknown>; error?: string }
interface Pending {
  reader: Reader;
  resolve: (value: StreamPoll<unknown>) => void;
  reject: (reason: unknown) => void;
  detach: () => void;
  cancelled: boolean;
}
const waiting = new Set<Pending>();
let current: { entries: Pending[]; abort: AbortController } | undefined;
let scheduled: ReturnType<typeof setTimeout> | undefined;
let rotation = 0;

/** A page uses one bounded HTTP poll, leaving HTTP/1 sockets available for sends and acknowledgements. */
export function pollHostedChannel(reader: Reader, signal: AbortSignal): Promise<StreamPoll<unknown>> {
  if (signal.aborted || waiting.size + (current?.entries.length ?? 0) >= MAX_STREAMS) {
    return Promise.reject(new StreamFailure(STREAM_CLOSED));
  }
  return new Promise((resolve, reject) => {
    const entry: Pending = { reader, resolve, reject, detach: () => {}, cancelled: false };
    const cancel = () => {
      entry.cancelled = true;
      waiting.delete(entry);
      entry.detach();
      reject(new StreamFailure(STREAM_CLOSED));
      if (current?.entries.every(item => item.cancelled)) current.abort.abort();
      if (!waiting.size && scheduled !== undefined) { clearTimeout(scheduled); scheduled = undefined; }
    };
    entry.detach = () => signal.removeEventListener('abort', cancel);
    signal.addEventListener('abort', cancel, { once: true });
    waiting.add(entry);
    schedule();
  });
}

function schedule() {
  if (current || scheduled !== undefined || !waiting.size) return;
  // Let completed per-channel consumers rejoin before constructing the next batch.
  scheduled = setTimeout(() => { scheduled = undefined; void run(); }, 0);
}

async function run() {
  const entries = [...waiting].sort((left, right) => left.reader.id.localeCompare(right.reader.id));
  waiting.clear();
  if (!entries.length) return;
  // Rotate priority so a channel producing large frames cannot starve other channels' bounded output.
  const offset = rotation++ % entries.length;
  entries.push(...entries.splice(0, offset));
  const batch = { entries, abort: new AbortController() };
  current = batch;
  try {
    const replies = await streamExchange<Reply[]>({ action: 'pollMany', streams: entries.map(item => item.reader) },
      batch.abort.signal);
    const byId = validate(replies, entries);
    for (const entry of entries) {
      if (entry.cancelled) continue;
      const reply = byId.get(entry.reader.id)!;
      if (reply.error) entry.reject(new StreamFailure(reply.error));
      else entry.resolve(reply.poll!);
    }
  } catch (error) {
    for (const entry of entries) if (!entry.cancelled) entry.reject(error);
  } finally {
    for (const entry of entries) entry.detach();
    current = undefined;
    schedule();
  }
}

function validate(replies: Reply[], entries: Pending[]): Map<string, Reply> {
  if (!Array.isArray(replies) || replies.length !== entries.length) throw new StreamFailure(STREAM_CLOSED);
  const byId = new Map(replies.map(reply => [reply.id, reply]));
  if (byId.size !== entries.length || entries.some(entry => {
    const reply = byId.get(entry.reader.id);
    return !reply || (!reply.error && !Array.isArray(reply.poll?.events));
  })) throw new StreamFailure(STREAM_CLOSED);
  return byId;
}
