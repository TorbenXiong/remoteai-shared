import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createDashboardLoader } from '../token-usage/dashboardLoader';
import { claudeAccountError, type ClaudeAccountSummary, type ClaudeAccountTransport } from './claudeAccounts';

type Action = 'activate' | 'deactivate' | 'refresh' | 'delete';
type Dialog = { kind: 'login'; id?: string } | { kind: 'remove'; id: string };
export type ClaudeManagement = ReturnType<typeof useClaudeAccounts>;

export function useClaudeAccounts(transport: ClaudeAccountTransport, ready: boolean) {
  const [accounts, setAccounts] = useState<ClaudeAccountSummary[]>([]);
  const [loading, setLoading] = useState(ready);
  const [busy, setBusy] = useState(false);
  const [listError, setListError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState<'switched' | 'deactivated'>();
  const [dialog, setDialog] = useState<Dialog>();
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision(value => value + 1), []);
  const generation = useRef(0);
  const writing = useRef(false);
  const schedule = useRef(createDashboardLoader());

  useLayoutEffect(() => {
    setAccounts([]); setLoading(ready); setBusy(false); setDialog(undefined); setNotice(undefined);
    setListError(''); setActionError('');
    return () => { generation.current++; writing.current = false; };
  }, [transport, ready]);

  useEffect(() => {
    if (!ready) return;
    let current = true;
    setLoading(true);
    void schedule.current(async () => {
      if (!current) return;
      try {
        const result = await transport.request<ClaudeAccountSummary[]>({ action: 'list' });
        if (current) { setAccounts(result); setListError(''); }
      } catch (error) {
        if (current) setListError(claudeAccountError(error));
      } finally { if (current) setLoading(false); }
    }, true);
    return () => { current = false; };
  }, [transport, ready, revision]);

  const perform = async (action: Action, ids: string | string[]) => {
    if (!ready || writing.current) return;
    const expected = generation.current;
    writing.current = true;
    setBusy(true); setActionError(''); setNotice(undefined);
    for (const id of typeof ids === 'string' ? [ids] : ids) {
      if (expected !== generation.current) return;
      try {
        await transport.request(action === 'deactivate' ? { action } : { action, id });
        if (expected !== generation.current) return;
        if (action === 'activate') setNotice('switched');
        if (action === 'deactivate') setNotice('deactivated');
      } catch (error) {
        if (expected === generation.current) setActionError(claudeAccountError(error));
      }
    }
    if (expected !== generation.current) return;
    writing.current = false; setBusy(false); reload();
  };
  return { accounts, ready, loading, busy, error: actionError || listError, notice, setNotice,
    dialog, setDialog, transport, perform, reload, refreshAll: () => perform('refresh', accounts.map(item => item.id)) };
}
