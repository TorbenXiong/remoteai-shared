import { Input, type InputRef, Modal, Typography } from 'antd';
import { useRef } from 'react';
import { displayText as t } from '../localization/messages';
import type { LibraryDialogModel } from './actions';
import { DestinationList } from './LibraryTree';

export function LibraryDialog({ dialog, mobile }: { dialog: LibraryDialogModel; mobile: boolean }) {
  const { heading, submit, deleting, cancel, confirm, busy, disabled } = dialog;
  const field = useRef<InputRef>(null);
  const { label } = dialog;
  return <Modal open centered width={mobile ? 'min(90%, 380px)' : 380} title={heading}
    afterOpenChange={open => { if (open) field.current?.focus({ cursor: 'all' }); }}
    className={[mobile && 'notes-mobile-dialog', dialog.choices && 'notes-move-dialog'].filter(Boolean).join(' ')}
    closable={!mobile && !busy}
    onCancel={cancel} cancelText={t('client.notes.cancel')} onOk={confirm} okText={submit} confirmLoading={busy}
    okButtonProps={{ danger: deleting, disabled, autoInsertSpace: mobile ? false : undefined }}
    cancelButtonProps={{ disabled: busy, autoInsertSpace: mobile ? false : undefined }}>
    {dialog.choices ? <DestinationList dialog={dialog} /> : deleting ? <>
      {dialog.title && <strong className="notes-delete-target">{dialog.title}</strong>}
      {dialog.message}
    </> : <Input ref={field} aria-label={label} placeholder={label} value={dialog.value} disabled={busy}
      onChange={event => dialog.change(event.target.value)}
      onPressEnter={event => { if (!event.nativeEvent.isComposing) void confirm(); }} />}
    {dialog.error && <Typography.Text type="danger" role="alert">{dialog.error}</Typography.Text>}
  </Modal>;
}
