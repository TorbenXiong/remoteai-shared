import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

const CLOSE_DELAY_MS = 200;
const GUTTER = 8;
const VIEWPORT_PADDING = 12;
const MIN_FLYOUT_WIDTH = 240;

interface Target { id: string; anchor: HTMLButtonElement; panel: HTMLElement; focus: boolean }

/** One shared submenu per running panel, with time to cross the gap in either direction. */
export function useAgentFlyout() {
  const [target, setTarget] = useState<Target>();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const cancel = useCallback(() => clearTimeout(timer.current), []);
  const close = useCallback(() => {
    cancel();
    setTarget(undefined);
  }, [cancel]);
  const leave = useCallback(() => {
    cancel();
    timer.current = setTimeout(close, CLOSE_DELAY_MS);
  }, [close, cancel]);
  const open = useCallback((id: string, anchor: HTMLButtonElement, focus = false) => {
    const panel = anchor.closest<HTMLElement>('[data-running-conversations]');
    if (!panel) return;
    cancel();
    setTarget({ id, anchor, panel, focus });
  }, [cancel]);
  useEffect(() => cancel, [cancel]);
  useLayoutEffect(() => {
    if (target && !target.anchor.isConnected) close();
  });
  useEffect(() => {
    if (!target) return;
    const { panel, anchor } = target;
    const outside = (event: Event) => {
      const node = event.target;
      const details = panel.querySelector('[data-agent-details]');
      if (node instanceof Node && !anchor.contains(node) && !details?.contains(node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' && event.key !== 'ArrowRight') return;
      if (event.key === 'ArrowRight' && !panel.contains(document.activeElement)) return;
      event.stopPropagation();
      event.preventDefault();
      if (panel.querySelector('[data-agent-details]')?.contains(document.activeElement)) anchor.focus();
      close();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [target, close]);
  return { target, open, leave, cancel, close };
}

export type AgentFlyout = ReturnType<typeof useAgentFlyout>;

/** Portal into the themed panel, outside both scroll viewports. Clamp the card to the window. */
export function useFlyoutPosition(ref: RefObject<HTMLElement>, target: Target, close: () => void) {
  useLayoutEffect(() => {
    const { panel, anchor, focus } = target;
    const card = ref.current;
    const list = anchor.closest<HTMLElement>('[data-running-conversations-list]');
    if (!card || !list) return;
    const position = () => {
      const bounds = panel.getBoundingClientRect();
      const row = anchor.getBoundingClientRect();
      const clip = list.getBoundingClientRect();
      if (!anchor.isConnected || row.bottom <= clip.top || row.top >= clip.bottom) return close();
      const available = Math.floor(bounds.left - GUTTER - VIEWPORT_PADDING);
      card.style.maxWidth = Math.max(MIN_FLYOUT_WIDTH, available) + 'px';
      const left = Math.max(VIEWPORT_PADDING - bounds.left, -card.offsetWidth - GUTTER);
      const center = row.top + row.height / 2;
      const bottomLimit = window.innerHeight - VIEWPORT_PADDING - card.offsetHeight;
      const top = Math.min(bottomLimit, Math.max(VIEWPORT_PADDING, bounds.top, center - card.offsetHeight / 2));
      card.style.left = (left - panel.clientLeft) + 'px';
      card.style.top = (top - bounds.top - panel.clientTop) + 'px';
    };
    position();
    if (focus) card.focus({ preventScroll: true });
    const observer = new ResizeObserver(position);
    [panel, list, card, anchor].forEach(node => observer.observe(node));
    list.addEventListener('scroll', position);
    window.addEventListener('resize', position);
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', position);
      window.removeEventListener('resize', position);
    };
  }, [target, close, ref]);
}
