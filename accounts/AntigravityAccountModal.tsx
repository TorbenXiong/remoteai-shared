import { useState } from 'react';
import { Alert, Button, Input, Modal, Space, Typography } from 'antd';
import { ExternalLink, Orbit } from 'lucide-react';
import { uiText } from '../localization/uiText';
import { useGuiLanguage } from '../localization/useGuiLanguage';
import { openExternalUrl } from '../platform/openExternalUrl';
import { AccountLoginChoice, AccountLoginHeader } from './AccountLoginChoice';
import { useAntigravityLogin } from './useAntigravityLogin';
import type { AntigravityTransport } from './antigravityAccounts';

export function AntigravityAccountModal({ transport, accountId, onSaved, onClose }: {
  transport: AntigravityTransport; accountId?: string; onSaved: () => void; onClose: () => void;
}) {
  useGuiLanguage();
  const auth = useAntigravityLogin(transport, accountId, onSaved);
  const [callback, setCallback] = useState('');
  const [browserError, setBrowserError] = useState('');
  const url = auth.login?.authorizationUrl;
  return <Modal open centered width={480} title={<AccountLoginHeader title={uiText('client.antigravity.title')} />}
    footer={null} onCancel={onClose} destroyOnClose>
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Paragraph style={{ margin: 0 }}>{uiText('client.antigravity.hint')}</Typography.Paragraph>
      {!url ? <AccountLoginChoice icon={<Orbit size={22} />} featured loading={auth.busy}
        title={uiText('client.antigravity.signIn')} description={uiText('client.antigravity.signInHint')}
        onClick={() => void auth.start()} /> : <>
        <Alert type="info" showIcon message={uiText('client.antigravity.callbackHint')} />
        <Button block icon={<ExternalLink size={16} />} onClick={() => {
          void openExternalUrl(url).catch(() => setBrowserError(uiText('client.officialAccounts.openBrowserFailed')));
        }}>{uiText('client.officialAccounts.openBrowser')}</Button>
        <Input readOnly value={url} aria-label={uiText('client.officialAccounts.authorizationLink')}
          onFocus={event => event.target.select()} />
        <label htmlFor="antigravity-callback">{uiText('client.antigravity.callback')}</label>
        <Input.TextArea id="antigravity-callback" rows={3} value={callback} autoComplete="off" spellCheck={false}
          disabled={auth.busy} onChange={event => setCallback(event.target.value)} />
        <Button block type="primary" loading={auth.busy} disabled={!callback.trim()}
          onClick={() => void auth.submit(callback)}>{uiText('client.officialAccounts.save')}</Button>
        <Button type="link" disabled={auth.busy} onClick={() => { setCallback(''); void auth.start(); }}>
          {uiText('client.officialAccounts.reauthorize')}</Button>
      </>}
      {(auth.error || browserError) && <Alert type="error" showIcon message={auth.error || browserError} />}
    </Space>
  </Modal>;
}
