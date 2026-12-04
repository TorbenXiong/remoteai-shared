import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { TabDrop } from './geometry';
import type { BrowserPopup } from './popup';

export const popupOrigin = ({ point, grab }: TabDrop) => ({
  x: Math.round(point.x - grab.x),
  y: Math.round(point.y - grab.y),
});

type PopupWindow = Pick<BrowserPopup, 'id' | 'view' | 'nativeWindow'>;

export async function positionBrowserPopup(popup: PopupWindow, drop: TabDrop, source?: BrowserPopup) {
  if (!popup.nativeWindow) {
    const origin = popupOrigin(drop);
    popup.view.moveTo(origin.x, origin.y);
    return;
  }
  // Client coordinates use the source WebView's scale, even when its captured pointer is on another monitor.
  const sourceWindow = source?.nativeWindow ?? getCurrentWindow();
  const [origin, windowScale] = await Promise.all([sourceWindow.innerPosition(), popup.nativeWindow.scaleFactor()]);
  const sourceScale = (source?.view ?? window).devicePixelRatio;
  const x = origin.x + drop.client.x * sourceScale;
  const y = origin.y + drop.client.y * sourceScale;
  const move = (scale: number) => invoke('browser_position_tab_window', { windowId: popup.id,
    position: { x: Math.round(x / scale - drop.grab.x), y: Math.round(y / scale - drop.grab.y) } });
  await move(windowScale);
  // A window straddling two monitors can acquire a different scale from the one under the pointer.
  const finalScale = await popup.nativeWindow.scaleFactor();
  if (finalScale !== windowScale) await move(finalScale);
}
