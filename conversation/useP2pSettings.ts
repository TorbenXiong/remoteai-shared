import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MappingReport, P2pChange, P2pClient, P2pSettings, P2pSnapshot } from '../remote-chat/p2pSettings';

const MAPPING_TIMEOUT_MS = 12_000;
const unavailable: MappingReport = { status: 'failed', mappings: [] };

/** Never hold up edits while the selected PC is waiting on its binding services. */
function useMappings(client: P2pClient, settings: P2pSettings | undefined, refresh: number) {
  const scope = useMemo(() => Symbol(), [client, refresh, settings?.protocol, settings?.family,
    settings?.webRtc, settings?.nativeTcp, settings?.easyTier]);
  const [result, setResult] = useState<{ scope: symbol; report: MappingReport }>();
  const ready = !!settings;
  useEffect(() => {
    if (!ready) return;
    let active = true;
    const finish = (report: MappingReport) => {
      if (!active) return;
      active = false;
      clearTimeout(timer);
      setResult({ scope, report });
    };
    const timer = setTimeout(() => finish(unavailable), MAPPING_TIMEOUT_MS);
    void Promise.resolve().then(() => client.mappings()).then(report => {
      if (!Array.isArray(report?.mappings) || !['complete', 'partial', 'failed', 'disabled'].includes(report.status)) {
        finish(unavailable);
      } else finish(report);
    }).catch(() => finish(unavailable));
    return () => { active = false; clearTimeout(timer); };
  }, [client, ready, scope]);
  return result?.scope === scope ? result.report : undefined;
}

interface State {
  client: P2pClient;
  snapshot?: P2pSnapshot;
  error?: 'read' | 'write';
  pending?: 'read' | 'write';
}

/** Commit one edit at a time, using the host's canonical result, including any other viewer's edits. */
export function useP2pSettings(client: P2pClient) {
  const [state, setState] = useState<State>({ client, pending: 'read' });
  const [revision, setRevision] = useState(0);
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
      if (request.current === id) {
        setState({ client, snapshot });
        setRevision(previous => previous + 1);
      }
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
  const report = useMappings(client, snapshot?.settings, revision);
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
  return { snapshot, report, error: state.error, pending: state.pending, change, refresh };
}
