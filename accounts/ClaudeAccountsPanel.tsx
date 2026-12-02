import { Alert, Button, Space, Table, Tag, Typography } from 'antd';
import { uiText } from '../localization/uiText';
import { useGuiLanguage } from '../localization/useGuiLanguage';
import { maskAccountEmail } from './privacy';
import { ClaudeAccountDialogs } from './ClaudeAccountDialogs';
import { useClaudeAccounts } from './useClaudeAccounts';
import { claudeAccountError, type ClaudeAccountSummary, type ClaudeAccountTransport } from './claudeAccounts';

/** The connected computer owns all account state; the browser receives metadata only. */
export function ClaudeAccountsPanel({ transport, ready, privacyMode = true, add, onAdded }: {
  transport: ClaudeAccountTransport; ready: boolean; privacyMode?: boolean; add?: boolean; onAdded?: () => void;
}) {
  useGuiLanguage();
  const manager = useClaudeAccounts(transport, ready);
  const { accounts, loading, busy, error, notice, setNotice, setDialog, perform, reload } = manager;
  return <Space direction="vertical" style={{ width: '100%' }} size="middle">
    <Space wrap>
      <Typography.Text type="secondary">{uiText('client.officialAccounts.deviceHint')}</Typography.Text>
      <Button disabled={!ready || busy} loading={loading} onClick={() => reload()}>
        {uiText('client.officialAccounts.refresh')}</Button>
      <Button type="primary" disabled={!ready} onClick={() => setDialog({ kind: 'login' })}>
        {uiText('client.officialAccounts.title')}</Button>
    </Space>
    {!ready && <Alert type="info" message={uiText('client.officialAccounts.noDevice')} />}
    {error && <Alert type="error" showIcon message={error} />}
    {notice && <Alert type="success" showIcon message={uiText(`client.officialAccounts.${notice}`)}
      closable onClose={() => setNotice(undefined)} />}
    <Table<ClaudeAccountSummary> size="small" rowKey="id" dataSource={accounts} loading={loading}
      pagination={false} scroll={{ x: 640 }} columns={[
        { title: uiText('client.accounts.accounts'), key: 'account', render: (_, account) => <Space direction="vertical" size={0}>
          <Typography.Text>{privacyMode ? maskAccountEmail(account.email) : account.email}</Typography.Text>
          <Typography.Text type="secondary">{account.plan}</Typography.Text>
          {account.usage.error && <Typography.Text type="danger">{claudeAccountError(account.usage.error)}</Typography.Text>}
        </Space> },
        { title: uiText('client.officialAccounts.source'), key: 'source', width: 120,
          render: () => <Tag>Claude Code</Tag> },
        { key: 'actions', width: 300, render: (_, account) => <Space wrap size={4}>
          <Button size="small" type={account.active ? 'default' : 'primary'} disabled={account.active || busy}
            onClick={() => void perform('activate', account.id)}>{account.active
              ? uiText('client.officialAccounts.current') : uiText('client.accounts.switch')}</Button>
          <Button size="small" disabled={busy} onClick={() => void perform('refresh', account.id)}>
            {uiText('client.officialAccounts.refresh')}</Button>
          <Button size="small" disabled={busy} onClick={() => setDialog({ kind: 'login', id: account.id })}>
            {uiText('client.officialAccounts.reauthorize')}</Button>
          {account.active ? <Button size="small" disabled={busy} onClick={() => void perform('deactivate', account.id)}>
            {uiText('client.officialAccounts.deactivate')}</Button>
            : <Button size="small" danger disabled={busy} onClick={() => setDialog({ kind: 'remove', id: account.id })}>
                {uiText('client.officialAccounts.remove')}</Button>}
        </Space> },
      ]} />
    <ClaudeAccountDialogs manager={manager} add={add} onClose={onAdded} />
  </Space>;
}
