import { AppWindow, ChevronRight } from 'lucide-react';
import { t } from '../localization/browserClient';
import type { PortGroup, PortProcess } from './tree';
import type { PortManager } from './usePortManager';
import styles from './ports.module.less';

function PortRow({ group, manager }: { group: PortGroup; manager: PortManager }) {
  const { port, processes } = group;
  const open = manager.expanded(port);
  const names = [...new Set(processes.map(process => process.name || t('client.portManager.unknown')))];
  return <tr aria-level={1} aria-expanded={open} className={styles.parent}>
    <td colSpan={6}>
      <button type="button" className={styles.toggle} aria-expanded={open}
        aria-label={t('client.portManager.port', { port })} onClick={() => manager.toggle(port)}
        onKeyDown={event => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          if (open !== (event.key === 'ArrowRight')) manager.toggle(port);
        }}>
        <ChevronRight size="1.13em" aria-hidden="true" />
        <strong>{port}</strong><span className={styles.count}>{processes.length}</span>
        {!open && <span className={styles.summary}>{names.join(', ')}</span>}
        <span className={styles.protocols}>{group.protocols.map(value =>
          <span key={value} data-protocol={value}>{value}</span>)}</span>
      </button>
    </td>
  </tr>;
}

function ProcessRow({ process, manager }: { process: PortProcess; manager: PortManager }) {
  const name = process.name || t('client.portManager.unknown');
  const pid = process.pid || '—';
  return <tr aria-level={2} className={styles.process}>
    <td className={styles.nameCell}>
      <div className={styles.name}><AppWindow size="1.18em" aria-hidden="true" />
        <bdi>{name}</bdi>
        <span className={styles.mobilePid}>{t('client.portManager.pid')} {pid}</span>
      </div>
    </td>
    <td className={styles.pid}>{pid}</td>
    <td colSpan={3} className={styles.bindings}>
      {process.bindings.map(binding => <div className={styles.binding} key={binding.state}>
        <span data-protocol={binding.protocol}>{binding.protocol}</span>
        <span className={styles.address}>{binding.addresses.map(address =>
          <bdi key={address}>{address}</bdi>)}</span>
        <span className={styles.state}>{t(binding.state)}</span>
      </div>)}
    </td>
    <td className={styles.action}>
      {process.target ? <button type="button" className={styles.end} disabled={!!manager.busy}
        aria-label={t('client.portManager.endLabel', { name, pid })} onClick={() => manager.select(process)}>
        {t('client.portManager.end')}
      </button> : <span>{t('client.portManager.protected')}</span>}
    </td>
  </tr>;
}

export function PortTree({ manager }: { manager: PortManager }) {
  return <div className={styles.scroll} key={JSON.stringify([manager.query, manager.filter])}>
    <table role="treegrid" aria-label={t('client.portManager.title')} aria-busy={!!manager.busy}>
      <colgroup>
        <col className={styles.first} /><col className={styles.pidColumn} />
        <col className={styles.protocolColumn} /><col />
        <col className={styles.stateColumn} /><col className={styles.actionColumn} />
      </colgroup>
      <thead><tr>
        <th scope="col">{t('client.portManager.owner')}</th>
        <th scope="col">{t('client.portManager.pid')}</th>
        <th scope="col">{t('client.portManager.protocol')}</th>
        <th scope="col">{t('client.portManager.address')}</th>
        <th scope="col">{t('client.portManager.state')}</th>
        <th scope="col">{t('client.portManager.actions')}</th>
      </tr></thead>
      {manager.groups.map(group => <tbody key={group.port}>
        <PortRow manager={manager} group={group} />
        {manager.expanded(group.port) && group.processes.map(process =>
          <ProcessRow key={process.pid} manager={manager} process={process} />)}
      </tbody>)}
    </table>
  </div>;
}
