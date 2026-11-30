import { subscribeGuiEvent } from './webEvents';

/** Subscribe synchronously while retaining cleanup if the hosted handshake finishes later. */
export function subscribeHostedBackendEvent<T>(
  name: string, receive: (payload: T) => void | Promise<void>,
): () => void {
  let stopped = false;
  let unsubscribe: (() => void) | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  const connect = () => {
    if (stopped) return;
    void subscribeGuiEvent<T>(name, (payload) => {
      // Consumers own their error feedback; a failed refresh must not break delivery to other views.
      if (!stopped) void Promise.resolve().then(() => { if (!stopped) return receive(payload); }).catch(() => undefined);
    }).then((stop) => {
      if (stopped) stop();
      else unsubscribe = stop;
    }).catch(() => {
      if (!stopped) retry = setTimeout(connect, 1500);
    });
  };
  connect();
  return () => { stopped = true; clearTimeout(retry); unsubscribe?.(); };
}

/** State invalidations must refresh once after a replay gap, even if the original event was evicted. */
export function subscribeHostedInvalidation(name: string, refresh: () => void | Promise<void>): () => void {
  const changed = subscribeHostedBackendEvent(name, refresh);
  const restored = subscribeHostedBackendEvent<{ method?: string }>('codex-gui-event', (event) => {
    if (event.method === 'connection/restored') return refresh();
  });
  return () => { changed(); restored(); };
}
