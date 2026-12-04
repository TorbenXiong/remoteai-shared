import { useEffect, useRef } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isDesktopApp } from '../../platform/localBackend';
import type { ScreenPoint } from './geometry';
import type { BrowserPopup } from './popup';

/** Sample native client origins once per drag. Pointer moves only read the cached coordinates. */
export function useTabWindowOrigins(popups: BrowserPopup[]) {
  const origins = useRef<ReadonlyMap<string, ScreenPoint>>();
  const pending = useRef<Promise<ReadonlyMap<string, ScreenPoint>>>();
  useEffect(() => {
    if (!isDesktopApp || !popups.length) return;
    const windows = [{ id: '', view: window, nativeWindow: getCurrentWindow() }, ...popups];
    const refresh = () => {
      const query = Promise.all(windows.map(async ({ id, nativeWindow }) => {
        // A popup can be closed by the OS while its placement is being read.
        const origin = await nativeWindow?.innerPosition().catch(() => undefined);
        return origin && [id, origin] as const;
      })).then(entries => new Map(entries.filter(entry => entry !== undefined)));
      pending.current = query;
      void query.then(result => { if (pending.current === query) origins.current = result; });
    };
    const down = (event: PointerEvent) => {
      if (event.isPrimary && (event.target as Element | null)?.closest?.('[role=tab]')) refresh();
    };
    refresh();
    windows.forEach(({ view }) => view.addEventListener('pointerdown', down, true));
    return () => {
      windows.forEach(({ view }) => view.removeEventListener('pointerdown', down, true));
      pending.current = undefined;
      origins.current = undefined;
    };
  }, [popups]);
  return { origins, pending };
}
