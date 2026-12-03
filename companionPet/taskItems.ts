import { pendingAsyncQuestions } from '../conversation/asyncQuestionState';
import { localRunningConversations, remoteRunningConversations } from '../conversation/runningConversationEntries';
import type { GuiEvent, GuiState, Thread, Turn } from '../conversation/types';
import { uiText } from '../localization/uiText';
import type { ChatState } from '../remote-chat/client/types';
import type { SidebarSnapshot } from '../remote-chat/sidebar';
import type { CompanionPetItem } from './types';

interface TaskSources {
  threads: Map<string, Thread>;
  turns: Map<string, Turn[]>;
  sidebar: SidebarSnapshot;
  approvals: GuiEvent[];
  running: Set<string>;
  selected?: string | null;
}

function taskItems({ threads, turns, sidebar, approvals, running, selected }: TaskSources): CompanionPetItem[] {
  const waiting = new Set(approvals.map(event => event.params.threadId).filter((id): id is string => !!id));
  for (const [id, history] of turns) {
    if (pendingAsyncQuestions({ turns: history }).length) waiting.add(id);
  }
  const unread = Object.keys(sidebar.readState).filter(id => sidebar.readState[id].unread);
  const selectedReceipt = selected && sidebar.readState[selected];
  const selectedCompleted = selected && turns.get(selected)?.at(-1)?.status === 'completed';
  const seen = selected && (selectedCompleted || selectedReceipt && !selectedReceipt.failed) ? [selected] : [];
  return [...new Set([...waiting, ...running, ...unread, ...seen])].flatMap(id => {
    const thread = threads.get(id);
    const summary = sidebar.threads[id];
    if (!thread && !summary && !waiting.has(id)) return [];
    const receipt = sidebar.readState[id];
    const last = turns.get(id)?.at(-1);
    const failed = receipt?.failed === true || (last?.status === 'failed' && receipt?.turnId === last.id);
    const status = waiting.has(id) ? 'waiting' : running.has(id) ? 'running' : failed ? 'error' : 'completed';
    const completedTurn = last?.status === 'completed' && (!receipt || receipt.turnId.startsWith('refresh:'))
      ? last.id : receipt?.turnId;
    return [{ id, title: thread?.name || summary?.title || thread?.preview || uiText('client.chat.newChat'),
      status, updatedAt: thread?.updatedAt,
      ...(status === 'completed' && completedTurn && { completedTurn }),
      ...(status === 'completed' && !receipt?.unread && { replyOnly: true }) }];
  });
}

export function localTaskItems(state: GuiState, sidebar: SidebarSnapshot): CompanionPetItem[] {
  const threads = new Map(state.threads.map(thread => [thread.id, thread]));
  const turns = new Map<string, Turn[]>();
  for (const value of Object.values(state.conversations)) {
    threads.set(value.thread.id, value.thread);
    turns.set(value.thread.id, value.turns);
  }
  const running = new Set(localRunningConversations(state, sidebar).map(entry => entry.id));
  return taskItems({ threads, turns, sidebar: { ...sidebar, readState: state.threadReadState },
    approvals: state.approvals, running, selected: state.archived ? null : state.selected });
}

export function remoteTaskItems(state: ChatState): CompanionPetItem[] {
  if (!state.ready) return [];
  const threads = new Map(state.threads.map(thread => [thread.id, thread]));
  if (state.selected) threads.set(state.selected.id, state.selected);
  const turns = new Map<string, Turn[]>();
  for (const thread of threads.values()) {
    if (thread.turns) turns.set(thread.id, thread.turns);
  }
  return taskItems({ threads, turns, sidebar: state.sidebar, approvals: state.approvals,
    running: new Set(remoteRunningConversations(state).map(entry => entry.id)),
    selected: state.selectedArchived ? null : state.selected?.id });
}

const selectedCompletions = new WeakMap<object, CompanionPetItem>();

/** Inactive computers release turn bodies while retaining their selected conversation metadata. */
export function connectedPetTasks(controller: object, state: ChatState) {
  const items = remoteTaskItems(state);
  const thread = state.selected;
  const current = items.find(item => item.id === thread?.id);
  const previous = selectedCompletions.get(controller);
  if (state.ready && !state.selectedArchived && current?.status === 'completed' && current.completedTurn) {
    selectedCompletions.set(controller, current);
  } else if (!current && state.ready && !state.selectedArchived && thread && !thread.turns && previous
    && previous.id === thread.id && previous.updatedAt === thread.updatedAt && thread.status?.type !== 'active'
    && !state.goals?.[thread.id] && !state.queue.threads[thread.id]?.length) {
    items.push({ ...previous, replyOnly: true });
  } else {
    selectedCompletions.delete(controller);
  }
  return items;
}
