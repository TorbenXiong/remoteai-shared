import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Modal, Space, Table, Tag, Typography, theme } from 'antd';
import { uiText } from '../localization/uiText';
import { useGuiLanguage } from '../localization/useGuiLanguage';
import { maskAccountEmail } from './privacy';
import { AntigravityAccountModal } from './AntigravityAccountModal';
import { antigravityError, antigravityPlan, type AntigravityAccount, type AntigravityTransport } from './antigravityAccounts';

export function AntigravityAccountsPanel({ transport, ready, privacyMode = true, add, onAdded, revision }: {
  transport: AntigravityTransport; ready: boolean; privacyMode?: boolean; add?: boolean;
  onAdded?: () => void; revision?: unknown;
}) {
  useGuiLanguage();
  const { token } = theme.useToken();
  const [accounts, setAccounts] = useState<AntigravityAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [login, setLogin] = useState<{ accountId?: string }>();
  const [removing, setRemoving] = useState<string>();
  const generation = useRef(0);
  const inFlight = useRef<Promise<AntigravityAccount[]>>();
  const refresh = useCallback(async () => {
    if (!ready) return;
    const expected = generation.current;
    const request = inFlight.current ??= transport.request<AntigravityAccount[]>({ action: 'list' });
    setLoading(true);
    try {
      const items = await request;
      if (generation.current === expected) { setAccounts(items); setError(''); }
    } catch (error) { if (generation.current === expected) setError(antigravityError(error)); }
    finally {
      if (inFlight.current === request) inFlight.current = undefined;
      if (generation.current === expected) setLoading(false);
    }
  }, [transport, ready]);
  useEffect(() => {
    setAccounts([]); void refresh();
    return () => { generation.current++; inFlight.current = undefined; };
  }, [refresh, revision]);
  const perform = async (action: 'refresh' | 'delete', id: string) => {
    if (busy) return;
    setBusy(true);
    try { await transport.request({ action, id }); await refresh(); }
    catch (error) { setError(antigravityError(error)); }
    finally { setBusy(false); }
  };
  const close = () => { setLogin(undefined); onAdded?.(); };
  return <section style={{ margin: '1em', padding: '1.25em', borderRadius: token.borderRadiusLG,
    border: `1px solid ${token.colorBorderSecondary}`, background: token.colorBgContainer }}>
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap><Typography.Text strong>Antigravity</Typography.Text>
        <Button disabled={!ready || busy} loading={loading} onClick={() => void refresh()}>
          {uiText('client.officialAccounts.refresh')}</Button>
        <Button disabled={!ready || busy} onClick={() => setLogin({})}>{uiText('client.antigravity.signIn')}</Button>
      </Space>
      <Typography.Text type="secondary">{uiText('client.antigravity.hint')}</Typography.Text>
      {!ready && <Alert type="info" message={uiText('client.officialAccounts.noDevice')} />}
      {error && <Alert type="error" showIcon message={error} />}
      <Table<AntigravityAccount> size="small" rowKey="id" dataSource={accounts} loading={loading}
        pagination={false} scroll={{ x: 520 }} columns={[
          { title: uiText('client.accounts.accounts'), key: 'account', render: (_, account) =>
            <Space direction="vertical" size={0}>
              <Typography.Text>{privacyMode ? maskAccountEmail(account.email) : account.email}</Typography.Text>
              <Typography.Text type="secondary">{antigravityPlan(account.plan)}</Typography.Text>
            </Space> },
          { title: uiText('client.officialAccounts.source'), key: 'source', render: () => <Tag>Antigravity</Tag> },
          { key: 'actions', render: (_, account) => <Space wrap size={4}>
            <Button size="small" disabled={busy || !ready} onClick={() => void perform('refresh', account.id)}>
              {uiText('client.officialAccounts.refresh')}</Button>
            <Button size="small" disabled={busy || !ready} onClick={() => setLogin({ accountId: account.id })}>
              {uiText('client.officialAccounts.reauthorize')}</Button>
            <Button size="small" danger disabled={busy || !ready} onClick={() => setRemoving(account.id)}>
              {uiText('client.officialAccounts.remove')}</Button>
          </Space> },
        ]} />
    </Space>
    {ready && (login || add) && <AntigravityAccountModal transport={transport} accountId={login?.accountId}
      onClose={close} onSaved={() => { close(); void refresh(); }} />}
    <Modal open={Boolean(removing)} width={400} title={uiText('client.officialAccounts.remove')}
      okText={uiText('client.officialAccounts.remove')} cancelText={uiText('client.officialAccounts.cancel')}
      okButtonProps={{ danger: true }} onCancel={() => setRemoving(undefined)} onOk={() => {
        if (removing) void perform('delete', removing); setRemoving(undefined);
      }}>{uiText('client.antigravity.removeHint')}</Modal>
  </section>;
}
