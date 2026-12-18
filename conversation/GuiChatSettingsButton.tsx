import { lazy, Suspense, useEffect, useState } from 'react';
import { Button, Modal, Spin, Tabs, Tooltip } from 'antd';
import { resources as desktopText } from '@remoteai/i18n/desktop';
import { Settings2 } from 'lucide-react';
import { useGuiLanguage } from '../localization/useGuiLanguage';
import { uiText } from '../localization/uiText';
import { GuiAppearanceSettings } from './GuiAppearanceSettings';
import { GuiMessageSettings } from './GuiMessageSettings';
import { AgentHubHomeSettings } from './AgentHubHomeSettings';
import { ImageAccountSettings } from './ImageAccountSettings';
import type { GuiSettingsClient } from '../remote-chat/guiSettings';
import styles from './GuiChatSettingsButton.module.less';

const CodexConfigEditor = lazy(() => import('../codex-config/CodexConfigEditor')
  .then(module => ({ default: module.CodexConfigEditor })));

export function GuiChatSettingsButton({ active, settings, textOnly }: {
  active: boolean; settings: GuiSettingsClient; textOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('messages');
  const language = useGuiLanguage();
  const configuring = tab === 'codexConfig';
  useEffect(() => { if (!active) setOpen(false); }, [active]);
  const title = uiText('client.workspaceSettings.codexGuiSettings');
  return <>
    <Tooltip title={title} styles={{ root: { maxWidth: 400 } }}>
      <Button type="text" icon={<Settings2 size={16} />} aria-label={title} onClick={() => setOpen(true)} />
    </Tooltip>
    <Modal open={open && active} title={title} onCancel={() => setOpen(false)} footer={null}
      width={configuring ? 'min(1060px, calc(100vw - 48px))' : 600} centered
      className={configuring ? styles.configDialog : undefined}>
      <Tabs activeKey={tab} onChange={setTab} items={[
        { key: 'messages', label: uiText('client.messageQueue.settings'), children: <GuiMessageSettings /> },
        { key: 'home', label: uiText('client.agentHubHome.title'),
          children: open && <AgentHubHomeSettings client={settings.home} /> },
        { key: 'codexConfig', label: desktopText[language]['nav.codexConfig'],
          children: open && active && configuring && <Suspense fallback={<Spin />}>
            <CodexConfigEditor client={settings.codexConfig} />
          </Suspense> },
        { key: 'images', label: uiText('client.imageGeneration.title'),
          children: open && <ImageAccountSettings api={settings.images} textOnly={textOnly} /> },
        { key: 'appearance', label: uiText('client.workspaceSettings.appearance.785d65'),
          children: <GuiAppearanceSettings /> },
      ]} />
    </Modal>
  </>;
}
