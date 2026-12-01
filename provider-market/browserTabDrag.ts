import { browserTabDragLayout } from './browserTabDragLayout';

export type ReorderBrowserTab = (id: string, targetId: string, after: boolean) => void;
export interface BrowserTabDragActions { reorder: ReorderBrowserTab; select: (id: string) => void }

const SCROLL_EDGE = 32;
const SCROLL_SPEED = 600;

/** Share one captured pointer with bookmark drops; only horizontal movement engages tab sorting. */
export function createBrowserTabDrag(element: HTMLElement, actions: BrowserTabDragActions, start: {
  x: number; y: number;
}) {
  const strip = element.closest<HTMLElement>('[role=tablist]');
  const source = element.closest<HTMLElement>('[data-overflow-tab]');
  if (!strip || !source?.dataset.path) return;
  const id = source.dataset.path;
  const layout = browserTabDragLayout(strip, source);
  const initialScroll = strip.scrollLeft;
  let point = start, frame = 0, previousTime = 0;
  let sorting = false, ended = false, inside = false;
  let destination: { id: string; after: boolean } | undefined;
  const render = () => {
    const bounds = strip.getBoundingClientRect();
    inside = point.y >= bounds.top && point.y <= bounds.bottom;
    const delta = point.x - start.x + strip.scrollLeft - initialScroll;
    destination = layout.preview(inside ? delta : 0);
  };
  const scroll = (time: number) => {
    if (ended) return;
    const bounds = strip.getBoundingClientRect();
    const direction = !inside ? 0 : point.x < bounds.left + SCROLL_EDGE ? -1
      : point.x > bounds.right - SCROLL_EDGE ? 1 : 0;
    if (previousTime && direction) {
      strip.scrollLeft += direction * SCROLL_SPEED * Math.min(time - previousTime, 32) / 1000;
      render();
    }
    previousTime = time;
    frame = requestAnimationFrame(scroll);
  };
  return {
    update(x: number, y: number) {
      if (ended) return;
      point = { x, y };
      if (!sorting && Math.abs(x - start.x) <= Math.abs(y - start.y)) return;
      if (!sorting) {
        sorting = true; actions.select(id);
        source.dataset.tabDragging = 'true'; strip.dataset.tabDragging = 'true';
      }
      render();
      if (!frame) frame = requestAnimationFrame(scroll);
    },
    finish(commit: boolean) {
      if (ended) return;
      ended = true; cancelAnimationFrame(frame);
      const target = commit && inside && source.isConnected ? destination : undefined;
      source.removeAttribute('data-tab-dragging'); strip.removeAttribute('data-tab-dragging');
      layout.finish(target);
      if (target) actions.reorder(id, target.id, target.after);
    },
  };
}
