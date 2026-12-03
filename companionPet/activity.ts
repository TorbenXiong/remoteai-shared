import type { CompanionPetItem, CompanionPetStatus } from './types';

const PRIORITY: Record<CompanionPetStatus, number> = { waiting: 0, error: 1, completed: 2, running: 3 };

export function petActivity(items: readonly CompanionPetItem[]) {
  const ordered = [...items].sort((left, right) => PRIORITY[left.status] - PRIORITY[right.status]
    || (right.updatedAt ?? 0) - (left.updatedAt ?? 0));
  const waiting = ordered.filter(item => item.status === 'waiting');
  const targets = waiting.length === 1 ? waiting : ordered;
  const status = ordered.length ? ordered[0].status : 'idle';
  return { status, waiting: waiting.length, targets } as const;
}
