import { useEffect, useRef, useState } from 'react';
import type { useWebsiteTabs } from '../../file-preview/workspace/useWebsiteTabs';
import type { BrowserTab } from '../../provider-market/browserState';
import type { BrowserPopup } from './popup';
import type { FloatingPointer } from './floatingPointer';

export type Browser = ReturnType<typeof useWebsiteTabs>;
export const MAIN = '';
interface Windows {
  owners: Record<string, string>;
  selected: Record<string, string>;
  popups: BrowserPopup[];
}
const empty = (): Windows => ({ owners: {}, selected: {}, popups: [] });
export const group = (state: Windows, tabs: BrowserTab[], id: string) =>
  tabs.filter(tab => (state.owners[tab.id] ?? MAIN) === id);

export function useTabWindowState(browser: Browser, root: () => HTMLElement | null) {
  const [state, setState] = useState(empty);
  const latest = useRef({ browser, state, root }); latest.current = { browser, state, root };
  const floating = useRef<FloatingPointer>();
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    const dispose = () => {
      alive.current = false;
      floating.current?.cancel();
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

  return { state, setState, latest, alive, floating };
}
