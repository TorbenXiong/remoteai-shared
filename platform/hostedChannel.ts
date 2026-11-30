import { hostedFetch } from './localBackend';

const STREAM_PATH = '/__codex_switch__/streams';
const MAX_PENDING_REQUESTS = 16;
const MAX_RECONNECTS = 8;
const REQUEST_TIMEOUT_MS = 60_000;
const CLOSED = 'client.hostedStream.closed';

export type HostedChannelState = 'open' | 'reconnecting' | 'closed';
export interface HostedChannel<Result> {
  readonly result: Result;
  request<T = void>(command: string, args?: Record<string, unknown>): Promise<T>;
  close(): Promise<void>;
}
interface Options<Event> {
  command: string;
  args?: Record<string, unknown>;
  onEvent: (event: Event, channel: string) => void;
  onBinary?: (data: ArrayBuffer, channel: string) => void;
  onState?: (state: HostedChannelState, reason?: string) => void;
  signal?: AbortSignal;
}
interface Frame<Event> { sequence: number; channel: string; payload?: Event; binary?: string }
interface Poll<Event> { events: Frame<Event>[]; closed: boolean; reason?: string; retry?: boolean }
interface Identity { id: string; token: string }

class StreamFailure extends Error {
  constructor(message: string, readonly retryable = false) { super(message); }
}

async function exchange<T>(body: object, signal?: AbortSignal, keepalive = false): Promise<T> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const response = await hostedFetch(STREAM_PATH, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: signal ? AbortSignal.any([signal, timeout]) : timeout, keepalive,
  });
  if (!response.ok) throw new StreamFailure(CLOSED, response.status >= 500);
  const value = await response.json() as { ok: boolean; result: T; error?: string };
  if (!value.ok) throw new StreamFailure(value.error || CLOSED);
  return value.result;
}

/** All payloads travel through the hosting client's authenticated same-origin endpoint. */
export async function openHostedChannel<Result, Event>(options: Options<Event>): Promise<HostedChannel<Result>> {
  const opened = await exchange<Identity & { result: Result }>({
    action: 'open', command: options.command, args: options.args ?? {},
  }, options.signal);
  const channel = new ChannelSession(opened, options);
  if (options.signal?.aborted) {
    await channel.close();
    throw new StreamFailure(CLOSED);
  }
  channel.start();
  return channel;
}

class ChannelSession<Result, Event> implements HostedChannel<Result> {
  readonly result: Result;
  private readonly abort = new AbortController();
  private cursor = 0;
  private stopped = false;
  private pending = 0;
  private closeRequest?: Promise<void>;
  constructor(private readonly identity: Identity & { result: Result }, private readonly options: Options<Event>) {
    this.result = identity.result;
  }

  start() {
    window.addEventListener('pagehide', this.unload);
    this.options.signal?.addEventListener('abort', this.unload, { once: true });
    this.options.onState?.('open');
    void this.poll();
  }

  async request<T = void>(command: string, args: Record<string, unknown> = {}): Promise<T> {
    if (this.stopped || this.pending >= MAX_PENDING_REQUESTS) throw new StreamFailure(CLOSED);
    this.pending++;
    try {
      // Mutations are never retried: an interrupted response does not prove that the operation failed.
      return await exchange<T>({ ...this.credentials(), action: 'invoke', command, args }, this.abort.signal);
    } finally { this.pending--; }
  }

  close = (): Promise<void> => {
    this.stop();
    return this.closeRequest ??= exchange<void>({ ...this.credentials(), action: 'close' }, undefined, true);
  };

  private credentials(): Identity { return { id: this.identity.id, token: this.identity.token }; }
  private unload = () => { void this.close().catch(() => undefined); };

  private stop(reason?: string) {
    if (this.stopped) return;
    this.stopped = true;
    this.abort.abort();
    window.removeEventListener('pagehide', this.unload);
    this.options.signal?.removeEventListener('abort', this.unload);
    this.options.onState?.('closed', reason);
  }

  private async poll() {
    let failures = 0;
    while (!this.stopped) {
      try {
        const reply = await exchange<Poll<Event>>({ ...this.credentials(), action: 'poll', cursor: this.cursor },
          this.abort.signal);
        if (this.stopped) return;
        if (reply.retry) {
          if (failures >= MAX_RECONNECTS) throw new StreamFailure(CLOSED);
          this.options.onState?.('reconnecting');
          await this.backoff(++failures);
          continue;
        }
        if (failures) this.options.onState?.('open');
        failures = 0;
        this.deliver(reply.events);
        if (reply.closed) { this.stop(reply.reason || CLOSED); return; }
      } catch (error) {
        if (this.stopped) return;
        if (error instanceof StreamFailure && !error.retryable || failures >= MAX_RECONNECTS) {
          this.stop(error instanceof Error ? error.message : CLOSED);
          void this.close().catch(() => undefined);
          return;
        }
        this.options.onState?.('reconnecting');
        await this.backoff(++failures);
      }
    }
  }

  private deliver(events: Frame<Event>[]) {
    for (const event of events) {
      if (event.sequence <= this.cursor) continue;
      if (event.sequence !== this.cursor + 1) throw new StreamFailure(CLOSED);
      if (event.binary !== undefined) {
        const bytes = Uint8Array.from(atob(event.binary), value => value.charCodeAt(0));
        this.options.onBinary?.(bytes.buffer, event.channel);
      } else this.options.onEvent(event.payload as Event, event.channel);
      this.cursor = event.sequence;
    }
  }

  private backoff(attempt: number): Promise<void> {
    return new Promise(resolve => {
      const finish = () => { clearTimeout(timer); this.abort.signal.removeEventListener('abort', finish); resolve(); };
      const timer = setTimeout(finish, Math.min(250 * 2 ** attempt, 4000));
      this.abort.signal.addEventListener('abort', finish, { once: true });
    });
  }
}
