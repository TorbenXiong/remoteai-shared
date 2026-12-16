import { useEffect, useState, type CSSProperties } from 'react';
import { Button, Input, Modal, Segmented, Spin, theme } from 'antd';
import { ChevronDown, ChevronLeft, ChevronsDownUp, ChevronsUpDown, EthernetPort, Monitor, RefreshCw, Search }
  from 'lucide-react';
import { t, useLanguage } from '../localization/browserClient';
import type { ChatComputer, ComputerSystem } from '../remote-chat/devices';
import type { ComputerListRefresh } from '../remote-chat/ComputerSearchBar';
import { ChatDevices } from '../remote-chat/views/ChatDevices';
import { useChatSurfaceTheme } from '../remote-chat/views/useChatSurfaceTheme';
import { protocols, type PortSource } from './protocol';
import { usePortManager, type PortManager } from './usePortManager';
import { PortTree } from './PortTree';
import styles from './ports.module.less';

interface Props {
  source: PortSource;
  deviceName?: string;
  devices: ChatComputer[];
  chooseDevice: (id: string) => void;
  chooseLocal?: () => void;
  localSystem?: ComputerSystem;
  deviceRefresh?: ComputerListRefresh;
  onBack: () => void;
  mobile?: boolean;
}

function Toolbar({ manager }: { manager: PortManager }) {
  const toggleLabel = t(manager.allOpen ? 'client.portManager.collapse' : 'client.portManager.expand');
  const Toggle = manager.allOpen ? ChevronsDownUp : ChevronsUpDown;
  const search = t('client.portManager.search');
  return <div className={styles.tools}>
    <Input className={styles.search} allowClear value={manager.query} prefix={<Search size="1.15em" />}
      placeholder={search} aria-label={search} onChange={event => manager.search(event.target.value)} />
    <Segmented aria-label={t('client.portManager.protocol')} value={manager.filter}
      options={[{ label: t('client.portManager.all'), value: 'all' }, ...protocols]}
      onChange={value => manager.chooseFilter(value === 'TCP' || value === 'UDP' ? value : 'all')} />
    <Button className={styles.fold} type="text" aria-label={toggleLabel} title={toggleLabel}
      disabled={!manager.groups.length} icon={<Toggle size="1.16em" />} onClick={manager.toggleAll}>
      <span>{toggleLabel}</span>
    </Button>
  </div>;
}

function ConfirmEnd({ manager, device }: { manager: PortManager; device: string }) {
  const process = manager.pending;
  if (!process) return null;
  const { port, pid, name } = process;
  const ending = manager.busy === 'end';
  return <Modal open centered width={400} title={t('client.portManager.confirm')}
    onCancel={manager.cancel} onOk={manager.confirm} confirmLoading={ending} closable={false}
    keyboard={!ending} maskClosable={!ending} okButtonProps={{ danger: true }}
    cancelButtonProps={{ disabled: ending, autoFocus: true, 'aria-label': t('client.portManager.cancel') }}
    okText={t('client.portManager.end')}
    cancelText={t('client.portManager.cancel')}>
    <div className={styles.warning}>{t('client.portManager.warning', { device, port, pid, name })}</div>
  </Modal>;
}

export function PortManagerPage(props: Props) {
  useLanguage();
  const manager = usePortManager(props.source);
  const [choosing, setChoosing] = useState(false);
  const { token } = theme.useToken();
  const surface = useChatSurfaceTheme();
  const device = props.deviceName || t('client.settings.chooseAComputer');
  const title = t('client.portManager.title');
  const refresh = t('client.portManager.refresh');
  const palette = {
    ...surface, '--port-font': token.fontSize + 'px', '--port-title': token.fontSizeHeading5 + 'px',
    '--port-secondary': token.fontSizeSM + 'px', '--port-hover': token.controlItemBgHover,
    '--port-group': token.colorFillQuaternary,
  } as CSSProperties;
  useEffect(() => {
    if (manager.pending || choosing) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (manager.query) manager.search('');
      else props.onBack();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [manager.pending, manager.query, choosing, props.onBack]);
  return <section className={styles.page} style={props.mobile ? undefined : palette}
    data-mobile={!!props.mobile} aria-label={title}>
    <header className={styles.header}>
      <Button type="text" className={styles.back} aria-label={t('client.discovery.back')}
        icon={<ChevronLeft size="1.45em" />} onClick={props.onBack} />
      <EthernetPort className={styles.icon} size="1.45em" aria-hidden="true" />
      <h1>{title}</h1>
      <span className={styles.total}>{t('client.portManager.count', { count: manager.groups.length })}</span>
      <Button className={styles.device} icon={<Monitor size="1.14em" />} onClick={() => setChoosing(true)}
        title={device} aria-label={t('client.settings.chooseAComputer')}>
        <span>{device}</span><ChevronDown size="1em" />
      </Button>
      <Button className={styles.refresh} title={refresh} aria-label={refresh}
        loading={manager.busy === 'read'} icon={<RefreshCw size="1.14em" />}
        disabled={!manager.canRefresh} onClick={manager.refresh} />
    </header>
    <Toolbar manager={manager} />
    {manager.notice && <div className={styles.notice} data-error={!!manager.notice.error} role="status">
      {t(manager.notice.key, manager.notice.values)}
    </div>}
    {manager.status ? <div className={styles.empty} role="status">
      {manager.busy || manager.status === 'client.portManager.connecting'
        ? <Spin /> : <EthernetPort size="2em" aria-hidden="true" />}
      <span>{t(manager.status)}</span>
    </div> : <PortTree manager={manager} />}
    <ConfirmEnd manager={manager} device={device} />
    {choosing && <ChatDevices devices={props.devices} refresh={props.deviceRefresh} localSystem={props.localSystem}
      chooseLocal={props.chooseLocal && (() => { setChoosing(false); props.chooseLocal?.(); })}
      choose={id => { setChoosing(false); props.chooseDevice(id); }} onClose={() => setChoosing(false)} />}
  </section>;
}
