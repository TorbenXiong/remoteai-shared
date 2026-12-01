import { useState } from 'react';
import { Alert, Button, Checkbox, Modal, Spin, Tag, theme } from 'antd';
import { ArrowLeft, HardDrive, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import type { MessageTranslator } from '../localization/messages';
import type { CleanupGroup, CleanupService } from './types';
import { useCleanup } from './useCleanup';
import './cleanup.css';

function size(bytes: number) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = bytes > 0 ? Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1) : 0;
  return `${Number((bytes / 1024 ** index).toFixed(index ? 1 : 0))} ${units[index]}`;
}

export function CleanupPage({ service, t, onBack }: {
  service: CleanupService; t: MessageTranslator; onBack: () => void;
}) {
  const state = useCleanup(service);
  const { token } = theme.useToken();
  const [confirming, setConfirming] = useState(false);
  const busy = state.phase !== 'idle';
  const selectedBytes = state.scan?.groups.filter(group => state.selected.includes(group.id))
    .reduce((sum, group) => sum + group.bytes, 0) ?? 0;
  const total = state.scan?.groups.reduce((sum, group) => sum + group.bytes, 0) ?? 0;
  const skipped = state.scan?.groups.reduce((sum, group) => sum + group.skipped, 0) ?? 0;
  return <section className="storage-cleanup" aria-label={t('client.cleanup.title')} style={{
    color: token.colorText, fontSize: token.fontSize, fontFamily: token.fontFamily,
    '--cleanup-border': token.colorBorderSecondary,
    '--cleanup-surface': token.colorBgContainer, '--cleanup-muted': token.colorTextSecondary,
    '--cleanup-accent': token.colorPrimary, '--cleanup-tint': token.colorPrimaryBg,
  } as React.CSSProperties}>
    <header className="cleanup-header">
      <Button type="text" icon={<ArrowLeft size={18} />} onClick={onBack} disabled={busy}
        aria-label={t('client.cleanup.back')} />
      <div><h1>{t('client.cleanup.title')}</h1><p>{t('client.cleanup.description')}</p></div>
      <Tag>{t(`client.cleanup.scope.${service.scope}`)}</Tag>
    </header>
    <div className="cleanup-overview">
      <div className="cleanup-drive"><HardDrive size={28} /></div>
      <div className="cleanup-summary" aria-live="polite">
        <span>{t(state.phase === 'scanning' ? 'client.cleanup.scanning' : 'client.cleanup.reclaimable')}</span>
        <strong>{state.scan ? size(total) : '—'}</strong>
        <p>{t(service.scope === 'browser' ? 'client.cleanup.browserHint' : 'client.cleanup.computerHint')}</p>
      </div>
      <Button icon={<RefreshCw size={15} />} onClick={() => void state.refresh()} disabled={busy}>
        {t('client.cleanup.rescan')}
      </Button>
    </div>
    <div className="cleanup-protected"><ShieldCheck size={18} /><span>{t('client.cleanup.protected')}</span></div>
    {state.error && <Alert type="error" showIcon message={t(state.error)} />}
    {skipped > 0 && <Alert type="warning" showIcon message={t('client.cleanup.scanSkipped')} />}
    {state.result && <Alert showIcon type={state.result.failedFiles || state.result.skippedFiles ? 'warning' : 'success'}
      message={t('client.cleanup.result', { size: size(state.result.freedBytes), count: state.result.removedFiles })}
      description={t('client.cleanup.resultDetails', { skipped: state.result.skippedFiles, failed: state.result.failedFiles })} />}
    {busy && <div className="cleanup-loading" role="status"><Spin />
      {t(state.phase === 'cleaning' ? 'client.cleanup.cleaning' : 'client.cleanup.scanning')}</div>}
    {state.scan && <div className="cleanup-groups">
      {state.scan.groups.map(group => <CleanupRow key={group.id} group={group} t={t} busy={busy}
        checked={state.selected.includes(group.id)} onChange={checked => state.setSelected(previous =>
          checked ? [...previous, group.id] : previous.filter(id => id !== group.id))} />)}
    </div>}
    {state.scan && total === 0 && <p className="cleanup-empty">{t('client.cleanup.empty')}</p>}
    <footer className="cleanup-actions"><span>{t('client.cleanup.selected', { size: size(selectedBytes) })}</span>
      <Button type="primary" icon={<Trash2 size={15} />} loading={state.phase === 'cleaning'}
        disabled={busy || !state.scan || state.selected.length === 0} onClick={() => setConfirming(true)}>
        {t('client.cleanup.clean')}
      </Button>
    </footer>
    <Modal open={confirming} width={400} title={t('client.cleanup.confirmTitle')}
      okText={t('client.cleanup.clean')} cancelText={t('client.cleanup.cancel')}
      onCancel={() => setConfirming(false)} onOk={() => { setConfirming(false); void state.clean(); }}>
      <p>{t('client.cleanup.confirm', { size: size(selectedBytes) })}</p>
    </Modal>
  </section>;
}

function CleanupRow({ group, checked, busy, onChange, t }: {
  group: CleanupGroup; checked: boolean; busy: boolean; onChange: (checked: boolean) => void; t: MessageTranslator;
}) {
  return <div className="cleanup-row">
    <Checkbox checked={checked} disabled={busy || group.files === 0} onChange={event => onChange(event.target.checked)}
      aria-label={t(`client.cleanup.category.${group.id}`)} />
    <div className="cleanup-row-copy"><strong>{t(`client.cleanup.category.${group.id}`)}</strong>
      <p>{t(`client.cleanup.detail.${group.id}`)}</p></div>
    <div className="cleanup-row-size"><strong>{size(group.bytes)}</strong><span>{t('client.cleanup.files', { count: group.files })}</span></div>
  </div>;
}
