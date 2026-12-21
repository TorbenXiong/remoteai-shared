import { useId, useState } from 'react';
import { Button, Input, Segmented } from 'antd';
import { RefreshCw } from 'lucide-react';
import { uiText } from '../localization/uiText';
import { allowsFamily, candidateIp, effectiveProtocols, type P2pChange, type P2pSnapshot,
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
  remote: boolean;
  pending?: 'read' | 'write';
  change: (edit: P2pChange) => Promise<boolean>;
  refresh: () => Promise<void>;
}

export function P2pCandidates({ snapshot: { settings, candidates }, remote, pending, change, refresh }: Props) {
  const [input, setInput] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const errorId = useId();
  const ip = candidateIp(input);
  const duplicate = !!ip && !!settings.addresses[ip]?.excluded;
  const invalid = submitted && (!ip || duplicate);
  const busy = !!pending;
  const current = new Map(candidates?.map(candidate => [candidate.ip, candidate]));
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
      <strong>{title}{candidates && <span className={styles.count}>{current.size}</span>}</strong>
      <Button icon={<RefreshCw size={14} />} loading={pending === 'read'} disabled={busy}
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
    {candidates?.length === 0 && <div role="status" className={styles.empty}>{uiText('client.p2p.empty')}</div>}
    {!!candidates?.length && !candidates.some(item => effectiveProtocols(settings, item))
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
            <div className={styles.hint}>
              {candidate ? candidate.interfaces.join(' · ') : uiText('client.p2p.missing')}
              {candidate?.iceOnly && <span className={styles.iceOnly}>{uiText('client.p2p.iceOnly')}</span>}
            </div>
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
