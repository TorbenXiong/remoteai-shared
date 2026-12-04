import { randomUUID } from '../../crypto/randomUUID';
import { Window as NativeWindow } from '@tauri-apps/api/window';
import { isDesktopApp } from '../../platform/localBackend';
import { preparePopupDocument } from '../overlays/popupDocument';
import { rememberClientOrigin, type TabDrop } from './geometry';
import { popupOrigin, positionBrowserPopup } from './placement';

export interface BrowserPopup {
  id: string; view: Window; container: HTMLElement; nativeWindow?: NativeWindow; dispose: () => void;
}

// This document has no native bridge. Its opener forwards titlebar gestures to this window only.
function bindWindowDrag(view: Window, target: NativeWindow) {
  const down = (event: MouseEvent) => {
    const element = event.target as Element | null;
    if (event.button !== 0 || !element?.hasAttribute?.('data-tauri-drag-region')) return;
    event.preventDefault();
    const action = event.detail === 2 ? target.toggleMaximize() : target.startDragging();
    void action.catch(error => console.debug('Browser titlebar action unavailable', error));
  };
  view.addEventListener('mousedown', down);
  return () => view.removeEventListener('mousedown', down);
}

export async function openBrowserPopup(drop: TabDrop, title: string, source?: BrowserPopup): Promise<BrowserPopup> {
  const id = randomUUID();
  const url = `about:blank#browser-tabs-${id}`;
  const width = Math.min(1050, Math.round(window.innerWidth * 0.85)), height = Math.min(760, window.innerHeight);
  const { x, y } = popupOrigin(drop);
  const opener = isDesktopApp ? window : source?.view ?? window;
  const view = opener.open(url, '_blank', `popup,width=${width},height=${height},left=${x},top=${y}`);
  if (!view) throw new Error('Browser window unavailable');
  const label = `browser-tabs-${id}`;
  let nativeWindow: NativeWindow | null = null;
  let disposed = false;
  const close = () => {
    if (disposed) return;
    disposed = true;
    if (isDesktopApp) {
      // WebView2's window.close() can release the renderer while leaving the Tauri window open.
      const closing = nativeWindow?.close() ?? NativeWindow.getByLabel(label).then(target => target?.close());
      void closing.catch(error => console.error('Browser window close failed', error));
    } else if (!view.closed) {
      view.close();
    }
  };
  try {
    const deadline = performance.now() + 8000;
    while (view.location.href !== url || view.document.readyState !== 'complete') {
      if (view.closed || performance.now() >= deadline) throw new Error('Browser window unavailable');
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    if (isDesktopApp) nativeWindow = await NativeWindow.getByLabel(label);
    if (isDesktopApp && !nativeWindow) throw new Error('Browser window unavailable');
    // The window.open features can lose negative origins or constrain a new popup to the opener's screen.
    if (nativeWindow) await positionBrowserPopup({ id, view, nativeWindow }, drop, source);
    const stopDrag = nativeWindow && bindWindowDrag(view, nativeWindow);
    const stopStyles = preparePopupDocument(view);
    view.document.title = title;
    view.document.documentElement.dataset.browserWindow = id;
    const track = (event: MouseEvent) => rememberClientOrigin(view, event);
    view.addEventListener('pointermove', track, true);
    const container = view.document.createElement('div');
    container.setAttribute('role', 'main');
    container.className = 'browser-detached-window';
    container.style.fontFamily = getComputedStyle(document.body).fontFamily;
    view.document.body.append(container);
    return { id, view, container, nativeWindow: nativeWindow ?? undefined, dispose() {
      stopDrag?.(); stopStyles(); view.removeEventListener('pointermove', track, true);
      close();
    } };
  } catch (error) { close(); throw error; }
}
