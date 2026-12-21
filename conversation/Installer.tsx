import { useEffect, useState, type CSSProperties } from "react";
import { Alert, Button, Popover, theme } from "antd";
import { Download, ExternalLink, RefreshCw, Terminal } from "lucide-react";
import { uiText } from "../localization/uiText";
import { remoteErrorText } from "../localization/errors";
import { isDesktopApp, isHostedWebApp } from "../platform/localBackend";
import { openExternalWebsite } from '../browser/ExternalWebsiteLink';
import type { CliInstallerState } from '../cli/installerState';
import { CliManualDownload } from "./CliManualDownload";
import { CliUpdateIcon } from './CliUpdateIcon';
import { CliVersionControls, CliVersionHistory } from './CliVersionControls';
import { InstallationProgress } from '../cli/InstallationProgress';
import styles from "./styles.module.less";

interface InstallerProps {
  installer: CliInstallerState;
  compact?: boolean;
  running?: boolean;
  remote?: boolean;
  disabled?: boolean;
  menu?: { history: boolean; showHistory: (visible: boolean) => void };
}

/** Keep all version controls in the existing Agent Hub information popover. */
export function CliVersionMenu({ installer, remote, running, disabled }: Omit<InstallerProps, 'compact' | 'menu'>) {
  const [history, showHistory] = useState(false);
  useEffect(() => { showHistory(false); }, [installer.versions]);
  return <Popover trigger="click" placement="bottomRight" styles={{ root: { maxWidth: 400 } }}
    onOpenChange={open => { if (!open) showHistory(false); }}
    content={<Installer installer={installer} compact remote={remote} running={running} disabled={disabled}
      menu={{ history, showHistory }} />}>
    <Button type="text" className={remote ? 'gui-remote-secondary-tool' : undefined}
      icon={<CliUpdateIcon version={installer.version} release={installer.release} policy={installer.policy} />}
      aria-label={uiText(remote ? 'client.workspaceActions.remoteCodexCliUpdates' : 'client.composer.codexCliUpdates')}
    />
  </Popover>;
}

export function Installer({
  installer, compact = false, running = false, remote = false, disabled = false, menu,
}: InstallerProps) {
  const { token } = theme.useToken();
  const { version, error, versions, policy, targetVersion } = installer;
  const locked = Boolean(disabled || installer.installing || installer.savingPolicy || (remote && installer.checking));
  const picking = menu?.history && policy && versions;
  return <div className={compact ? styles.installCompact : styles.install}
    style={compact ? { color: token.colorText, '--cli-muted': token.colorTextSecondary } as CSSProperties : undefined}>
    {picking ? <CliVersionHistory installer={installer} versions={versions} running={running} disabled={locked}
      onBack={() => menu.showHistory(false)} /> : <>
      {!compact && <div className={styles.welcomeIcon}><Terminal size={30} /></div>}
      <h2 style={compact ? { fontSize: token.fontSizeHeading5, lineHeight: token.lineHeightHeading5 } : undefined}>
        {version ? `Codex ${version}` : uiText("client.conversation.getStartedWithCodexGui")}
      </h2>
      {!version && <p>{remote ? uiText("client.conversation.checkAndUpdateCodexOnTheSelectedRemoteComputer")
        : uiText("client.conversation.downloadCodexToStartConversationsWorkOnCodeAndManage")}</p>}
      {!compact && <p className={styles.muted}>{isDesktopApp
        ? uiText("client.conversation.conversationsHereAreSavedSeparatelyAndDoNotAffectYour")
        : uiText("client.conversation.codexRunsOnTheComputerHostingRemoteAiWhereThese")}</p>}
      {targetVersion ? <div role="status">{uiText('client.cliVersions.switching', { version: targetVersion })}</div>
        : <InstallerActions installer={installer} remote={remote} disabled={locked} running={running} />}
      {installer.installing && <InstallationProgress progress={installer.progress} />}
      {menu && <CliVersionControls installer={installer} disabled={locked} onHistory={() => menu.showHistory(true)} />}
      {menu && remote && installer.checked && !error && !policy &&
        <div style={{ color: token.colorTextSecondary }}>{uiText('client.cliVersions.updateHost')}</div>}
    </>}
    {compact && error && <Alert type="error" showIcon message={remoteErrorText(error)} style={{ marginTop: 8 }} />}
  </div>;
}

function InstallerActions({ installer, disabled, running, remote }: InstallerProps) {
  const { version, release, checking, installing, checked, check, install, policy } = installer;
  const pinned = policy?.mode === 'pinned';
  const available = !pinned && release && release.version !== version;
  const { token } = theme.useToken();
  return <>
    <div className={styles.installActions}>
      {available && <Button type="primary" icon={<Download size={16} />} loading={installing}
        disabled={running || disabled} onClick={() => void install()}>
        {version ? uiText("client.conversation.updateTo") : uiText("client.conversation.downloadAndStart")} {release.version}
      </Button>}
      {!pinned && !available && <Button loading={checking || !checked} icon={<RefreshCw size={15} />}
        disabled={disabled} onClick={() => void check()}>
        {uiText(release && version ? "client.conversation.upToDate" : "client.conversation.checkForUpdates")}
      </Button>}
      {!pinned && isDesktopApp && !remote && installer.onImported &&
        <CliManualDownload version={release?.version ?? null} disabled={disabled} onImported={installer.onImported} />}
      <Button type="text" icon={<ExternalLink size={14} />}
        href={isHostedWebApp ? undefined : 'https://github.com/openai/codex/releases'}
        onClick={isHostedWebApp ? () => void openExternalWebsite('https://github.com/openai/codex/releases') : undefined}
        target="_blank" rel="noopener noreferrer">{uiText("client.composer.officialReleases")}</Button>
    </div>
    {available && !installing && <small style={{ color: token.colorTextSecondary }}>{release.ready
      ? uiText(policy?.mode === 'paused' ? 'client.mobile.downloaded'
        : "client.conversation.theUpdateIsDownloadedAndWillInstallWhenNoConversations")
      : uiText("client.conversation.downloadAboutMb", { value1: Math.ceil(release.size / 1024 / 1024) })}</small>}
    {running && available && <small>{uiText("client.conversation.youCanUpdateWhenTheCurrentTaskFinishes")}</small>}
  </>;
}
