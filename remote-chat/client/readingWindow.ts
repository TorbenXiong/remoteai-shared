import { HISTORY_CONTENT_CHARS, HISTORY_ENTRY_LIMIT, historyChars } from '../../chat/historyBudget';
import { groupConsecutiveActivities } from '../../conversation/activityGroups';
import type { HistoryPage } from '../historyPage';
import { residentHistory, residentPage } from './residentHistory';
import type { Thread, Turn } from './types';

export interface ReadingWindow {
  thread: Thread;
  page: HistoryPage;
  /** Only for rendering. Never send a combined window as a sync manifest. */
  display?: Thread;
}

const displayBudget = { entries: 2 * HISTORY_ENTRY_LIMIT, chars: HISTORY_CONTENT_CHARS };

function joinTurn(left: Turn, right: Turn) {
  // Older hosts did not flag a truncated end. Require an exact suffix/prefix match on both versions.
  if (!right.historyStartsMidTurn || left.id !== right.id) return;
  const start = left.items.findIndex(item => item.id === right.items[0]?.id);
  if (start <= 0) return;
  const overlap = left.items.slice(start);
  if (overlap.length >= right.items.length || overlap.some((item, i) => item.id !== right.items[i].id)) return;
  // A group of hundreds of tools takes just one line. Plain message lists already have ample overlap.
  if (!groupConsecutiveActivities(overlap).some(row => row.items.length > 1)) return;
  const items = [...left.items.slice(0, start), ...right.items];
  return { ...right, historyStartsMidTurn: left.historyStartsMidTurn, items };
}

/** Leave a full page of common rows on screen even when hundreds of tools fold into a few lines.
 * The display can span two pages of IDs. Sync, cache and content budgets stay bounded. */
export function readingWindow(earlier: ReadingWindow, later: ReadingWindow, direction: 'older' | 'newer') {
  const older = direction === 'older';
  const next = older ? earlier : later;
  const left = (earlier.display ?? earlier.thread).turns;
  const right = (later.display ?? later.thread).turns;
  if (!left?.length || !right?.length || earlier.thread.id !== later.thread.id) return next;
  const joined = joinTurn(left[left.length - 1], right[0]);
  if (!joined) return next;
  const combined = { ...later.thread, turns: [...left.slice(0, -1), joined, ...right.slice(1)] };
  const { thread: display, cut } = residentHistory(combined, older, displayBudget);
  if (historyChars(display) > HISTORY_CONTENT_CHARS) return next;
  const rows = display.turns!.reduce((count, turn) => count + groupConsecutiveActivities(turn.items).length, 0);
  if (rows > HISTORY_ENTRY_LIMIT) return next;
  if (older || !cut) return { ...earlier, display };
  const { thread } = residentHistory(display, true);
  return { thread, page: residentPage(thread, true), display };
}

/** Start a forward read at the right edge, even immediately after reversing direction. */
export function newerPage(view: ReadingWindow) {
  return view.display ? residentHistory(view.display).thread : view.thread;
}
