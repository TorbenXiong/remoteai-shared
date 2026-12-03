export interface ScreenPoint { x: number; y: number }
export interface TabDrop { strip: HTMLElement; point: ScreenPoint; id: string }
export interface TabInsertion { id: string; after: boolean }
export interface WindowDropTarget { id: string; container: HTMLElement | null }
export function findWindowDrop(windows: WindowDropTarget[], source: string, point: ScreenPoint) {
  for (const { id, container } of windows) {
    const strip = container?.querySelector<HTMLElement>('.pm-browser-titlebar');
    if (id === source || !strip) continue;
    const hit = tabStripHit(strip, point);
    if (hit) return { id, strip, ...hit };
  }
}
export type FindTabDrop = (drop: TabDrop) => ReturnType<typeof findWindowDrop>;

// Window decorations differ between WebView2, browser popups and maximized windows. Use an actual
// pointer sample for the client origin, then follow the window if the user moves it between drags.
const offsets = new WeakMap<Window, ScreenPoint>();
export function rememberClientOrigin(view: Window, event: MouseEvent) {
  offsets.set(view, { x: event.screenX - event.clientX - view.screenX, y: event.screenY - event.clientY - view.screenY });
}

export function tabStripHit(strip: HTMLElement, point: ScreenPoint): { insertion?: TabInsertion } | undefined {
  const view = strip.ownerDocument.defaultView;
  if (!view || view.closed) return;
  const frame = Math.max(0, (view.outerWidth - view.innerWidth) / 2);
  const offset = offsets.get(view) ?? { x: frame, y: Math.max(0, view.outerHeight - view.innerHeight - frame) };
  const x = point.x - view.screenX - offset.x, y = point.y - view.screenY - offset.y;
  const rect = strip.getBoundingClientRect();
  if (!rect.width || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return;
  const tabs = [...strip.querySelectorAll<HTMLElement>('[data-overflow-tab]')];
  const before = tabs.find(tab => { const box = tab.getBoundingClientRect(); return x < box.x + box.width / 2; });
  const id = (before ?? tabs.at(-1))?.dataset.path;
  return { insertion: id ? { id, after: !before } : undefined };
}
