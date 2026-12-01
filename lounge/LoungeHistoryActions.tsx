import { Button, Modal } from 'antd';
import { ListChecks, Trash2 } from 'lucide-react';
import { displayText as t } from '../localization/messages';
import type { LoungeHistoryActions } from './useLoungeHistoryActions';
import './historyActions.css';

export function HistoryTitleActions({ actions }: { actions: LoungeHistoryActions }) {
  return <div className="lounge-history-title-actions">
    <Button size="small" type="text" icon={<ListChecks size="1em" />} disabled={actions.pending || actions.selecting}
      onClick={actions.select}>{t('client.lounge.historySelect')}</Button>
    <Button size="small" type="text" danger icon={<Trash2 size="1em" />} disabled={actions.pending}
      onClick={() => actions.request('all')}>{t('client.lounge.historyClear')}</Button>
  </div>;
}

export function HistorySelectionActions({ actions }: { actions: LoungeHistoryActions }) {
  if (!actions.selecting) return null;
  return <div className="lounge-history-selection" role="group" aria-label={t('client.lounge.historySelect')}>
    <span role="status">{t('client.lounge.historySelectedCount', { count: actions.selected.size })}</span>
    <Button size="small" danger disabled={!actions.selected.size || actions.pending}
      onClick={() => actions.request('selected')}>{t('client.lounge.historyDeleteSelected')}</Button>
    <Button size="small" type="text" disabled={actions.pending}
      onClick={actions.cancelSelection}>{t('client.lounge.historyCancelSelection')}</Button>
  </div>;
}

export function HistoryRemovalConfirmation({ actions }: { actions: LoungeHistoryActions }) {
  const clearing = actions.confirmation === 'all';
  return <Modal open={!!actions.confirmation} width={400}
    title={t(clearing ? 'client.lounge.historyClearTitle' : 'client.lounge.historyDeleteTitle')}
    okText={t(clearing ? 'client.lounge.historyClear' : 'client.lounge.historyDeleteSelected')}
    cancelText={t('client.lounge.historyCancelSelection')} okButtonProps={{ danger: true }}
    confirmLoading={actions.pending} cancelButtonProps={{ disabled: actions.pending }} closable={!actions.pending}
    maskClosable={!actions.pending} keyboard={!actions.pending} onCancel={actions.cancelConfirmation}
    onOk={() => void actions.confirm()}>
    <p>{t(clearing ? 'client.lounge.historyClearConfirm' : 'client.lounge.historyDeleteConfirm',
      { count: actions.selected.size })}</p>
    {actions.error && <p role="alert" className="lounge-history-delete-error">{t('client.lounge.historyDeleteFailed')}</p>}
  </Modal>;
}
