import { useId, useState } from 'react';
import { Button, Input, Segmented } from 'antd';
import { Globe, Network, RefreshCw } from 'lucide-react';
import { uiText } from '../localization/uiText';
import { allowsFamily, candidateAddresses, candidateIp, effectiveProtocols,
  type CandidateAddress, type MappingReport, type P2pChange, type P2pSnapshot,
  type PunchProtocol } from '../remote-chat/p2pSettings';
import styles from './P2pSettingsPanel.module.less';

export function ProtocolChoice({ value, label, disabled, onChange }: {
  value: PunchProtocol; label: string; disabled: boolean; onChange: (protocol: PunchProtocol) => void;
}) {
  return <Segmented<PunchProtocol> aria-label={label} value={value} disabled={disabled}
    onChange={onChange} options={[
      { value: 'all', label: uiText('client.p2p.all') },
      { value: 'tcp', label: uiText('client.p2p.tcpOnly') },
      { value: 'udp', label: uiText('client.p2p.udpOnly') },
    ]} />;
}

interface Props {
  snapshot: P2pSnapshot;
  report?: MappingReport;
  remote: boolean;
  pending?: 'read' | 'write';
  change: (edit: P2pChange) => Promise<boolean>;
  refresh: () => Promise<void>;
}

function CandidateOrigin({ candidate, addresses }: {
  candidate: CandidateAddress; addresses: Map<string, CandidateAddress>;
}) {
  const { local, routes } = candidate;
  return <div className={styles.origin}>
    {local && <span className={styles.detail}>
      <Network aria-hidden size={13} /><span>{uiText('client.p2p.adapter')}</span>
      <span>{local.interfaces.join(' · ')}</span>
      {local.iceOnly && <span>{uiText('client.p2p.iceOnly')}</span>}
    </span>}
    {routes.size > 0 && <span className={styles.detail} data-exit>
      <span className={styles.exit}><Globe aria-hidden size={13} />{uiText('client.p2p.exit')}</span>
      <span className={styles.routes}>{[...routes].map(([ip, protocols]) => {
        const interfaces = addresses.get(ip)?.local?.interfaces.join(' · ');
        const source = interfaces ? `${interfaces} (${ip})` : ip;
        const protocol = protocols.size > 1 ? 'TCP / UDP' : protocols.has('tcp') ? 'TCP' : 'UDP';
        return <span key={ip}>{ip === local?.ip ? protocol : uiText('client.p2p.route', { source, protocol })}</span>;
      })}</span>
    </span>}
  </div>;
}

function DiscoveryStatus({ report }: { report?: MappingReport }) {
  if (!report) return <p role="status" className={styles.hint}>{uiText('client.p2p.probing')}</p>;
  if (report.status === 'partial') return <p role="status" className={styles.hint}>{uiText('client.p2p.partial')}</p>;
  if (report.status === 'failed') {
    return <p role="alert" className={styles.error}>{uiText('client.p2p.probeFailed')}</p>;
  }
  return null;
}

export function P2pCandidates({ snapshot: { settings, candidates }, report, remote, pending, change, refresh }: Props) {
  const [input, setInput] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const errorId = useId();
  const ip = candidateIp(input);
  const duplicate = !!ip && !!settings.addresses[ip]?.excluded;
  const invalid = submitted && (!ip || duplicate);
  const busy = !!pending;
  const current = candidateAddresses(candidates, report?.mappings ?? []);
  const ips = [...current.keys(), ...Object.keys(settings.addresses).filter(value => !current.has(value))];
  const title = uiText(remote ? 'client.p2p.remoteCandidates' : 'client.p2p.candidates');
  async function exclude() {
    if (busy) return;
    if (!ip || duplicate) { setSubmitted(true); return; }
    if (await change({ kind: 'exclude', ip, excluded: true })) {
      setSubmitted(false);
      setInput('');
    }
  }
  return <section className={styles.card} aria-label={title}>
    <div className={styles.heading}>
      <strong>{title}<span className={styles.count}>{current.size}</span></strong>
      <Button icon={<RefreshCw size={14} />} loading={pending === 'read' || !report} disabled={busy || !report}
        onClick={refresh}>{uiText('client.p2p.refresh')}</Button>
    </div>
    <p className={styles.hint}>{uiText('client.p2p.hint')}</p>
    <form className={styles.manual} onSubmit={event => { event.preventDefault(); void exclude(); }}>
      <Input value={input} disabled={busy} spellCheck={false} autoComplete="off" maxLength={64}
        aria-label={uiText('client.p2p.ipInput')} placeholder={uiText('client.p2p.ipInput')}
        status={invalid ? 'error' : undefined} aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
        onChange={event => { setInput(event.target.value); setSubmitted(false); }} />
      <Button htmlType="submit" disabled={!input.trim() || busy}>{uiText('client.p2p.manual')}</Button>
    </form>
    {invalid && <div className={styles.error} id={errorId} role="alert">
      {uiText(duplicate ? 'client.p2p.duplicate' : 'client.p2p.invalid')}
    </div>}
    {!candidates && <div role="alert" className={styles.error}>{uiText('client.p2p.queryError')}</div>}
    <DiscoveryStatus report={report} />
    {report && !current.size && candidates && report.status !== 'failed'
      && <div role="status" className={styles.empty}>{uiText('client.p2p.empty')}</div>}
    {report && report.status !== 'failed' && report.status !== 'disabled' && !!current.size
      && ![...current.values()].some(item => effectiveProtocols(settings, item))
      && <p role="status" className={styles.hint}>{uiText('client.p2p.noMatch')}</p>}
    <ul className={styles.addresses}>
      {ips.map(ip => {
        const candidate = current.get(ip);
        const rule = settings.addresses[ip];
        const excluded = !!rule?.excluded;
        const active = candidate && effectiveProtocols(settings, candidate);
        return <li className={styles.address} key={ip} aria-label={ip}>
          <div className={styles.info}>
            <div className={styles.identity}>
              <bdi dir="ltr">{ip}</bdi>
              {excluded ? <span className={styles.status}>{uiText('client.p2p.excluded')}</span>
                : active ? <span className={styles.status} data-active>
                  {active === 'all' ? 'TCP / UDP' : active.toUpperCase()}
                </span> : <span className={styles.status}>{uiText(allowsFamily(settings.family, ip.includes(':'))
                  ? 'client.p2p.unused' : 'client.p2p.familyLimited')}</span>}
            </div>
            {candidate ? <CandidateOrigin candidate={candidate} addresses={current} />
              : <div className={styles.hint}>{uiText('client.p2p.missing')}</div>}
          </div>
          <div className={styles.controls}>
            <ProtocolChoice label={uiText('client.p2p.addressProtocol', { ip })} value={rule?.protocol ?? 'all'}
              disabled={busy || excluded} onChange={protocol => void change({ kind: 'address', ip, protocol })} />
            {candidate ? <Button disabled={busy} type={excluded ? 'primary' : 'default'} ghost={excluded}
              onClick={() => void change({ kind: 'exclude', ip, excluded: !excluded })}>
              {uiText(excluded ? 'client.p2p.restore' : 'client.p2p.exclude')}
            </Button> : <Button disabled={busy} onClick={() => void change({ kind: 'forget', ip })}>
              {uiText('client.p2p.forget')}
            </Button>}
          </div>
        </li>;
      })}
    </ul>
  </section>;
}
