import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, Popover } from 'antd';
import { MoreVertical, Pin, PinOff, Puzzle, Settings, X } from 'lucide-react';
import type { MarketText } from '../../provider-market/i18n';
import { ExtensionIcon, ExtensionManager } from './ExtensionManager';
import type { useExtensions } from './useExtensions';
import { useExtensionActions } from './useExtensionActions';
import type { useExtensionOptions } from './useExtensionOptions';
import { ExtensionPopup, type PopupSelection } from './ExtensionPopup';
import { BrowserClientContext } from '../../file-preview/workspace/browserClient';
import type { BrowserExtension } from './model';
import type { BrowserTab } from '../../provider-market/browserState';
import './extensions.css';
import assistantIcon from './assistant.png';
import type { BrowserPanelSelection } from './BrowserSidePanel';

export function BrowserExtensions({ t, active, onOverlay, onPanel, panelId, closePanel, tab, extensions,
  options, onPopupVisible }: {
  t: MarketText; active: boolean; onOverlay: (open: boolean) => void;
  onPanel: (panel: BrowserPanelSelection) => void; panelId?: string; closePanel: () => void;
  tab?: BrowserTab; extensions: ReturnType<typeof useExtensions>; options: ReturnType<typeof useExtensionOptions>;
  onPopupVisible: (visible: boolean) => void;
}) {
  const [open, setOpen] = useState(false), [manager, setManager] = useState(false);
  const client = useContext(BrowserClientContext);
  const [popup, setPopup] = useState<PopupSelection>();
  const actions = useExtensionActions(client, extensions.entries, { tabId: tab?.id, url: tab?.url,
    active, menuOpen: open });
  const toolbar = useRef<HTMLDivElement>(null);
  const puzzle = useRef<HTMLButtonElement>(null);
  const activation = useRef(0);
  const closePopup = useCallback(() => { activation.current++; setPopup(undefined); }, []);
  useEffect(() => { closePopup(); return closePopup; }, [tab?.id, tab?.url, active, client, closePopup]);
  useEffect(() => { onPopupVisible(!!popup); return () => onPopupVisible(false); }, [!!popup, onPopupVisible]);
  useEffect(() => { onOverlay(open || manager); return () => onOverlay(false); }, [open, manager, onOverlay]);
  useEffect(() => { if (!active) { setOpen(false); setManager(false); } }, [active]);
  useEffect(() => {
    if (panelId && extensions.supported && !extensions.entries.some(entry => entry.id === panelId && entry.enabled)) {
      closePanel();
    }
  }, [extensions.entries, extensions.supported, panelId, closePanel]);
  const showPanel = (panel: BrowserPanelSelection) => { setOpen(false); setManager(false); onPanel(panel); };
  const openExtension = async (entry: BrowserExtension) => {
    const pending = ++activation.current;
    if (popup?.id === entry.id) { closePopup(); return; }
    const effective = await actions.forClick(entry.id);
    if (pending !== activation.current || !effective?.enabled) return;
    const pin = toolbar.current?.querySelector<HTMLElement>(`[data-extension-id="${CSS.escape(entry.id)}"]`);
    const anchor = pin?.getClientRects().length ? pin : puzzle.current;
    if (effective.popupUrl && tab && anchor) {
      await options.subscribed()?.catch(() => {});
      if (pending !== activation.current) return;
      setOpen(false); setManager(false);
      setPopup({ ...effective, popupUrl: effective.popupUrl, anchor, tabId: tab.id, viewerSession: options.viewerSession });
    } else if (effective.popup) {
      void extensions.request({ action: 'open', id: entry.id });
    } else if (effective.sidePanel) showPanel({ id: entry.id, name: entry.name });
    else manage();
  };
  const showOptions = (entry: BrowserExtension) => {
    if (options.open(entry)) { setOpen(false); setManager(false); }
  };
  const manage = () => { setOpen(false); setManager(true); };
  const content = <div className="browser-extensions-menu">
    <div className="browser-extensions-heading"><strong>{t('market.extensionsTitle')}</strong>
      <button aria-label={t('market.close')} onClick={() => setOpen(false)}><X size="1.25em" /></button></div>
    {extensions.error && <Alert type="error" message={t(extensions.error)} />}
    <div className="browser-extension-list">
      <button className="browser-extension-builtin" onClick={() => showPanel({})}>
        <img className="browser-extension-icon" src={assistantIcon} alt="" />
        <span><span>{t('market.extensionsAssistant')}</span><small>{t('market.extensionsBuiltin')}</small></span></button>
      {actions.entries.map(entry => <div className="browser-extension-row" key={entry.id}>
        <button className="browser-extension-name" onClick={() => openExtension(entry)}>
          <ExtensionIcon icon={entry.icon} /><span><span>{entry.name}</span><small>{t(entry.enabled
          ? 'market.extensionsEnabled' : 'market.extensionsDisabled')}</small></span></button>
        <button disabled={extensions.busy} aria-pressed={entry.pinned}
          aria-label={t(entry.pinned ? 'market.extensionsUnpin' : 'market.extensionsPin') + ': ' + entry.name}
          title={t(entry.pinned ? 'market.extensionsUnpin' : 'market.extensionsPin')}
          onClick={() => void extensions.request({ action: 'pin', id: entry.id, pinned: !entry.pinned })}>
          {entry.pinned ? <Pin size="1.25em" /> : <PinOff size="1.25em" />}</button>
        <button aria-label={t('market.extensionsManage') + ': ' + entry.name} onClick={manage}>
          <MoreVertical size="1.25em" /></button>
      </div>)}
    </div>
    <button className="browser-extensions-manage" onClick={manage}><Settings size="1.25em" />
      {t('market.extensionsManage')}</button>
  </div>;
  return <div ref={toolbar} className="browser-extensions-toolbar">
    <button aria-label={t('market.extensionsAssistant')} title={t('market.extensionsAssistant')}
      onClick={() => showPanel({})}><img className="browser-extension-icon" src={assistantIcon} alt="" /></button>
    {actions.entries.filter(entry => entry.pinned && entry.enabled).map(entry =>
      <button key={entry.id} data-extension-id={entry.id} title={entry.name} aria-label={entry.name}
        aria-haspopup={entry.popup ? 'dialog' : undefined} aria-expanded={entry.popup ? popup?.id === entry.id : undefined}
        onClick={() => openExtension(entry)}>
        <ExtensionIcon icon={entry.icon} /></button>)}
    <Popover trigger="click" placement="bottomRight" open={open} content={content}
      overlayClassName="browser-extensions-popover" onOpenChange={value => {
        setOpen(value); if (value) void extensions.request({ action: 'list' });
      }}><button ref={puzzle} className="browser-extensions-trigger"
        aria-label={t('market.extensionsTitle')} title={t('market.extensionsTitle')}
        aria-expanded={open}><Puzzle size="1.25em" /></button></Popover>
    {manager && <ExtensionManager extensions={extensions} t={t} close={() => setManager(false)}
      onPanel={showPanel} onOptions={showOptions} onPopup={openExtension} />}
    {popup && <ExtensionPopup key={popup.id} popup={popup} t={t} close={closePopup} />}
  </div>;
}
