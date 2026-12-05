import type { TabDrop } from './geometry';

export type FloatingPointer = ReturnType<typeof floatingPointer>;

/** Capture on the document so transferring the tab's React subtree cannot end the gesture. */
export function floatingPointer(initial: TabDrop, pointer: PointerEvent, views: Window[]) {
  const capture = initial.strip.ownerDocument.documentElement;
  const listeners = new AbortController();
  let latest = initial;
  const source: Window = capture.ownerDocument.defaultView!;
  let sample = { view: source, client: initial.client, scale: source.devicePixelRatio };
  let ended = false;
  let render = () => {};
  let resolve!: (commit: boolean) => void;
  const released = new Promise<boolean>(done => { resolve = done; });
  const end = (commit: boolean) => {
    if (ended) return;
    ended = true;
    listeners.abort();
    if (capture.hasPointerCapture(pointer.pointerId)) capture.releasePointerCapture(pointer.pointerId);
    resolve(commit);
  };
  const read = (event: PointerEvent) => {
    const view = event.currentTarget as Window;
    sample = { view, client: { x: event.clientX, y: event.clientY }, scale: view.devicePixelRatio };
    const point = { x: event.screenX, y: event.screenY };
    latest = { ...initial, point, client: {
      x: initial.client.x + point.x - initial.point.x,
      y: initial.client.y + point.y - initial.point.y,
    } };
  };
  const move = (event: PointerEvent) => {
    // A newly shown WebView can emit a hover at the system cursor, independently of the captured press.
    if (event.pointerId !== pointer.pointerId || !(event.buttons & 1)) return;
    read(event);
    render();
  };
  const up = (event: PointerEvent) => {
    if (event.pointerId === pointer.pointerId && event.button === 0) { read(event); end(true); }
  };
  const watch = (view: Window) => {
    const options = { capture: true, signal: listeners.signal };
    view.addEventListener('pointermove', move, options);
    view.addEventListener('pointerup', up, options);
    view.addEventListener('pointerdown', () => end(false), options);
    view.addEventListener('pointercancel', event => {
      if (event.pointerId === pointer.pointerId) end(false);
    }, options);
    view.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); end(false); }
    }, options);
    view.addEventListener('pagehide', () => end(false), options);
  };
  capture.setPointerCapture(pointer.pointerId);
  views.forEach(watch);
  return { watch, released, cancel: () => end(false), get latest() { return latest; },
    get sample() { return sample; }, get ended() { return ended; }, onMove(callback: () => void) { render = callback; } };
}
