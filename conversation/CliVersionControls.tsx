import { Button, Input, Radio, Spin, theme } from 'antd';
import { ArrowLeft, ChevronRight, CirclePause, History, Pin, RefreshCw, Search } from 'lucide-react';
import type { CSSProperties } from 'react';
import { CLI_VERSION_MAX_LENGTH, type CliInstallerState } from '../cli/installerState';
import { InstallationProgress } from '../cli/InstallationProgress';
import { useCliVersions } from '../cli/useCliVersions';
import { uiText } from '../localization/uiText';
import styles from './CliVersionControls.module.less';

interface ControlsProps {
  installer: CliInstallerState;
  disabled: boolean;
  onHistory: () => void;
}

export function CliVersionControls({ installer, disabled, onHistory }: ControlsProps) {
  const { token } = theme.useToken();
  const { policy, savingPolicy, setPolicy } = installer;
  if (!policy || !setPolicy || !installer.versions) return null;
  const automatic = policy.mode === 'automatic';
  const change = uiText(automatic ? 'client.cliVersions.pause' : 'client.cliVersions.resume');
  const status = policy.mode === 'pinned' ? uiText('client.cliVersions.pinned', { version: policy.version })
    : uiText(automatic ? 'client.cliVersions.automatic' : 'client.cliVersions.paused');
  const Icon = policy.mode === 'pinned' ? Pin : automatic ? RefreshCw : CirclePause;
  return <div className={styles.controls} style={{ borderColor: token.colorSplit }}>
    <div className={styles.row}>
      <span className={styles.label} role="status"><Icon size={15} color={token.colorTextSecondary} />{status}</span>
      <Button size="small" disabled={disabled} aria-label={change}
        loading={savingPolicy && !installer.installing ? { delay: 150 } : false}
        onClick={() => void setPolicy({ mode: automatic ? 'paused' : 'automatic' })}>
        {change}
      </Button>
    </div>
    <Button type="text" block className={styles.history} disabled={disabled} onClick={onHistory}>
      <span className={styles.label}><History size={15} color={token.colorTextSecondary} />
        {uiText('client.cliVersions.history')}</span>
      <ChevronRight size={15} color={token.colorTextTertiary} />
    </Button>
  </div>;
}

interface HistoryProps {
  installer: CliInstallerState;
  versions: NonNullable<CliInstallerState['versions']>;
  disabled: boolean;
  running: boolean;
  onBack: () => void;
}

export function CliVersionHistory({ installer, versions, disabled, running, onBack }: HistoryProps) {
  const { token } = theme.useToken();
  const state = useCliVersions(versions, installer.version);
  const { target } = state;
  const { policy, targetVersion, savingPolicy, setPolicy } = installer;
  const pinned = policy?.mode === 'pinned' && target === policy.version && target === installer.version;
  const locked = disabled || !target || running || pinned;
  const pin = async () => {
    if (!locked && await setPolicy?.({ mode: 'pinned', version: target })) onBack();
  };
  const heading = <div className={styles.label}>
    <Button type="text" size="small" icon={<ArrowLeft size={16} />} onClick={onBack}
      aria-label={uiText('client.mobile.back')} />
    <strong style={{ fontSize: token.fontSizeHeading5, lineHeight: token.lineHeightHeading5 }}>
      {uiText('client.cliVersions.history')}
    </strong>
  </div>;
  if (targetVersion) return <section className={styles.picker}>
    {heading}
    <div role="status">{uiText('client.cliVersions.switching', { version: targetVersion })}</div>
    <InstallationProgress progress={installer.progress} />
  </section>;
  return <section className={styles.picker} style={{
    '--cli-hover': token.colorFillTertiary,
    '--cli-border': token.colorSplit, '--cli-selected': token.controlItemBgActive,
  } as CSSProperties}>
    {heading}
    <div className={styles.hint}>{uiText('client.cliVersions.hint')}</div>
    <Input allowClear maxLength={CLI_VERSION_MAX_LENGTH} disabled={disabled}
      prefix={<Search size={14} color={token.colorTextTertiary} />}
      value={state.search} onChange={event => state.filter(event.target.value)}
      aria-label={uiText('client.cliVersions.search')} placeholder={uiText('client.cliVersions.search')} />
    <CliVersionList state={state} current={installer.version} disabled={disabled} />
    {state.failed && <div className={styles.row}>
      <span className={styles.hint}>{uiText('client.cliVersions.loadFailed')}</span>
      <Button type="link" size="small" disabled={disabled} onClick={state.retry}>
        {uiText('client.terminal.retry')}
      </Button>
    </div>}
    {running && <div role="status" className={styles.hint}>{uiText('client.cliVersions.busy')}</div>}
    <Button type="primary" block icon={<Pin size={15} />} disabled={locked} loading={savingPolicy}
      onClick={() => void pin()}>
      {target ? uiText('client.cliVersions.pinTo', { version: target }) : uiText('client.cliVersions.pin')}
    </Button>
  </section>;
}

function CliVersionList({ state, current, disabled }: {
  state: ReturnType<typeof useCliVersions>; current: string | null; disabled: boolean;
}) {
  const { choices, target } = state;
  return <div className={styles.versions} role="region" aria-label={uiText('client.cliVersions.history')}>
    <Radio.Group value={target} onChange={event => state.select(event.target.value)} disabled={disabled}
      aria-label={uiText('client.cliVersions.history')} style={{ width: '100%' }}>
      {choices.map(version => <Radio key={version} value={version} className={styles.option}>
        <span className={styles.version}>{version}</span>
        {version === current && <span className={styles.hint}>{uiText('client.accounts.current')}</span>}
        {version !== current && state.cached.includes(version) &&
          <span className={styles.hint}>{uiText('client.mobile.downloaded')}</span>}
      </Radio>)}
    </Radio.Group>
    {!choices.length && !state.loading && <div className={styles.empty}>{uiText('client.cliVersions.noMatch')}</div>}
    {state.loading && <div className={styles.empty} role="status"><Spin size="small" />
      {uiText('client.projectBrowser.loading')}</div>}
    {!state.loading && !state.failed && state.hasMore &&
      <Button type="link" block disabled={disabled} onClick={state.loadMore}>{uiText('client.chat.loadMore')}</Button>}
  </div>;
}
