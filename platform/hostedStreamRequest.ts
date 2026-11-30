import { hostedFetch } from './localBackend';

const STREAM_PATH = '/__codex_switch__/streams';
const REQUEST_TIMEOUT_MS = 60_000;
export const STREAM_CLOSED = 'client.hostedStream.closed';
export interface StreamIdentity { id: string; token: string }
export interface StreamFrame<Event> { sequence: number; channel: string; payload?: Event; binary?: string }
export interface StreamPoll<Event> { events: StreamFrame<Event>[]; closed: boolean; reason?: string; retry?: boolean }

export class StreamFailure extends Error {
  constructor(message: string, readonly retryable = false) { super(message); }
}

export async function streamExchange<T>(body: object, signal?: AbortSignal, keepalive = false): Promise<T> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const response = await hostedFetch(STREAM_PATH, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: signal ? AbortSignal.any([signal, timeout]) : timeout, keepalive,
  });
  if (!response.ok) throw new StreamFailure(STREAM_CLOSED, response.status >= 500);
  const value = await response.json() as { ok: boolean; result: T; error?: string };
  if (!value.ok) throw new StreamFailure(value.error || STREAM_CLOSED);
  return value.result;
}
