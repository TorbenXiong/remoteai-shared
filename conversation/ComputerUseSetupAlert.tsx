import { useEffect, useState } from 'react';
import { Alert, Progress, theme } from 'antd';
import { formatBytes } from '../downloads/DownloadCard';
import { uiText } from '../localization/uiText';
import { computerUsePercent, type ComputerUseProgress, type ComputerUseSetup } from './computerUseSetup';
import styles from './ComputerUseSetupAlert.module.less';

const phaseKeys = {
  preparing: 'client.shared.preparing',
  downloading: 'client.downloads.downloading.e2fc57',
  verifying: 'client.downloads.verifying',
  installing: 'client.cliGui.installing',
  configuring: 'client.downloads.saving',
  ready: 'client.downloads.ready',
} as const;
const COMPLETION_VISIBLE_MS = 900;

export function ComputerUseMeter({ progress }: { progress: ComputerUseProgress | { phase: 'ready' } }) {
  const { token } = theme.useToken();
  const ready = progress.phase === 'ready';
  const percent = ready ? 100 : computerUsePercent(progress);
  return <div className={styles.meter} data-computer-use-phase={progress.phase}>
    <span className={styles.phase} style={{ color: token.colorTextSecondary }}>
      {uiText(phaseKeys[progress.phase] ?? phaseKeys.preparing)}
      {progress.phase === 'downloading' && !progress.total && progress.downloaded > 0
        && <> {formatBytes(progress.downloaded)}</>}
    </span>
    <Progress className={styles.bar} percent={percent} showInfo={false} size="small"
      status={ready ? 'success' : 'active'} strokeColor={ready ? token.colorSuccess : token.colorInfo}
      aria-label={uiText('client.desktopBuiltinPlugins.computerUseAssistant')} />
    <strong className={styles.percent} aria-hidden="true">{percent}%</strong>
  </div>;
}

// Reconnecting or checking an existing installation can also report success.
// Only finish an installation the user actually saw in progress.
export function useComputerUseCompletion(installing: boolean, ready: boolean) {
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (ready && started) {
      const timer = setTimeout(() => setStarted(false), COMPLETION_VISIBLE_MS);
      return () => clearTimeout(timer);
    }
    setStarted(installing);
  }, [installing, ready, started]);
  return ready && started;
}

export function ComputerUseSetupAlert({ computerUseSetup: status, computerUseProgress }: ComputerUseSetup) {
  const ready = useComputerUseCompletion(status === 'installing', status === 'ready');
  if (status === 'failed') return <Alert key="failed" className={styles.alert} type="warning" showIcon closable
    message={<span className={styles.message}>
      {uiText('client.workspaceSettings.theComputerAssistantCouldNotFinishInstallingYouCanKeep')}
    </span>} />;
  if (status !== 'installing' && !ready) return null;
  const progress = ready ? { phase: 'ready' } as const : computerUseProgress;
  return <Alert className={styles.alert} type={ready ? 'success' : 'info'} showIcon role="status"
    message={<div className={styles.row}>
      <span className={styles.message}>{uiText(ready ? 'client.desktopBuiltinPlugins.computerUseAssistant'
        : 'client.workspaceSettings.installingTheComputerAssistantInitialSetupMayTakeAFew')}</span>
      {progress && <ComputerUseMeter progress={progress} />}
    </div>} />;
}
