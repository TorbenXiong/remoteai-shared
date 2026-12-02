import { Button, Dropdown, Menu, Modal } from 'antd';
import { MoreHorizontal } from 'lucide-react';
import { uiText } from '../localization/uiText';
import { AntigravityAccountModal } from './AntigravityAccountModal';
import type { AntigravityManagement } from './useAntigravityAccounts';

export function AntigravityAccountActions({ manager, id, label, onChoose }: {
  manager: AntigravityManagement; id: string; label: string; onChoose?: () => void;
}) {
  const menu = {
    items: [
      { key: 'refresh', label: uiText('client.officialAccounts.refresh') },
      { key: 'login', label: uiText('client.officialAccounts.reauthorize') },
      { key: 'remove', danger: true, label: uiText('client.officialAccounts.remove') },
    ],
    onClick: ({ key }: { key: string }) => {
      onChoose?.();
      if (key === 'refresh') void manager.perform('refresh', id);
      else if (key === 'login' || key === 'remove') manager.setDialog({ kind: key, id });
    },
  };
  const disabled = manager.busy || !manager.ready;
  if (onChoose) return <Menu {...menu} disabled={disabled} selectable={false} />;
  return <Dropdown trigger={['click']} menu={menu} placement="bottomRight" disabled={disabled}>
    <Button size="small" disabled={disabled} aria-label={label} icon={<MoreHorizontal size={16} />} />
  </Dropdown>;
}

export function AntigravityAccountDialogs({ manager }: { manager: AntigravityManagement }) {
  const { dialog, setDialog, ready } = manager;
  if (!ready || !dialog) return null;
  const close = () => setDialog(undefined);
  if (dialog.kind === 'login') return <AntigravityAccountModal transport={manager.transport} accountId={dialog.id}
    onClose={close} onSaved={() => { close(); manager.reload(); }} />;
  return <Modal open width={400} title={uiText('client.officialAccounts.remove')}
    okText={uiText('client.officialAccounts.remove')} cancelText={uiText('client.officialAccounts.cancel')}
    okButtonProps={{ danger: true }} onCancel={close}
    onOk={() => { close(); void manager.perform('delete', dialog.id); }}>
    {uiText('client.antigravity.removeHint')}
  </Modal>;
}
