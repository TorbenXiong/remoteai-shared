import { useState } from 'react';
import { Alert, Button, Input, Modal, Typography, theme } from 'antd';
import { ExternalLink, Orbit } from 'lucide-react';
import { uiText } from '../localization/uiText';
import { useGuiLanguage } from '../localization/useGuiLanguage';
import { openExternalUrl } from '../platform/openExternalUrl';
import { AccountLoginChoice, AccountLoginHeader } from './AccountLoginChoice';
import { useAntigravityLogin } from './useAntigravityLogin';
import type { AntigravityTransport } from './antigravityAccounts';
import styles from './AntigravityAccountModal.module.css';

export function AntigravityAccountModal({ transport, accountId, onSaved, onClose }: {
  transport: AntigravityTransport; accountId?: string; onSaved: () => void; onClose: () => void;
}) {
  useGuiLanguage();
  const { token } = theme.useToken();
  const auth = useAntigravityLogin(transport, accountId, onSaved);
  const [callback, setCallback] = useState('');
  const [browserError, setBrowserError] = useState('');
  const url = auth.login?.authorizationUrl;
  return <Modal open centered width={440} className={styles.modal}
    title={<AccountLoginHeader title={uiText('client.antigravity.title')} />}
    styles={{ content: { padding: 28, borderRadius: 17, background: `var(--panel, ${token.colorBgElevated})` },
      header: { background: 'transparent', marginBottom: 0 }, mask: { backdropFilter: 'blur(5px)' } }}
    footer={null} onCancel={onClose} destroyOnHidden>
    <div className={styles.body}>
      {!url ? <>
        <AccountLoginChoice icon={<Orbit size={20} />} featured loading={auth.busy}
          title={uiText('client.antigravity.signIn')} description={uiText('client.antigravity.signInHint')}
          onClick={() => void auth.start()} />
        <Typography.Paragraph type="secondary" className={styles.hint} style={{ fontSize: token.fontSizeSM }}>
          {uiText('client.antigravity.hint')}</Typography.Paragraph>
      </> : <>
        <AccountLoginChoice icon={<ExternalLink size={20} />} featured
          title={uiText('client.officialAccounts.openBrowser')} description={uiText('client.antigravity.signInHint')}
          onClick={() => {
            setBrowserError('');
            void openExternalUrl(url).catch(() => setBrowserError(uiText('client.officialAccounts.openBrowserFailed')));
          }} />
        <details className={styles.link} open={browserError ? true : undefined}>
          <summary style={{ color: token.colorTextSecondary }}>{uiText('client.officialAccounts.authorizationLink')}</summary>
          <Input readOnly value={url} aria-label={uiText('client.officialAccounts.authorizationLink')}
            onFocus={event => event.target.select()} />
        </details>
        <div className={styles.field}>
          <label htmlFor="antigravity-callback">{uiText('client.antigravity.callback')}</label>
          <Input.TextArea id="antigravity-callback" rows={3} value={callback} autoComplete="off" spellCheck={false}
            aria-describedby="antigravity-callback-hint" disabled={auth.busy}
            onChange={event => setCallback(event.target.value)} />
          <Typography.Paragraph id="antigravity-callback-hint" type="secondary" className={styles.hint}
            style={{ fontSize: token.fontSizeSM }}>{uiText('client.antigravity.callbackHint')}</Typography.Paragraph>
        </div>
        <div className={styles.actions} style={{ borderColor: token.colorBorderSecondary }}>
          <Button type="text" disabled={auth.busy} onClick={() => {
            setCallback(''); setBrowserError(''); void auth.start();
          }}>{uiText('client.officialAccounts.reauthorize')}</Button>
          <Button type="primary" loading={auth.busy} disabled={!callback.trim()}
            onClick={() => void auth.submit(callback)}>{uiText('client.officialAccounts.save')}</Button>
        </div>
      </>}
      {(auth.error || browserError) && <Alert type="error" showIcon message={auth.error || browserError} />}
    </div>
  </Modal>;
}
