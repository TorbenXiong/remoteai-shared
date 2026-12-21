import { useCallback, useEffect, useRef, useState } from 'react';
import type { P2pChange, P2pClient, P2pSnapshot } from '../remote-chat/p2pSettings';

interface State {
  client: P2pClient;
  snapshot?: P2pSnapshot;
  error?: 'read' | 'write';
  pending?: 'read' | 'write';
}

/** Commit one edit at a time, using the host's canonical result, including any other viewer's edits. */
export function useP2pSettings(client: P2pClient) {
  const [state, setState] = useState<State>({ client, pending: 'read' });
  const request = useRef<symbol | undefined>(undefined);
  const refresh = useCallback(async () => {
    if (request.current) return;
    const id = request.current = Symbol();
    setState(old => ({ client, snapshot: old.client === client ? old.snapshot : undefined, pending: 'read' }));
    try {
      const snapshot = await client.read();
      if (!snapshot?.settings?.addresses || !snapshot.settings.protocol ||
        (snapshot.candidates !== null && !Array.isArray(snapshot.candidates))) {
        throw new Error('Invalid P2P snapshot');
      }
      if (request.current === id) setState({ client, snapshot });
    } catch {
      if (request.current === id) setState({ client, error: 'read' });
    } finally {
      if (request.current === id) request.current = undefined;
    }
  }, [client]);

  useEffect(() => {
    void refresh();
    return () => { request.current = undefined; };
  }, [refresh]);

  const snapshot = client === state.client ? state.snapshot : undefined;
  async function change(edit: P2pChange) {
    if (!snapshot || request.current) return false;
    const id = request.current = Symbol();
    setState({ client, snapshot, pending: 'write' });
    try {
      const settings = await client.change(edit);
      if (!settings?.addresses || !settings.protocol) throw new Error('Invalid P2P settings');
      if (request.current !== id) return false;
      setState({ client, snapshot: { ...snapshot, settings } });
      return true;
    } catch {
      if (request.current === id) setState({ client, snapshot, error: 'write' });
      return false;
    } finally {
      if (request.current === id) request.current = undefined;
    }
  }
  return { snapshot, error: state.error, pending: state.pending, change, refresh };
}
