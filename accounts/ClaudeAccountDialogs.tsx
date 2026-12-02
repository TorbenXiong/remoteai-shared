import { Modal } from 'antd';
import { uiText } from '../localization/uiText';
import { ClaudeAccountModal } from './ClaudeAccountModal';
import type { ClaudeManagement } from './useClaudeAccounts';

export function ClaudeAccountDialogs({ manager, add, onClose }: {
  manager: ClaudeManagement; add?: boolean; onClose?: () => void;
}) {
  const { dialog, setDialog } = manager;
  if (!manager.ready || (!dialog && !add)) return null;
  const close = () => { setDialog(undefined); onClose?.(); };
  if (dialog?.kind === 'remove') return <Modal open width={400} title={uiText('client.officialAccounts.remove')}
    okText={uiText('client.officialAccounts.remove')} cancelText={uiText('client.officialAccounts.cancel')}
    okButtonProps={{ danger: true }} onCancel={close} onOk={() => { close(); void manager.perform('delete', dialog.id); }}>
    {uiText('client.officialAccounts.removeHint')}
  </Modal>;
  return <ClaudeAccountModal transport={manager.transport} accountId={dialog?.id}
    onClose={close} onSaved={() => { close(); manager.reload(); }} />;
}
