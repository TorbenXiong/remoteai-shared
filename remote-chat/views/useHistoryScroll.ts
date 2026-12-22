import { useCallback, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import type { ChatMessagesProps } from '../client/messageProps';
import { hasHistoryMessages, historyEndId } from '../historyPage';
import { isNearHistoryEnd, isNearHistoryStart, shouldFollowScroll, shouldShowScrollToBottom }
  from '../../chat/scrollPosition';
import { useScrollMovement } from '../../chat/useScrollMovement';
import { restoreVirtualScroll, useVirtualScroll } from '../../chat/virtualScroll';
import { useHistoryGestures, useShortHistoryFollow } from '../../chat/useHistoryGestures';
import { useNewerHistory } from '../../chat/useNewerHistory';
import { useHistoryContinuation } from '../../chat/useHistoryContinuation';
import { useCommittedCallback } from '../../chat/useCommittedCallback';
import { useReadingPosition } from './useReadingPosition';

const EDGE_TOLERANCE = 1;

export function useHistoryScroll(
  { thread, loading, loadingMore, hasMore, loadOlder, loadNewer, historyLoad, scrollPositions, showLatest,
    hasNewer = Boolean(showLatest), onHistoryScroll }: ChatMessagesProps,
) {
  const list = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [showBottom, setShowBottom] = useState(false);
  const fetching = useRef(false);
  const bottomRequest = useRef<string>();
  const movement = useScrollMovement(list, following);
  useVirtualScroll({ viewport: list, following, movement, scope: thread?.id });
  const { positions, scope, remember, restore } = useReadingPosition(list, scrollPositions);
  const updateScrollButton = useCallback(() => {
    const node = list.current;
    if (node) setShowBottom(shouldShowScrollToBottom({
      contentHeight: node.scrollHeight, viewportHeight: node.clientHeight, offset: node.scrollTop,
    }));
  }, []);
  useLayoutEffect(() => {
    scope.current = thread?.id;
    bottomRequest.current = undefined;
    following.current = !positions.get(scope.current);
    fetching.current = false;
    const node = list.current;
    if (node && !restore()) node.scrollTop = node.scrollHeight;
    movement.remember(node);
    updateScrollButton();
  }, [thread?.id, positions, scope, restore, movement, updateScrollButton]);
  const more = () => {
    if (!hasMore || loading || loadingMore || fetching.current || !loadOlder || !list.current) return;
    bottomRequest.current = undefined;
    continueHistory();
    following.current = false;
    remember();
    fetching.current = true;
    const current = scope.current;
    void loadOlder().finally(() => { if (scope.current === current) fetching.current = false; });
  };
  const hasMessages = hasNewer && hasHistoryMessages(thread?.turns);
  const continueHistory = useHistoryContinuation({
    threadId: thread?.id, result: historyLoad, hasMore: hasMore && !hasMessages,
    loading: Boolean(loading || loadingMore), loadOlder: more,
    nearTop: () => Boolean(list.current && isNearHistoryStart({
      offset: list.current.scrollTop, viewportHeight: list.current.clientHeight,
      contentHeight: list.current.scrollHeight,
    })),
  });
  const pause = () => {
    following.current = false;
    remember();
  };
  const nearEnd = () => Boolean(list.current && isNearHistoryEnd({ contentHeight: list.current.scrollHeight,
    offset: list.current.scrollTop, viewportHeight: list.current.clientHeight }));
  const newer = useNewerHistory({
    threadId: thread?.id, latestItemId: hasNewer ? historyEndId(thread?.turns) : undefined, hasMessages,
    loading: Boolean(loading || loadingMore), nearEnd, pause,
    loadNewer: hasNewer && loadNewer ? () => {
      const node = list.current;
      const bottom = node && node.scrollHeight - node.clientHeight - node.scrollTop <= EDGE_TOLERANCE;
      bottomRequest.current = bottom ? historyEndId(thread?.turns) : undefined;
      return loadNewer(positions.get(scope.current)?.messageId, Boolean(bottom));
    } : undefined,
  });
  const gestures = useHistoryGestures({
    atTop: () => Boolean(list.current && list.current.scrollTop <= EDGE_TOLERANCE),
    atBottom: () => hasNewer && nearEnd(), older: more, newer: newer.request,
    onUp: () => { newer.cancel(); pause(); },
  });
  useShortHistoryFollow(list, thread?.id, hasNewer, () => {
    if (following.current) return;
    following.current = true;
    positions.forget(scope.current);
    showLatest?.();
  });
  useLayoutEffect(() => {
    if (hasNewer || !bottomRequest.current) return;
    const end = bottomRequest.current;
    bottomRequest.current = undefined;
    if (end !== historyEndId(thread?.turns)) return;
    // Removing the overlap can clamp the scroll offset even though the same final row is still visible.
    following.current = true;
    positions.forget(scope.current);
    movement.remember(list.current);
  }, [hasNewer, thread, positions, scope, movement]);
  const onScroll = useCommittedCallback(() => {
    const node = list.current;
    if (!node?.clientHeight) return;
    const offsetChange = movement.read(node);
    // Layout and resize effects already remember their restored position before the scroll event arrives.
    if (offsetChange === 0) return;
    onHistoryScroll?.(offsetChange);
    const paused = !following.current;
    following.current = !hasNewer && shouldFollowScroll({ contentHeight: node.scrollHeight,
      viewportHeight: node.clientHeight, offset: node.scrollTop, movement: offsetChange });
    if (following.current) {
      positions.forget(scope.current);
      if (paused || loadingMore) showLatest?.();
    } else remember();
    updateScrollButton();
    if (offsetChange > 0) newer.request();
    else {
      bottomRequest.current = undefined;
      newer.cancel();
      if (isNearHistoryStart({ offset: node.scrollTop, viewportHeight: node.clientHeight,
        contentHeight: node.scrollHeight })) more();
    }
  });
  const follow = useCallback(() => {
    const node = list.current;
    if (!node?.clientHeight) return;
    // Lazy measurement or a history response can arrive before a pending reader scroll event.
    onScroll();
    if (following.current || !restore()) {
      following.current = true;
      node.scrollTop = node.scrollHeight;
    }
    movement.remember(node);
    updateScrollButton();
  }, [movement, onScroll, restore, updateScrollButton]);
  const firstItem = thread?.turns?.[0]?.items[0]?.id;
  useLayoutEffect(follow, [follow, firstItem, loading, loadingMore]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(follow);
    if (body.current) observer.observe(body.current, { box: 'border-box' });
    if (list.current) observer.observe(list.current);
    return () => observer.disconnect();
  }, [follow]);
  const toBottom = () => {
    newer.cancel();
    positions.forget(scope.current);
    following.current = true;
    setShowBottom(false);
    const node = list.current;
    if (!node) return;
    restoreVirtualScroll({ root: node, bottom: true, top: 0, offset: node.scrollTop });
  };
  const onDisclosureClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element) || !event.target.closest('summary, [aria-expanded]')) return;
    following.current = false;
    remember();
  };
  return { list, content, body, following, restoreReading: restore,
    onScroll, more, showBottom, toBottom, onDisclosureClick, ...gestures };
}
