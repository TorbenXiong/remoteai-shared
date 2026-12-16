import { AppWindow } from 'lucide-react';
import { t } from '../localization/browserClient';
import type { PortProcess } from './processes';
import type { PortManager } from './usePortManager';
import styles from './ports.module.less';

function ProcessRow({ process, manager }: { process: PortProcess; manager: PortManager }) {
  const name = process.name || t('client.portManager.unknown');
  const pid = process.pid || '—';
  const state = t(process.state);
  return <tr>
    <td className={styles.owner}>
      <div className={styles.name}>
        <AppWindow size="1.2em" aria-hidden="true" />
        <bdi>{name}</bdi>
        <span className={styles.inlinePid}>{t('client.portManager.pid')} {pid}</span>
      </div>
    </td>
    <td className={styles.pid}>{pid}</td>
    <td className={styles.port}>{process.port}</td>
    <td className={styles.protocol}><span data-protocol={process.protocol}>{process.protocol}</span></td>
    <td className={styles.address}>
      <div className={styles.details}>
        {process.addresses.map(address => <bdi key={address}>{address}</bdi>)}
        <span className={styles.inlineState}>{state}</span>
      </div>
    </td>
    <td className={styles.state}>{state}</td>
    <td className={styles.action}>
      {process.target ? <button type="button" className={styles.end} disabled={!!manager.busy}
        aria-label={t('client.portManager.endLabel', { name, pid })} onClick={() => manager.select(process)}>
        {t('client.portManager.end')}
      </button> : <span>{t('client.portManager.protected')}</span>}
    </td>
  </tr>;
}

export function ProcessTable({ manager }: { manager: PortManager }) {
  return <div className={styles.scroll} key={JSON.stringify([manager.query, manager.filter])}>
    <table aria-label={t('client.portManager.title')} aria-busy={!!manager.busy}>
      <thead><tr>
        <th scope="col" className={styles.owner}>{t('client.portManager.owner')}</th>
        <th scope="col" className={styles.pid}>{t('client.portManager.pid')}</th>
        <th scope="col" className={styles.port}>{t('client.portManager.portNumber')}</th>
        <th scope="col" className={styles.protocol}>{t('client.portManager.protocol')}</th>
        <th scope="col" className={styles.address}>{t('client.portManager.address')}</th>
        <th scope="col" className={styles.state}>{t('client.portManager.state')}</th>
        <th scope="col" className={styles.action}>{t('client.portManager.actions')}</th>
      </tr></thead>
      <tbody>{manager.processes.map(process =>
        <ProcessRow key={process.key} manager={manager} process={process} />)}</tbody>
    </table>
  </div>;
}
