import { Clock3 } from 'lucide-react';
import { t, useLanguage } from '../../localization/browserClient';
import type { AttemptSource } from '../connectionAttempts';
import { useConnectionAttempts } from '../useConnectionAttempts';

export function ChatConnectionAttempts({ source }: { source?: AttemptSource }) {
  useLanguage();
  const { filter, filters, setFilter, rows } = useConnectionAttempts(t, source);
  return <>
    <div className="connection-attempts-filters" role="group" aria-label={t('client.connectionAttempts.title')}>
      {filters.map(({ path, label }) => <button type="button" key={path} autoFocus={path === 'all'}
        aria-pressed={filter === path} onClick={() => setFilter(path)}>{label}</button>)}
    </div>
    <div className="connection-attempts-scroll" key={filter} tabIndex={0} role="region"
      aria-label={t('client.connectionAttempts.title')}>
      {!rows.length ? <div className="connection-attempts-empty" role="status">
        <Clock3 size={24} aria-hidden="true" />{t('client.connectionAttempts.empty')}
      </div> : <ol>{rows.map(row => <li key={row.id} data-path={row.path}>
        <div className="connection-attempt-header">
          <span className="connection-attempt-path">{row.name}</span>
          <time>{row.time}</time>
        </div>
        <strong>{row.message}</strong>
        {row.addresses.length ? <dl>{row.addresses.map(({ label, value }) =>
          <div key={`${label}-${value}`}><dt>{label}</dt><dd dir="ltr">{value}</dd></div>
        )}</dl> : <span className="connection-attempt-unknown">{t('client.connectionAttempts.unknown')}</span>}
      </li>)}</ol>}
    </div>
  </>;
}
