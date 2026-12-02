import { Alert, Button, Space, Table, Tag, Typography, theme } from 'antd';
import { uiText } from '../localization/uiText';
import { useGuiLanguage } from '../localization/useGuiLanguage';
import { maskAccountEmail } from './privacy';
import { AntigravityUsageDetails } from './AntigravityUsage';
import { AntigravityAccountDialogs } from './AntigravityAccountActions';
import { useAntigravityAccounts } from './useAntigravityAccounts';
import { accountSourceLabel } from './source';
import { antigravityPlan, type AntigravityAccount, type AntigravityTransport } from './antigravityAccounts';

export function AntigravityAccountsPanel({ transport, ready, privacyMode = true }: {
  transport: AntigravityTransport; ready: boolean; privacyMode?: boolean;
}) {
  useGuiLanguage();
  const { token } = theme.useToken();
  const manager = useAntigravityAccounts(transport, ready);
  const { accounts, loading, busy, error, reload, setDialog, perform } = manager;
  return <section style={{ margin: '1em', padding: '1.25em', borderRadius: token.borderRadiusLG,
    border: `1px solid ${token.colorBorderSecondary}`, background: token.colorBgContainer }}>
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap><Typography.Text strong>Antigravity</Typography.Text>
        <Button disabled={!ready || busy} loading={loading} onClick={reload}>
          {uiText('client.officialAccounts.refresh')}</Button>
        <Button disabled={!ready || busy} onClick={() => setDialog({ kind: 'login' })}>
          {uiText('client.antigravity.signIn')}</Button>
      </Space>
      <Typography.Text type="secondary">{uiText('client.antigravity.hint')}</Typography.Text>
      {!ready && <Alert type="info" message={uiText('client.officialAccounts.noDevice')} />}
      {error && <Alert type="error" showIcon message={error} />}
      <Table<AntigravityAccount> size="small" rowKey="id" dataSource={accounts} loading={loading}
        expandable={{ expandedRowRender: account => <AntigravityUsageDetails usage={account.usage} includeWindows />,
          rowExpandable: account => Boolean(account.usage) }}
        pagination={false} scroll={{ x: 520 }} columns={[
          { title: uiText('client.accounts.accounts'), key: 'account', render: (_, account) =>
            <Space direction="vertical" size={0}>
              <Typography.Text>{privacyMode ? maskAccountEmail(account.email) : account.email}</Typography.Text>
              <Typography.Text type="secondary">{antigravityPlan(account.plan)}</Typography.Text>
            </Space> },
          { title: uiText('client.officialAccounts.source'), key: 'source',
            render: () => <Tag>{accountSourceLabel({ accountSource: 'antigravity' })}</Tag> },
          { key: 'actions', render: (_, account) => <Space wrap size={4}>
            <Button size="small" disabled={busy || !ready} onClick={() => void perform('refresh', account.id)}>
              {uiText('client.officialAccounts.refresh')}</Button>
            <Button size="small" disabled={busy || !ready} onClick={() => setDialog({ kind: 'login', id: account.id })}>
              {uiText('client.officialAccounts.reauthorize')}</Button>
            <Button size="small" danger disabled={busy || !ready}
              onClick={() => setDialog({ kind: 'remove', id: account.id })}>
              {uiText('client.officialAccounts.remove')}</Button>
          </Space> },
        ]} />
    </Space>
    <AntigravityAccountDialogs manager={manager} />
  </section>;
}
