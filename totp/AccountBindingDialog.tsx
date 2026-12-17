import { useState } from 'react';
import { Alert, Button, Modal } from 'antd';
import { Eye, EyeOff } from 'lucide-react';
import { maskEmail } from '../accounts/maskEmail';
import { uiText } from '../localization/uiText';
import type { BindingPrompt } from './useAccountBinding';

export function AccountBindingDialog({ prompt, privateMode = true }: {
  prompt: BindingPrompt | null;
  privateMode?: boolean;
}) {
  if (!prompt) return null;
  const confirm = uiText('client.totpBinding.confirm');
  return <Modal open centered width={400} title={uiText('client.totpBinding.title')}
    maskClosable={false} closable={false} keyboard={false}
    onOk={prompt.confirm} confirmLoading={prompt.busy} okText={confirm}
    okButtonProps={{ 'aria-label': confirm, 'aria-busy': prompt.busy, disabled: prompt.busy }}
    onCancel={prompt.keepSeparate} cancelButtonProps={{ disabled: prompt.busy }}
    cancelText={uiText('client.totpBinding.keep')}>
    <AccountBindingQuestion key={prompt.key} prompt={prompt} privateMode={privateMode} />
  </Modal>;
}

export function AccountBindingQuestion({ prompt, privateMode = true }: {
  prompt: BindingPrompt;
  privateMode?: boolean;
}) {
  const [revealed, setRevealed] = useState(false);
  const email = privateMode && !revealed ? maskEmail(prompt.email) : prompt.email;
  return <>
    <p style={{ display: 'flex', gap: 8, alignItems: 'center', overflowWrap: 'anywhere' }}>
      <span>{uiText('client.totpBinding.message', { email })}</span>
      {privateMode && <Button type="text" size="small"
        aria-label={uiText(revealed ? 'client.accounts.hideAccountEmails' : 'client.accounts.showAccountEmails')}
        icon={revealed ? <EyeOff size="1em" /> : <Eye size="1em" />} onClick={() => setRevealed(!revealed)} />}
    </p>
    {prompt.failed && <Alert showIcon type="error" message={uiText('client.totpBinding.failed')} />}
  </>;
}
