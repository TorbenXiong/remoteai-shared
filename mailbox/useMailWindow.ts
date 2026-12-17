import { useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { useCommittedCallback } from '../chat/useCommittedCallback';
import type { LocatedMailSummary } from './client';
import { MailListLayout, sameWindow, type MailScrollPosition } from './mailListLayout';
import type { MailboxState } from './useMailbox';
import { useMailPagination } from './useMailPagination';

type Positions = Map<string, MailScrollPosition>;
const memories = new WeakMap<MailboxState['more'], Positions>();
const MAX_POSITIONS = 24;
const INITIAL_VIEWPORT = 800;

/** Bound in-memory anchors to this authenticated store, including while composing or navigating away. */
function positionsFor(mail: MailboxState) {
  const positions = memories.get(mail.more) ?? new Map<string, MailScrollPosition>();
  memories.set(mail.more, positions);
  return positions;
}

function measure(layout: MailListLayout, list: HTMLElement, rows: LocatedMailSummary[], nodes: HTMLElement[]) {
  const style = getComputedStyle(list);
  const geometry = [list.clientWidth, style.font, style.getPropertyValue('--app-font-scale')].join('/');
  layout.measure(rows, geometry, nodes.map(node => ({
    index: Number(node.dataset.mailIndex), height: node.getBoundingClientRect().height,
  })));
}

function focusRow(list: HTMLElement, index: number) {
  list.querySelector<HTMLButtonElement>(`[data-mail-index="${index}"] button`)?.focus({ preventScroll: true });
}

function useViewportChanges(
  list: RefObject<HTMLDivElement>, content: RefObject<HTMLDivElement>, update: () => void,
) {
  useLayoutEffect(() => {
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    if (list.current) observer?.observe(list.current);
    if (content.current) observer?.observe(content.current, { box: 'border-box' });
    document.addEventListener('visibilitychange', update);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [list, content, update]);
}

export function useMailWindow(mail: MailboxState, scope: string, reading: boolean,
  read: (item: LocatedMailSummary) => void) {
  const list = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const { more, check, pace } = useMailPagination(mail, list, content);
  const { messages, setVisibleRange } = mail;
  const [layout] = useState(() => new MailListLayout(messages));
  const [positions] = useState(() => positionsFor(mail));
  const position = useRef(positions.get(scope));
  const origin = useRef<{ key: string; position?: MailScrollPosition } | undefined>(
    reading && mail.message ? { key: mail.message.key, position: position.current } : undefined);
  const wasReading = useRef(reading);
  const focus = useRef<string>();
  const reveal = useRef<string>();
  const correctedTop = useRef<number>();
  const observedTop = useRef<number>();
  const range = useRef<{ first: number; end: number; messages: LocatedMailSummary[] }>();
  const [frame, setFrame] = useState(() => layout.window(layout.offset(position.current), INITIAL_VIEWPORT));
  const waiting = !messages.length && mail.busy;
  const open = useCommittedCallback((item: LocatedMailSummary) => {
    origin.current = { key: item.key, position: layout.position(list.current?.scrollTop ?? 0) };
    read(item);
  });
  const report = useCommittedCallback((first: number, end: number) => {
    const last = range.current;
    if (last && first === last.first && end === last.end && messages === last.messages) return;
    range.current = { first, end, messages };
    setVisibleRange(first, end);
  });
  const remember = useCommittedCallback((top: number, height: number) => {
    observedTop.current = top;
    position.current = layout.position(top);
    positions.delete(scope);
    if (position.current) positions.set(scope, position.current);
    if (positions.size > MAX_POSITIONS) positions.delete(positions.keys().next().value!);
    const { first, end } = layout.visible(top, height);
    report(first, end);
  });
  const restore = useCommittedCallback((node: HTMLDivElement) => {
    const anchor = layout.offset(position.current);
    // Opening a side-by-side reader can make rows taller. Keep its selection visible without taking focus.
    const key = focus.current ?? reveal.current;
    const index = key ? messages.findIndex(item => item.key === key) : -1;
    const top = index < 0 ? anchor
      : Math.min(layout.rowTop(index), Math.max(layout.rowTop(index + 1) - node.clientHeight, anchor));
    const next = layout.window(top, node.clientHeight);
    if (!sameWindow(next, frame)) {
      setFrame(next);
      return;
    }
    if (Math.abs(node.scrollTop - top) > 1) {
      node.scrollTop = top;
      correctedTop.current = node.scrollTop;
      pace.reset();
    }
    remember(node.scrollTop, node.clientHeight);
    reveal.current = undefined;
    if (focus.current) {
      focusRow(node, index < 0 ? position.current?.index ?? 0 : index);
      focus.current = undefined;
    }
  });
  const refresh = useCommittedCallback(() => {
    const node = list.current;
    if (!node?.clientHeight || !content.current || waiting || document.visibilityState === 'hidden') {
      observedTop.current = undefined;
      report(0, 0);
      pace.reset();
      return;
    }
    // A scroll can reach the compositor before the DOM scroll event or a pending row measurement.
    // Never undo that movement by restoring an anchor from the preceding frame.
    if (observedTop.current !== undefined && observedTop.current !== node.scrollTop) {
      observedTop.current = node.scrollTop;
      position.current = layout.position(node.scrollTop);
    }
    const nodes = Array.from(content.current.querySelectorAll<HTMLElement>('[data-mail-index]'));
    measure(layout, node, messages, nodes);
    restore(node);
  });
  useLayoutEffect(() => {
    if (reading && !wasReading.current) reveal.current = origin.current?.key;
    if (!reading && wasReading.current && origin.current) {
      observedTop.current = undefined;
      position.current = origin.current.position;
      focus.current = origin.current.key;
      origin.current = undefined;
    }
    wasReading.current = reading;
    refresh();
  }, [messages, frame, reading, waiting, refresh]);
  const onResize = useCommittedCallback(() => { refresh(); check(); });
  useViewportChanges(list, content, onResize);
  useLayoutEffect(() => () => {
    range.current = undefined;
    setVisibleRange(0, 0);
  }, [setVisibleRange]);

  const onScroll = useCommittedCallback(() => {
    const node = list.current;
    if (!node?.clientHeight || document.visibilityState === 'hidden' || waiting) return;
    const { scrollTop, clientHeight } = node;
    const corrected = correctedTop.current === scrollTop;
    correctedTop.current = undefined;
    const next = layout.window(scrollTop, clientHeight);
    if (!sameWindow(frame, next)) setFrame(next);
    remember(scrollTop, clientHeight);
    check(!corrected);
  });
  const onKeyDown = useCommittedCallback((event: KeyboardEvent<HTMLDivElement>) => {
    const node = list.current;
    if (!node || event.ctrlKey || event.altKey || event.metaKey || !(event.target instanceof HTMLButtonElement)) return;
    const index = Number(event.target.parentElement?.dataset.mailIndex);
    if (!Number.isInteger(index)) return;
    const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: messages.length - 1 }[event.key];
    if (target == null || !messages[target]) return;
    event.preventDefault();
    focus.current = messages[target].key;
    observedTop.current = undefined;
    position.current = layout.position(node.scrollTop);
    restore(node);
    check(true);
  });
  return { list, content, frame, layout, onScroll, onKeyDown, more, open };
}
