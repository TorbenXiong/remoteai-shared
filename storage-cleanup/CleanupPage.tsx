import { useState, type CSSProperties } from 'react';
import { Alert, Button, Checkbox, Modal, Spin, theme } from 'antd';
import {
  Archive, ArrowLeft, Check, FileClock, Files, Globe2, HardDrive, Monitor, RefreshCw, ShieldCheck, Trash2,
} from 'lucide-react';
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
  const fileCount = state.scan?.groups.reduce((sum, group) => sum + group.files, 0) ?? 0;
  const skipped = state.scan?.groups.reduce((sum, group) => sum + group.skipped, 0) ?? 0;
  const [amount, unit] = size(total).split(' ');
  const ScopeIcon = service.scope === 'browser' ? Globe2 : Monitor;
  return <section className="storage-cleanup" aria-label={t('client.cleanup.title')} style={{
    color: token.colorText, fontSize: token.fontSize, fontFamily: token.fontFamily,
    '--cleanup-border': token.colorBorderSecondary,
    '--cleanup-surface': token.colorBgContainer, '--cleanup-muted': token.colorTextSecondary,
    '--cleanup-accent': token.colorPrimary, '--cleanup-tint': token.colorPrimaryBg,
    '--cleanup-fill': token.colorFillTertiary, '--cleanup-selected-border': token.colorPrimaryBorder,
    '--cleanup-success': token.colorSuccess,
  } as CSSProperties}>
    <header className="cleanup-header">
      <Button className="cleanup-back" icon={<ArrowLeft size={16} />} onClick={onBack} disabled={busy}
        aria-label={t('client.cleanup.back')} />
      <div><h1>{t('client.cleanup.title')}</h1><p>{t('client.cleanup.description')}</p></div>
      <Button className="cleanup-rescan" icon={<RefreshCw size={14} />}
        onClick={() => void state.refresh()} disabled={busy}>{t('client.cleanup.rescan')}</Button>
    </header>
    <div className="cleanup-scope"><ScopeIcon size={14} />{t(`client.cleanup.scope.${service.scope}`)}</div>
    {!state.result && <div className="cleanup-overview">
      <div className="cleanup-summary" aria-live="polite">
        <span className="cleanup-eyebrow">
          {t(state.phase === 'scanning' ? 'client.cleanup.scanning' : 'client.cleanup.reclaimable')}
        </span>
        <div className="cleanup-capacity">
          <strong>{state.scan ? amount : '—'}</strong>{state.scan && <span>{unit}</span>}
        </div>
        {state.scan && <span className="cleanup-file-count">{t('client.cleanup.files', { count: fileCount })}</span>}
        <p>{t(service.scope === 'browser' ? 'client.cleanup.browserHint' : 'client.cleanup.computerHint')}</p>
      </div>
      <div className="cleanup-illustration" aria-hidden="true">
        <div className="cleanup-orbit"><div className="cleanup-drive"><HardDrive strokeWidth={1.4} /></div></div>
        <span className="cleanup-drive-check"><Check size={15} strokeWidth={2.5} /></span>
      </div>
    </div>}
    {state.error && <Alert type="error" showIcon message={t(state.error)} />}
    {skipped > 0 && <Alert type="warning" showIcon message={t('client.cleanup.scanSkipped')} />}
    {state.result && <Alert className="cleanup-result" showIcon
      type={state.result.failedFiles || state.result.skippedFiles ? 'warning' : 'success'}
      message={t('client.cleanup.result', {
        size: size(state.result.freedBytes), count: state.result.removedFiles,
      })}
      description={t('client.cleanup.resultDetails', {
        skipped: state.result.skippedFiles, failed: state.result.failedFiles,
      })} />}
    {busy && <div className="cleanup-loading" role="status"><Spin />
      {t(state.phase === 'cleaning' ? 'client.cleanup.cleaning' : 'client.cleanup.scanning')}</div>}
    {!state.result && <div className="cleanup-selection">
      {state.scan && <div className="cleanup-groups">
        {state.scan.groups.map(group => <CleanupRow key={group.id} group={group} t={t} busy={busy}
          checked={state.selected.includes(group.id)} onChange={checked => state.setSelected(previous =>
            checked ? [...previous, group.id] : previous.filter(id => id !== group.id))} />)}
      </div>}
      {state.scan && total === 0 && <p className="cleanup-empty">{t('client.cleanup.empty')}</p>}
      <footer className="cleanup-actions">
        <span className="cleanup-selected"><HardDrive size={16} />
          {t('client.cleanup.selected', { size: size(selectedBytes) })}
        </span>
        <Button type="primary" icon={<Trash2 size={15} />} loading={state.phase === 'cleaning'}
          disabled={busy || !state.scan || state.selected.length === 0} onClick={() => setConfirming(true)}>
          {t('client.cleanup.clean')}
        </Button>
      </footer>
    </div>}
    <div className="cleanup-protected"><ShieldCheck size={16} /><span>{t('client.cleanup.protected')}</span></div>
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
  const Icon = { oldCli: Archive, temporary: Files, logs: FileClock, browserCache: Globe2 }[group.id];
  return <Checkbox className={`cleanup-row${checked ? ' is-selected' : ''}`}
    checked={checked} disabled={busy || group.files === 0} onChange={event => onChange(event.target.checked)}
    aria-label={t(`client.cleanup.category.${group.id}`)}>
    <span className="cleanup-row-body">
      <span className="cleanup-category-icon"><Icon size={20} strokeWidth={1.6} /></span>
      <span className="cleanup-row-copy"><strong>{t(`client.cleanup.category.${group.id}`)}</strong>
        <span>{t(`client.cleanup.detail.${group.id}`)}</span></span>
      <span className="cleanup-row-size"><strong>{size(group.bytes)}</strong>
        <span>{t('client.cleanup.files', { count: group.files })}</span></span>
    </span>
  </Checkbox>;
}
