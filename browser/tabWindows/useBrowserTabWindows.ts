import { useEffect, useRef, useState } from 'react';
import { moveNativeBrowserTab } from '../managed/providerBrowserSession';
import { isDesktopApp } from '../../platform/localBackend';
import { message } from 'antd';
import type { useWebsiteTabs } from '../../file-preview/workspace/useWebsiteTabs';
import type { TabHit, TabDrop } from './geometry';
import { findWindowDrop } from './geometry';
import { openBrowserPopup, type BrowserPopup } from './popup';
import { positionBrowserPopup } from './placement';
import { useTabWindowOrigins } from './useTabWindowOrigins';
import { carryBrowserFrame } from './frameTransfer';
import { remainingBrowserTabs } from '../../provider-market/browserTabCommands';
import { openBrowserDataTab, openExtensionOptionsTab, type BrowserDataPageKind, type BrowserTab }
  from '../../provider-market/browserState';
import type { ExtensionOptionsPage } from '../extensions/optionsPage';
import type { MarketText } from '../../provider-market/i18n';
import type { BrowserClient } from '../automation';

type Browser = ReturnType<typeof useWebsiteTabs>;
const MAIN = '';
interface Windows {
  owners: Record<string, string>;
  selected: Record<string, string>;
  popups: BrowserPopup[];
}
const empty = (): Windows => ({ owners: {}, selected: {}, popups: [] });
const group = (state: Windows, tabs: BrowserTab[], id: string) =>
  tabs.filter(tab => (state.owners[tab.id] ?? MAIN) === id);

/** The application owns tabs and their resources. Windows only own placement and selection. */
export function useBrowserTabWindows(browser: Browser, root: () => HTMLElement | null, t: MarketText) {
  const [state, setState] = useState(empty);
  const { origins, pending } = useTabWindowOrigins(state.popups);
  const latest = useRef({ browser, state, root }); latest.current = { browser, state, root };
  const busy = useRef(new Set<string>());
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    const dispose = () => {
      alive.current = false;
      latest.current.state.popups.forEach(popup => popup.dispose());
    };
    window.addEventListener('pagehide', dispose);
    return () => { dispose(); window.removeEventListener('pagehide', dispose); };
  }, []);

  useEffect(() => {
    if (!state.popups.length) return;
    const remove = (popup: BrowserPopup) => {
      const ids = group(latest.current.state, latest.current.browser.tabs, popup.id).map(tab => tab.id);
      if (ids.length && alive.current) latest.current.browser.onCloseTabs(ids);
      setState(current => ({
        owners: Object.fromEntries(Object.entries(current.owners).filter(([, owner]) => owner !== popup.id)),
        selected: Object.fromEntries(Object.entries(current.selected).filter(([owner]) => owner !== popup.id)),
        popups: current.popups.filter(other => other !== popup),
      }));
      popup.dispose();
    };
    const watches = state.popups.map(popup => {
      if (popup.view.closed || !group(state, browser.tabs, popup.id).length) { remove(popup); return; }
      const close = () => { if (alive.current) remove(popup); };
      popup.view.addEventListener('pagehide', close, { once: true });
      return () => popup.view.removeEventListener('pagehide', close);
    });
    // Some window managers destroy the native shell without dispatching pagehide in its document.
    const timer = window.setInterval(() => {
      state.popups.filter(popup => popup.view.closed).forEach(remove);
    }, 500);
    return () => { clearInterval(timer); watches.forEach(stop => stop?.()); };
  }, [state, browser.tabs]);

  const destination = (drop: TabHit, positions = origins.current) => {
    const { state: current, root: mainRoot } = latest.current;
    const windows = [...current.popups.map(popup => ({ id: popup.id, container: popup.container })),
      { id: MAIN, container: mainRoot() }];
    return findWindowDrop(windows, current.owners[drop.id] ?? MAIN, drop, positions);
  };
  const transfer = async (drop: TabDrop) => {
    const { state: current, browser: model } = latest.current;
    const source = current.owners[drop.id] ?? MAIN;
    if (busy.current.has(drop.id)) return;
    let opened: BrowserPopup | undefined;
    busy.current.add(drop.id);
    try {
      const hit = destination(drop, pending.current ? await pending.current : undefined);
      const sourceWindow = current.popups.find(popup => popup.id === source);
      if (!hit && sourceWindow && group(current, model.tabs, source).length === 1) {
        await positionBrowserPopup(sourceWindow, drop, sourceWindow);
        return;
      }
      if (!hit) opened = await openBrowserPopup(drop, t('market.browserNavigation'), sourceWindow);
      const target = hit?.id ?? opened!.id;
      if (isDesktopApp) await moveNativeBrowserTab(drop.id, target || null);
      if (!alive.current || !latest.current.browser.tabs.some(tab => tab.id === drop.id)) { opened?.dispose(); return; }
      const dest = opened;
      const targetView = dest?.view ?? current.popups.find(popup => popup.id === target)?.view ?? window;
      if (!isDesktopApp) carryBrowserFrame(drop.id, drop.strip.ownerDocument, targetView.document);
      setState(value => {
        const siblings = group(value, latest.current.browser.tabs, source);
        const next = remainingBrowserTabs(siblings, drop.id, [drop.id]);
        return { owners: { ...value.owners, [drop.id]: target },
          selected: { ...value.selected, [source]: next.activeId, [target]: drop.id },
          popups: dest ? [...value.popups, dest] : value.popups };
      });
      if (!source && group(current, model.tabs, MAIN).length === 1) model.onNewTab();
      if (hit?.insertion) model.onReorderTab(drop.id, hit.insertion.id, hit.insertion.after);
      model.onSelect(drop.id);
      targetView.focus();
    } catch (error) {
      opened?.dispose();
      console.error('Browser tab transfer failed', error);
      void message.error({ content: t('market.browserFailed'), style: { maxWidth: 400, marginInline: 'auto' } });
    } finally { busy.current.delete(drop.id); }
  };

  const forWindow = (id = MAIN) => {
    const tabs = group(state, browser.tabs, id);
    const activeId = [browser.activeId, state.selected[id]].find(key => tabs.some(tab => tab.id === key))
      ?? tabs[0]?.id ?? '';
    const select = (tab: string) => {
      setState(value => ({ ...value, selected: { ...value.selected, [id]: tab } }));
      browser.onSelect(tab);
    };
    const claim = (tab?: string) => {
      if (tab) setState(value => ({ ...value, owners: { ...value.owners, [tab]: id },
        selected: { ...value.selected, [id]: tab } }));
    };
    const close = (ids: string[]) => {
      const next = remainingBrowserTabs(tabs, activeId, ids);
      browser.onCloseTabs(ids);
      if (next.activeId && ids.includes(activeId)) select(next.activeId);
      if (!id && !next.tabs.length) browser.onNewTab();
    };
    const show = (next: { tabs: BrowserTab[]; activeId: string }) => {
      const tab = next.tabs.find(entry => entry.id === next.activeId);
      if (tab) { browser.showTab(tab); claim(tab.id); }
    };
    return { ...browser, tabs, activeId, onSelect: select, onCloseTab: (tab: string) => close([tab]),
      onCloseTabs: close, onDropTabOutside: transfer, findTabDrop: destination, onNewTab: () => claim(browser.onNewTab()),
      onOpenDataPage: (kind: BrowserDataPageKind, opener: string, client?: BrowserClient) =>
        show(openBrowserDataTab(tabs, kind, opener, client)),
      onOpenExtensionOptions: (page: ExtensionOptionsPage, url: string) => show(openExtensionOptionsTab(tabs, page, url)),
      onPopup: (tab: string, url: string) => claim(browser.onPopup(tab, url)) };
  };
  return { popups: state.popups, forWindow };
}
