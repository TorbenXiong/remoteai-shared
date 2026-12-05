import { findWindowDrop, type TabDrop, type WindowDropTarget, type ScreenPoint } from './geometry';
import type { FloatingPointer } from './floatingPointer';
import type { BrowserPopup } from './popup';
import { positionBrowserPopup } from './placement';

interface Geometry {
  windows: WindowDropTarget[];
  source?: BrowserPopup;
  positions: Map<string, ScreenPoint>;
  anchor?: { origin: ScreenPoint; scale: number };
}

/** WebView2 client coordinates use the sender's DPI, even when the pointer is on another monitor. */
async function pointerDrop(pointer: FloatingPointer, popup: BrowserPopup, geometry: Geometry): Promise<TabDrop> {
  const drop = pointer.latest;
  const { view, client, scale } = pointer.sample;
  if (!geometry.anchor) return drop;
  const sender = geometry.windows.find(entry => entry.container?.ownerDocument.defaultView === view);
  const origin = view === popup.view ? await popup.nativeWindow?.innerPosition().catch(() => undefined)
    : geometry.positions.get(sender?.id ?? '');
  return origin ? { ...drop, physical: { x: origin.x + client.x * scale, y: origin.y + client.y * scale } } : drop;
}

/** Coalesce moves while native placement is in flight and flush the release before docking or closing. */
export function floatingPlacement(pointer: FloatingPointer, popup: BrowserPopup, geometry: Geometry) {
  const targets = geometry.windows.filter(entry => entry.id !== popup.id);
  const hit = (drop: TabDrop) => findWindowDrop(targets, geometry.source?.id ?? '', drop, geometry.positions);
  let marker: HTMLElement | null = null;
  const clear = () => marker?.removeAttribute('data-tab-insert');
  const place = async (drop: TabDrop) => {
    const target = hit(drop);
    clear();
    const insertion = target?.insertion;
    marker = insertion ? target.strip.querySelector(`[data-path="${CSS.escape(insertion.id)}"]`) : null;
    if (marker && insertion) marker.dataset.tabInsert = insertion.after ? 'after' : 'before';
    await positionBrowserPopup(popup, drop, geometry.source, geometry.anchor);
  };
  let pending: Promise<void> | undefined;
  let next: Promise<TabDrop> | undefined;
  const drain = async () => {
    try {
      while (next) {
        const sample = next;
        next = undefined;
        await place(await sample);
      }
    } finally { pending = undefined; }
  };
  const update = (sample: Promise<TabDrop>) => {
    next = sample;
    return pending ??= drain();
  };
  const move = () => { void update(pointerDrop(pointer, popup, geometry)).catch(pointer.cancel); };
  return { move, clear, async finish(commit: boolean) {
    if (!commit) { next = undefined; await pending?.catch(() => {}); return; }
    const last = pointerDrop(pointer, popup, geometry);
    await update(last);
    return hit(await last);
  } };
}
