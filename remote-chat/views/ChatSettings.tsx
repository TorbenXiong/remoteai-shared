import { displayError } from '../../localization/browserClient';
import { t, useLanguage } from '../../localization/browserClient';
import { useState } from 'react';
import { useDesktopLayout } from '../../layout/useDesktopLayout';
import { useCliGui } from '../../cli-gui/context';
import { cliSettingsFields, cliSettingsPatch } from '../../cli-gui/settingsFields';
import { ChatUsage } from './ChatUsage';
import { ChatContextSettings } from './ChatContextSettings';
import { ChatProfileMenu, type ChatConnectionProps } from './ChatProfileMenu';
import { ChatSettingsFields, ChatSettingsModelSheet } from './ChatSettingsFields';
import { ChatSettingsSheet } from './ChatSettingsSheet';
import type { ContextSettingsApi } from '../contextSettings';
import type { ReadUsage } from '../usage';
import type { ReadConversationMetrics } from '../conversationMetrics';
import type { Model, ThreadTokenUsage } from './types';
import { MODEL_CATALOG_TIMEOUT, type ComposerSettings } from '../composer';
import { composerSettingsFields, settingsNotice,
  type SettingField } from '../settingsMenu';

interface Props {
  connection: ChatConnectionProps;
  cliLocked?: boolean;
  cwd?: string;
  threadId: string | null;
  metricsId?: string | null;
  contextSettings: ContextSettingsApi;
  tokenUsage?: ThreadTokenUsage;
  readUsage: ReadUsage;
  readConversationMetrics: ReadConversationMetrics;
  models: Model[];
  selection: ComposerSettings;
  saving: boolean;
  ready: boolean;
  error: string;
  updateSettings: (settings: Partial<ComposerSettings>) => Promise<void>;
  refreshModels: () => Promise<void>;
  onClose: () => void;
}

export function ChatSettings({ models, selection, saving, ready, error, updateSettings, refreshModels, onClose,
  readUsage, readConversationMetrics, tokenUsage, threadId, metricsId = threadId, contextSettings, connection,
  cliLocked = false, cwd }: Props) {
  useLanguage();
  const cli = useCliGui();
  const external = !!cli && cli.state.engine !== 'codex';
  const desktop = useDesktopLayout();
  const [field, setField] = useState<SettingField | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const warning = error === MODEL_CATALOG_TIMEOUT ? error : undefined;
  const notice = settingsNotice({ saving, ready, error });
  const fields = external ? cliSettingsFields(cli.state, ready) : composerSettingsFields(models, selection);
  const selectInline = (field: SettingField, value: string) => {
    if (external) return cli.controller.patch(cliSettingsPatch(cli.state, field, value));
    if (value !== selection[field] || error) void updateSettings({ [field]: value });
  };
  const choose = async (value: string) => {
    if (!field) return;
    if (external) cli.controller.patch(cliSettingsPatch(cli.state, field, value));
    else if (value !== selection[field] || error) await updateSettings({ [field]: value });
    setField((current) => current === field ? null : current);
  };
  const usage = <ChatUsage read={readUsage} active={!field && !contextOpen} ready={ready} tokenUsage={tokenUsage}
    card={!desktop} readConversationMetrics={readConversationMetrics} threadId={metricsId}
    onContextSettings={threadId && !external ? () => setContextOpen(true) : undefined} />;
  return <ChatSettingsSheet hideHeader onClose={onClose}>
    <div className={`chat-settings${desktop ? '' : ' chat-settings-mobile'}`} aria-hidden={field !== null || contextOpen}>
      {!desktop && usage}
      <ChatProfileMenu {...connection} variant="settings" compact={!desktop} ready={ready}
        cliLocked={cliLocked} cliCwd={cwd} />
      <ChatSettingsFields fields={fields} compact={!desktop} inactive={field !== null || contextOpen}
        openModel={() => setField('model')} change={selectInline} />
      {external && <button type="button" className="chat-button" disabled={fields[0].disabled}
        onClick={() => { onClose(); void cli.controller.install(); }}>{t('client.cliGui.update')}</button>}
      {(!external || warning) && !!notice && <p role={error ? 'alert' : 'status'}
        className={error ? 'chat-error' : 'chat-muted'}>{displayError(notice)}</p>}
      {!!error && !warning && <button type="button" className="chat-button"
        onClick={() => { void updateSettings(selection); }}>
        {t("client.chat.saveAgain")}</button>}
      {desktop && usage}
    </div>
    {field && <ChatSettingsModelSheet field={fields[0]} ready={ready} refresh={refreshModels} warning={warning}
      choose={value => { void choose(value); }} close={() => setField(null)} />}
    {contextOpen && threadId && <ChatContextSettings threadId={threadId} api={contextSettings}
      onClose={() => setContextOpen(false)} />}
  </ChatSettingsSheet>;
}
