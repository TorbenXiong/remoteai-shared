import { randomUUID } from '../../crypto/randomUUID';
import { invoke } from '@tauri-apps/api/core';
import { isDesktopApp } from '../../platform/localBackend';
import { preparePopupDocument } from '../overlays/popupDocument';
import { rememberClientOrigin, type ScreenPoint } from './geometry';

export interface BrowserPopup { id: string; view: Window; container: HTMLElement; dispose: () => void }

const position = (point: ScreenPoint) => ({ x: Math.round(point.x - 80), y: Math.round(point.y - 16) });

export async function positionBrowserPopup(popup: BrowserPopup, point: ScreenPoint) {
  const origin = position(point);
  if (isDesktopApp) await invoke('browser_position_tab_window', { windowId: popup.id, position: origin });
  else popup.view.moveTo(origin.x, origin.y);
}

export async function openBrowserPopup(point: ScreenPoint, title: string, source: Window): Promise<BrowserPopup> {
  const id = randomUUID();
  const url = `about:blank#browser-tabs-${id}`;
  const width = Math.min(1050, Math.round(window.innerWidth * 0.85)), height = Math.min(760, window.innerHeight);
  const { x, y } = position(point);
  const opener = isDesktopApp ? window : source;
  const view = opener.open(url, '_blank', `popup,width=${width},height=${height},left=${x},top=${y}`);
  if (!view) throw new Error('Browser window unavailable');
  try {
    const deadline = performance.now() + 8000;
    while (view.location.href !== url || view.document.readyState !== 'complete') {
      if (view.closed || performance.now() >= deadline) throw new Error('Browser window unavailable');
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    const stopStyles = preparePopupDocument(view);
    view.document.title = title;
    view.document.documentElement.dataset.browserWindow = id;
    const track = (event: MouseEvent) => rememberClientOrigin(view, event);
    view.addEventListener('pointermove', track, true);
    const container = view.document.createElement('main');
    container.className = 'browser-detached-window';
    container.style.fontFamily = getComputedStyle(document.body).fontFamily;
    view.document.body.append(container);
    return { id, view, container, dispose() {
      stopStyles(); view.removeEventListener('pointermove', track, true);
      if (!view.closed) view.close();
    } };
  } catch (error) { view.close(); throw error; }
}
