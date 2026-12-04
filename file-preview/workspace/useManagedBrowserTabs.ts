import { useContext, useEffect, useMemo, useRef } from 'react';
import type { ManagedBrowserTab } from '../../browser/automation';
import { BrowserClientContext } from './browserClient';
import { BrowserNavigationContext } from '../../browser/BrowserNavigationProvider';

export function useManagedBrowserTabs(options: {
  threadId: string | null; active: boolean; open: (tab: ManagedBrowserTab) => void; close: (id: string) => void;
}) {
  const client = useContext(BrowserClientContext);
  const navigation = useContext(BrowserNavigationContext);
  const navigationRef = useRef(navigation); navigationRef.current = navigation;
  const latest = useRef(options); latest.current = options;
  const known = useMemo(() => new Set<string>(), [client, options.threadId]);
  useEffect(() => {
    if (!options.threadId || (!options.active && !known.size)) return;
    let disposed = false;
    const closed = new Set<string>();
    const atDiscovery = new Set(known);
    const close = (id: string) => {
      closed.add(id); known.delete(id);
      latest.current.close(id); navigationRef.current?.browser.remove(id);
    };
    const open = (tab: ManagedBrowserTab, reveal = true) => {
      if (disposed || !latest.current.active || closed.has(tab.id) || tab.threadId !== options.threadId) return;
      known.add(tab.id);
      if (tab.destination === 'standalone' && navigationRef.current) navigationRef.current.openManaged(tab, client, reveal);
      else latest.current.open(tab);
    };
    const listener = client.subscribe(event => {
      if (event.type === 'opened') { atDiscovery.delete(event.tab.id); open(event.tab); }
      else if (event.type === 'closed' && !disposed && event.threadId === options.threadId) {
        close(event.tabId);
      }
    });
    const subscribed = listener.catch(error => console.debug('Browser preview subscription unavailable', error));
    const threadId = options.threadId;
    if (options.active) void subscribed.then(async () => {
      if (disposed) return;
      const { tabs } = await client.request({ threadId, command: { action: 'list' } });
      if (disposed || !tabs) return;
      const live = new Set(tabs.map(tab => tab.id));
      for (const id of atDiscovery) if (!live.has(id) && !closed.has(id)) close(id);
      tabs.forEach(tab => open(tab, false));
    }).catch(error => console.debug('Browser preview discovery unavailable', error));
    return () => { disposed = true; void listener.then(stop => stop()).catch(() => {}); };
  }, [client, options.threadId, options.active, known]);
}
