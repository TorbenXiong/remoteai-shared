import { useState, type CSSProperties } from 'react';
import { Alert, Button, Popconfirm, Segmented, Spin, Switch, theme } from 'antd';
import { RotateCcw } from 'lucide-react';
import { useGuiLanguage } from '../localization/useGuiLanguage';
import { uiText } from '../localization/uiText';
import type { AddressFamily, P2pClient, PunchMethod } from '../remote-chat/p2pSettings';
import { P2pCandidates, ProtocolChoice } from './P2pCandidates';
import { useP2pSettings } from './useP2pSettings';
import styles from './P2pSettingsPanel.module.less';

type Targets = { local: P2pClient; remote?: P2pClient } | { local?: undefined; remote: P2pClient };

export function P2pSettingsPanel({ local, remote }: Targets) {
  useGuiLanguage();
  const [target, setTarget] = useState<'local' | 'remote'>(local ? 'local' : 'remote');
  const isRemote = !local || (target === 'remote' && !!remote);
  const client = (isRemote ? remote : local)!;
  const { snapshot, report, error, pending, refresh, change } = useP2pSettings(client);
  const { token } = theme.useToken();
  const settings = snapshot?.settings;
  const busy = !!pending;
  const methods: { key: PunchMethod; title: string; protocol: string; limited: boolean }[] = [
    { key: 'webRtc', title: 'WebRTC', protocol: 'UDP', limited: settings?.protocol === 'tcp' },
    { key: 'nativeTcp', title: uiText('client.p2p.nativeTcp'), protocol: 'TCP', limited: settings?.protocol === 'udp' },
    { key: 'easyTier', title: 'EasyTier', protocol: settings?.protocol === 'all' ? 'TCP / UDP'
      : settings?.protocol.toUpperCase() ?? '', limited: false },
  ];
  const relayOnly = settings && !methods.some(({ key, limited }) => settings[key] && !limited);
  return <div className={styles.scroll} style={{
    '--p2p-danger': token.colorError, '--p2p-primary': token.colorPrimary,
    '--p2p-secondary': token.colorTextSecondary,
  } as CSSProperties} role="region" aria-label={uiText('client.p2p.tab')} aria-busy={busy}>
    <div className={styles.panel}>
      <div className={styles.toolbar}>
        {local && remote && <Segmented aria-label={uiText('client.p2p.scope')}
          options={[{ label: uiText('client.p2p.local'), value: 'local' },
            { label: uiText('client.p2p.remote'), value: 'remote' }]}
          value={target} disabled={pending === 'write'} onChange={setTarget} />}
        <span className={styles.hint}>{uiText(isRemote ? 'client.p2p.remoteHint' : 'client.p2p.localHint')}</span>
        {pending === 'write' && <span role="status" className={styles.hint}>{uiText('client.p2p.saving')}</span>}
        {settings && <Popconfirm title={uiText('client.p2p.resetConfirm')} styles={{ root: { maxWidth: 400 } }}
          onConfirm={() => change({ kind: 'reset' })} okText={uiText('client.p2p.restoreDefaults')}
          cancelText={uiText('client.accounts.cancel')}>
          <Button type="text" icon={<RotateCcw size={14} />} disabled={busy}>
            {uiText('client.p2p.restoreDefaults')}
          </Button>
        </Popconfirm>}
      </div>
      {error && <Alert showIcon type="error" className={styles.alert} role="alert"
        message={uiText(error === 'write' ? 'client.p2p.writeError' : isRemote ? 'client.p2p.remoteError' : 'client.p2p.readError')}
        action={<Button size="small" disabled={busy} onClick={refresh}>{uiText('client.terminal.retry')}</Button>} />}
      {!snapshot && !error && <div className={styles.loading} role="status">
        <Spin size="small" />{uiText('client.p2p.loading')}
      </div>}
      {settings && snapshot && <>
        <section className={styles.card}>
          <div className={styles.filters}>
            <div className={styles.heading}>
              <strong>{uiText('client.p2p.global')}</strong>
              <ProtocolChoice label={uiText('client.p2p.global')} value={settings.protocol} disabled={busy}
                onChange={protocol => void change({ kind: 'protocol', protocol })} />
            </div>
            <div className={styles.heading}>
              <strong>{uiText('client.p2p.family')}</strong>
              <Segmented<AddressFamily> aria-label={uiText('client.p2p.family')} disabled={busy}
                value={settings.family ?? 'all'} onChange={family => void change({ kind: 'family', family })}
                options={[{ label: uiText('client.p2p.all'), value: 'all' },
                  { label: uiText('client.p2p.ipv4Only'), value: 'ipv4' },
                  { label: uiText('client.p2p.ipv6Only'), value: 'ipv6' }]} />
            </div>
          </div>
          <div className={styles.methods} role="group" aria-label={uiText('client.p2p.methods')}>
            {methods.map(({ key, title, protocol, limited }) => <div className={styles.method} key={key}>
              <span><strong>{title}</strong>
                <span className={styles.hint}>{!settings[key] ? uiText('client.p2p.off')
                  : limited ? uiText('client.p2p.limited') : protocol}</span>
              </span>
              <Switch aria-label={title} disabled={busy} checked={settings[key]}
                onChange={enabled => void change({ kind: 'method', method: key, enabled })} />
            </div>)}
          </div>
          {relayOnly && <Alert type="info" role="status" showIcon message={uiText('client.p2p.relay')} />}
        </section>
        <P2pCandidates key={target} snapshot={snapshot} report={report} remote={isRemote} pending={pending}
          change={change} refresh={refresh} />
      </>}
    </div>
  </div>;
}
