import { useLayoutEffect, useRef, type RefObject, type TouchEvent, type WheelEvent } from 'react';
import { canScrollWithin } from './canScrollWithin';
import { useHistoryPull } from './useHistoryPull';

interface Options {
  atTop: () => boolean;
  atBottom: () => boolean;
  older: () => void;
  newer: () => void;
  onUp?: () => void;
}

/** When the last page fits, no subsequent scroll event can re-enable following. */
export function useShortHistoryFollow(viewport: RefObject<HTMLElement>, threadId: string | null | undefined,
  hasNewer: boolean, resume: () => void) {
  const previous = useRef({ threadId, hasNewer });
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = { threadId, hasNewer };
    if (!before.hasNewer || hasNewer || before.threadId !== threadId) return;
    const node = viewport.current;
    if (node?.clientHeight && node.scrollHeight <= node.clientHeight + 1) resume();
  }, [viewport, threadId, hasNewer, resume]);
}

function touchPoint(event: TouchEvent<HTMLDivElement>, direction: number) {
  const touch = event.touches.length === 1 ? event.touches[0] : undefined;
  return touch && !event.defaultPrevented && !canScrollWithin(event.target, event.currentTarget, direction)
    ? { x: touch.pageX, y: touch.pageY } : undefined;
}

/** At a physical edge (including a short list) wheel and touch input may never produce a scroll event. */
export function useHistoryGestures({ atTop, atBottom, older, newer, onUp }: Options) {
  const top = useHistoryPull(atTop, older);
  const bottom = useHistoryPull(atBottom, newer, 'up');
  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    top.begin(touchPoint(event, -1));
    bottom.begin(touchPoint(event, 1));
  };
  const onTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    top.move(touchPoint(event, -1));
    bottom.move(touchPoint(event, 1));
  };
  const clear = () => { top.clear(); bottom.clear(); };
  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (event.deltaY === 0 || event.ctrlKey || event.defaultPrevented
      || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (canScrollWithin(event.target, event.currentTarget, event.deltaY)) return;
    if (event.deltaY > 0) {
      if (atBottom()) newer();
      return;
    }
    onUp?.();
    if (atTop()) older();
  };
  return { onWheel, onTouchStart, onTouchMove, onTouchEnd: clear, onTouchCancel: clear };
}
