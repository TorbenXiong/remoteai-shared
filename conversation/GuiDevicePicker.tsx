import { uiText } from "../localization/uiText";
import { remoteErrorText } from "../localization/errors";
import { useRef, useState } from 'react';
import { Popover, Spin } from 'antd';
import { ChevronDown, Monitor, RefreshCw, Smartphone } from 'lucide-react';
import type { GuiComputerNavigation } from './remote/types';
import { GuiDeviceOptions } from './GuiDeviceOptions';
import { useDeviceMenu } from '../remote-chat/useDeviceMenu';
import styles from './ProxyAccountPicker.module.less';

export function GuiDevicePicker({ navigation, busy, onSelect }: {
  navigation: GuiComputerNavigation; busy: boolean; onSelect: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menu = useDeviceMenu(navigation.phones);
  const list = useRef<HTMLDivElement>(null);
  const host = navigation.current?.name ?? uiText('client.composer.thisComputer');
  const label = navigation.phone
    ? uiText('client.phoneChat.via', { phone: navigation.phone.name, computer: host }) : host;
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); trigger.current?.focus(); };
  const choose = (device: GuiComputerNavigation['current']) => {
    if (busy) return;
    if (menu.target) navigation.choose(device, menu.target);
    else navigation.choose(device);
    setOpen(false); onSelect();
  };
  const content = <div className={styles.devicePanel} onKeyDown={(event) => {
    if (event.key === 'Escape') { event.stopPropagation(); if (menu.target) menu.back(); else close(); }
  }}>
    <GuiDeviceOptions menu={menu} list={list} account navigation={navigation} busy={busy} choose={choose} />
    <div className={styles.deviceFooter}>
      {!navigation.authenticated ? <button type="button" className={styles.deviceOption}
        disabled={busy} onClick={() => { close(); onSelect(); navigation.login(); }}>{uiText("client.workspaceSettings.signInToChooseAnotherDevice")}</button> : <>
        {!menu.target && !navigation.devices.length && !navigation.phones?.length
          && !navigation.loading && !navigation.error
          && <p className={styles.hint}>{uiText("client.workspaceSettings.openRemoteAiOnAnotherDeviceAndSignInTo")}</p>}
        <button type="button" className={styles.deviceOption} aria-label={uiText("client.app.refreshDeviceList")}
          disabled={navigation.loading} onClick={navigation.refresh}>
          {navigation.loading ? <Spin size="small" /> : <RefreshCw size={14} />}{uiText("client.app.refreshDeviceList")}</button>
      </>}
      {navigation.error && <p className={styles.error} role="alert">{remoteErrorText(navigation.error)}</p>}
    </div>
  </div>;
  return <Popover trigger="click" placement="bottomRight" arrow={false} open={open} content={content}
    classNames={{ root: styles.devicePopup }} getPopupContainer={(element) => element.parentElement ?? document.body}
    onOpenChange={(next) => { setOpen(next); if (next) { menu.reset(); navigation.refresh(); } }}>
    <button ref={trigger} type="button" className={styles.deviceTrigger} aria-label={uiText("client.workspaceSettings.switchDevice")}
      aria-expanded={open} title={uiText("client.workspaceSettings.currentDevice", { value1: label })}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') { event.stopPropagation(); close(); }
      }}>
      {navigation.phone ? <Smartphone size={16} /> : <Monitor size={16} />}
      <span>{uiText("client.workspaceSettings.switchDevice")}</span><ChevronDown size={12} />
    </button>
  </Popover>;
}
