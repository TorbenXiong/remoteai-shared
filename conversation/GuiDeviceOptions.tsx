import { useLayoutEffect, useRef, type RefObject } from 'react';
import { Check, ChevronLeft, ChevronRight, Laptop } from 'lucide-react';
import { ChatDeviceOption } from '../remote-chat/ChatDeviceOption';
import { useDeviceLinks } from '../remote-chat/deviceConnections';
import { uiText } from '../localization/uiText';
import { ComputerIdentity } from '../remote-chat/ComputerIdentity';
import { computerDetails } from '../remote-chat/devices';
import type { DeviceMenu } from '../remote-chat/useDeviceMenu';
import type { GuiComputerNavigation } from './remote/types';
import accountStyles from './ProxyAccountPicker.module.less';
import picker from './ProjectPicker.module.less';
import styles from './GuiHostPicker.module.less';

type Props = {
  menu: DeviceMenu; navigation: GuiComputerNavigation; busy?: boolean; account?: boolean;
  choose: (device: GuiComputerNavigation['current']) => void; list: RefObject<HTMLDivElement>;
};

export function GuiDeviceOptions({ menu, navigation, busy, account, choose, list }: Props) {
  const { target, phones, nested } = menu;
  const linkFor = useDeviceLinks();
  const agents = !account && navigation.authenticated && navigation.allowLocal !== false
    ? navigation.localAgents : undefined;
  const openAgents = !!agents && !nested;
  const level = menu.local ? null : target?.deviceId;
  const current = target?.deviceId === navigation.phone?.deviceId;
  const local = uiText(account || menu.local ? 'client.composer.thisComputer' : 'client.git.local');
  const showLocal = navigation.allowLocal !== false && local.toLocaleLowerCase().includes(menu.keyword);
  const devices = navigation.devices.filter(menu.matches);
  const option = account ? accountStyles.deviceOption : picker.option;
  const List = account ? 'section' : 'div';
  const selected = (id?: string) => {
    if (menu.local) return current && (agents?.current ? id === agents.current.deviceId : !id && !navigation.current);
    if (agents?.current) return !id && !target;
    return current && id === navigation.current?.deviceId;
  };
  const radio = (id?: string) => account ? { 'aria-pressed': selected(id) }
    : { role: 'menuitemradio', 'aria-checked': selected(id) };
  const title = menu.local && agents ? agents.title : target ? uiText('client.phoneChat.host') : uiText(account
    ? 'client.workspaceSettings.devices' : 'client.workspaceSettings.computers');
  const previous = useRef<string | null>();
  const back = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const panel = list.current;
    if (!panel) return;
    panel.scrollTop = 0;
    if (previous.current === level) return;
    const selector = previous.current === null ? '[data-local-agents]' : `[data-phone-id="${previous.current}"]`;
    const next = nested ? panel.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? back.current
      : panel.querySelector<HTMLButtonElement>(selector);
    previous.current = level;
    next?.focus();
  }, [level, nested, menu.keyword, list]);
  return <>
    {nested && <div className={styles.level}>
      <button ref={back} className={option} type="button" aria-label={uiText('client.mobile.back')} onClick={menu.back}>
        <ChevronLeft size={16} /><strong>{title}</strong>
      </button>
      <p>{target ? uiText('client.phoneChat.hint', { phone: target.name }) : agents?.hint}</p>
    </div>}
    <List ref={list} role={account ? undefined : 'menu'} aria-label={title} aria-busy={navigation.loading}
      className={account ? accountStyles.deviceList : `${picker.list} ${styles.list}`}>
      {showLocal && <button type="button" {...(openAgents ? { role: 'menuitem' } : radio())}
        data-local-agents={openAgents || undefined} aria-haspopup={openAgents ? 'menu' : undefined}
        aria-description={openAgents ? agents.title : undefined} className={option} disabled={busy}
        onKeyDown={event => {
          if (openAgents && event.key === 'ArrowRight') { event.preventDefault(); menu.openLocal(); }
        }}
        onClick={() => openAgents ? menu.openLocal() : choose(null)}>
        <Laptop size={24} strokeWidth={1.8} className={styles.local} />
        <ComputerIdentity name={local} device={navigation.localSystem} />
        {selected() && <Check size={16} />}
        {openAgents && <ChevronRight size={15} />}
      </button>}
      {phones.map(phone => <ChatDeviceOption key={phone.deviceId} device={phone} link={linkFor(phone)}
        data-phone-id={phone.deviceId}
        role={account ? undefined : 'menuitem'}
        aria-haspopup="menu" aria-label={uiText('client.phoneChat.choose', { phone: phone.name })}
        aria-description={uiText(phone.online ? 'client.chat.online' : 'client.chat.offline')}
        disabled={busy} className={option} onClick={() => menu.open(phone)}>
        <ComputerIdentity name={phone.name} device={phone} />
        {!phone.online && <small>{uiText('client.chat.offline')}</small>}
        {phone.deviceId === navigation.phone?.deviceId && <Check size={16} />}
        <ChevronRight size={15} />
      </ChatDeviceOption>)}
      {devices.map(device => <ChatDeviceOption key={device.deviceId} device={device} link={linkFor(device)}
        {...radio(device.deviceId)}
        disabled={busy || !device.online || (menu.local && !agents?.available(device))}
        aria-description={menu.local && device.online && !agents?.available(device)
          ? agents?.unavailable : uiText(device.online ? 'client.chat.online' : 'client.chat.offline')}
        className={option} onClick={() => choose(device)}>
        {account ? <span><span className={accountStyles.deviceName}>{device.name}</span>
          <small>{[computerDetails(device), uiText(device.online ? 'client.chat.online' : 'client.chat.offline')]
            .filter(Boolean).join(' · ')}</small></span> : <ComputerIdentity name={device.name} device={device} />}
        {menu.local && !agents?.available(device)
          && <small className={styles.agentReason}>
            {device.online ? agents?.unavailable : uiText('client.chat.offline')}
          </small>}
        {selected(device.deviceId) && <Check size={16} />}
      </ChatDeviceOption>)}
      {target && navigation.allowLocal === false && !navigation.devices.some(item => item.online)
        ? <p className={styles.hint}>{uiText('client.phoneChat.noHost')}</p>
        : !showLocal && !devices.length && !phones.length && !account
          && <p className={picker.empty}>{uiText(navigation.phones?.length && !nested
            ? 'client.wifiDebug.empty' : 'client.workspaceSettings.noMatchingComputers')}</p>}
    </List>
  </>;
}
