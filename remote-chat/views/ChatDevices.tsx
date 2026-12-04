import { t, useLanguage } from '../../localization/browserClient';
import { AdaptiveSheet } from '../../layout/AdaptiveSheet';
import { computerDetails, onlineComputersFirst, type ChatComputer, type ComputerSystem } from '../devices';
import { ComputerIdentity } from '../ComputerIdentity';
import { useState } from 'react';
import { ComputerSearchBar, type ComputerListRefresh } from '../ComputerSearchBar';
import { useDesktopLayout } from '../../layout/useDesktopLayout';
import { useChatSurfaceTheme } from './useChatSurfaceTheme';
import './mobileChatDevices.less';

export function ChatDevices({ devices, choose, chooseLocal, localDeviceId, localSystem, onClose, refresh }: {
  devices: ChatComputer[]; choose: (id: string) => void; onClose: () => void; chooseLocal?: () => void;
  refresh?: ComputerListRefresh; localDeviceId?: string; localSystem?: ComputerSystem;
}) {
  useLanguage();
  const surfaceTheme = useChatSurfaceTheme();
  const desktop = useDesktopLayout();
  const [query, setQuery] = useState('');
  const title = t("client.settings.chooseAComputer");
  const keyword = desktop ? query.trim().toLocaleLowerCase() : '';
  const matches = desktop ? devices.filter(device => device.name.toLocaleLowerCase().includes(keyword))
    : onlineComputersFirst(devices);
  const showLocal = chooseLocal && t("client.composer.thisComputer").toLocaleLowerCase().includes(keyword);
  return <AdaptiveSheet open hideMobileHeader title={title} width={400} onClose={onClose}
    className="chat-device-picker" style={surfaceTheme}>
    <div className="chat-settings" role="group" aria-label={title}>
      {showLocal && <button type="button" className="chat-setting-entry" onClick={chooseLocal}>
        <ComputerIdentity name={<strong>{t("client.composer.thisComputer")}</strong>} device={localSystem} /></button>}
      {matches.map(device => {
        const isLocal = device.deviceId === localDeviceId;
        const status = isLocal ? t("client.composer.thisComputer")
          : t(device.online ? "client.chat.online" : "client.chat.offline");
        return <button type="button" key={device.deviceId} className="chat-setting-entry"
          aria-label={`${device.name} ${status}`} aria-description={computerDetails(device)}
          disabled={!device.online} onClick={() => choose(device.deviceId)}>
          <ComputerIdentity name={<strong>{device.name}</strong>} device={device} />
          <span data-presence={isLocal ? undefined : device.online ? 'online' : 'offline'}>{status}</span>
        </button>;
      })}
      {!devices.length && <p className="chat-muted">{t("client.chat.openRemoteAiOnYourComputerAndSignInWith")}</p>}
      {!!keyword && !showLocal && !matches.length
        && <p className="chat-muted">{t("client.workspaceSettings.noMatchingComputers")}</p>}
      {desktop && refresh?.error && <p className="chat-error" role="alert">{refresh.error}</p>}
      {desktop && <ComputerSearchBar query={query} onQueryChange={setQuery}
        searchLabel={t("client.workspaceSettings.searchComputers")} refreshLabel={t("client.workspaceSettings.refreshComputerList")} refresh={refresh} />}
    </div>
  </AdaptiveSheet>;
}
