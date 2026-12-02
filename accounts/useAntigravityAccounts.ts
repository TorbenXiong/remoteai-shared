import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createDashboardLoader } from '../token-usage/dashboardLoader';
import { antigravityError, type AntigravityAccount, type AntigravityTransport } from './antigravityAccounts';

type AccountDialog = { kind: 'login'; id?: string } | { kind: 'remove'; id: string };
export type AntigravityManagement = ReturnType<typeof useAntigravityAccounts>;

export function useAntigravityAccounts(transport: AntigravityTransport, ready: boolean, revision?: unknown) {
  const [accounts, setAccounts] = useState<AntigravityAccount[]>([]);
  const [loading, setLoading] = useState(ready);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [dialog, setDialog] = useState<AccountDialog>();
  const [refreshKey, setRefreshKey] = useState(0);
  const reload = useCallback(() => setRefreshKey(key => key + 1), []);
  const scope = useRef(0);
  const writing = useRef(false);
  const schedule = useRef(createDashboardLoader());

  useLayoutEffect(() => {
    setAccounts([]); setDialog(undefined); setError(''); setActionError(''); setBusy(false);
    return () => { scope.current++; writing.current = false; };
  }, [transport, ready]);

  useEffect(() => {
    setLoading(ready);
    if (!ready) return;
    let current = true;
    void schedule.current(async () => {
      if (!current) return;
      try {
        const items = await transport.request<AntigravityAccount[]>({ action: 'list' });
        if (current) { setAccounts(items); setError(''); }
      } catch (error) {
        if (current) setError(antigravityError(error));
      } finally { if (current) setLoading(false); }
    }, true);
    return () => { current = false; };
  }, [transport, ready, revision, refreshKey]);

  const perform = useCallback(async (action: 'refresh' | 'delete', ids: string | string[]) => {
    if (!ready || writing.current) return;
    const generation = scope.current;
    writing.current = true;
    setBusy(true); setActionError('');
    for (const id of typeof ids === 'string' ? [ids] : ids) {
      if (scope.current !== generation) return;
      try { await transport.request({ action, id }); }
      catch (error) { if (scope.current === generation) setActionError(antigravityError(error)); }
    }
    if (scope.current !== generation) return;
    writing.current = false;
    setBusy(false); reload();
  }, [ready, reload, transport]);
  return useMemo(() => ({
    accounts, loading, ready, error: actionError || error, busy, dialog, setDialog, perform, reload, transport,
    refreshAll: () => perform('refresh', accounts.map(account => account.id)),
  }), [accounts, loading, ready, actionError, error, busy, dialog, perform, reload, transport]);
}
