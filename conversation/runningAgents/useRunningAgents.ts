import { useEffect, useMemo, useRef, useState } from 'react';
import { CONVERSATION_METRICS_REFRESH_MS } from '../../remote-chat/conversationMetrics';
import { groupAgents, type ReadRunningAgents, type RunningAgent } from './model';

interface Sample {
  read: ReadRunningAgents;
  agents: RunningAgent[];
  receivedAt: number;
  stale: boolean;
}

const MAX_BATCH = 100;
const empty = groupAgents([]);

async function readBatch(read: ReadRunningAgents, ids: string[]) {
  const agents: RunningAgent[] = [];
  for (let offset = 0; offset < ids.length; offset += MAX_BATCH) {
    const batch = ids.slice(offset, offset + MAX_BATCH);
    const result = await read(batch);
    agents.push(...result.filter(agent => batch.includes(agent.parentId)));
  }
  return agents;
}

/** One read for the panel, including off-screen parents. A slow host cannot queue another poll. */
export function useRunningAgents(read: ReadRunningAgents | undefined, ids: string[]) {
  const key = JSON.stringify([...new Set(ids)].sort());
  const [sample, setSample] = useState<Sample>();
  const pending = useRef<{ read: ReadRunningAgents; done: Promise<void> }>();
  useEffect(() => {
    if (!read || key === '[]') {
      setSample(undefined);
      return;
    }
    const threadIds: string[] = JSON.parse(key);
    let stopped = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const refresh = () => {
      if (stopped || pending.current?.read === read || document.hidden) return;
      const done = readBatch(read, threadIds).then(agents => {
        if (!stopped) setSample(agents.length ? { read, agents, receivedAt: Date.now(), stale: false } : undefined);
      }).catch(() => {
        if (!stopped) setSample(last => last?.read === read ? { ...last, stale: true } : undefined);
      }).finally(() => { if (pending.current?.done === done) pending.current = undefined; });
      pending.current = { read, done };
    };
    const schedule = () => {
      clearInterval(timer);
      if (document.hidden) return;
      if (pending.current?.read === read) void pending.current.done.then(refresh);
      else refresh();
      timer = setInterval(refresh, CONVERSATION_METRICS_REFRESH_MS);
    };
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [key, read]);
  return useMemo(() => {
    if (!sample || sample.read !== read) return { ...empty, receivedAt: 0, stale: false };
    const { receivedAt, stale } = sample;
    const current = new Set<string>(JSON.parse(key));
    return { ...groupAgents(sample.agents.filter(agent => current.has(agent.parentId))), receivedAt, stale };
  }, [sample, read, key]);
}
