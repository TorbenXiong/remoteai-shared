import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Tooltip } from 'antd';
import { ChevronDown, CircleAlert, CircleCheck, CirclePause, CircleX, Clock3, Coins, FileCode2,
  Gauge, Hourglass, Network, Timer, Wrench } from 'lucide-react';
import { uiText, guiLocale } from '../../localization/uiText';
import { formatConversationTps, formatConversationTtft } from '../../remote-chat/conversationMetrics';
import { SECOND_MS } from '../turnTiming';
import { agentDuration, agentMeanTps, agentModel, agentName, agentProgress, agentTokens, isActive,
  statusText, type AgentStatus, type RunningAgent } from './model';
import { useFlyoutPosition, type AgentFlyout } from './useAgentFlyout';
import styles from './runningAgents.module.less';

interface GroupProps {
  agents: RunningAgent[];
  receivedAt: number;
  stale: boolean;
  flyout: AgentFlyout;
}

export function RunningAgentGroup({ agents, receivedAt, stale, flyout }: GroupProps) {
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(Date.now);
  const group = useRef<HTMLDivElement>(null);
  const listId = useId();
  const mean = stale ? null : agentMeanTps(agents);
  const ticking = expanded && !stale && agents.some(agent => isActive(agent.status));
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), SECOND_MS);
    return () => clearInterval(timer);
  }, [ticking]);
  useLayoutEffect(() => {
    const root = group.current;
    const list = root?.closest<HTMLElement>('[data-running-conversations-list]');
    if (!expanded || !list || !root) return;
    const rect = root.getBoundingClientRect();
    const clip = list.getBoundingClientRect();
    const delta = Math.min(rect.bottom - clip.bottom, rect.top - clip.top);
    if (delta > 0) list.scrollTop += delta;
  }, [expanded]);
  return <div ref={group} className={styles.group} data-agent-group>
    <button type="button" className={styles.summary} aria-expanded={expanded} aria-controls={listId}
      data-agent-toggle onClick={() => { flyout.close(); setNow(Date.now()); setExpanded(value => !value); }}>
      <Network aria-hidden size="1.35em" />
      <span>{uiText('client.runningAgents.title')}</span>
      <span className={styles.count}>{agents.length}</span>
      <ChevronDown aria-hidden className={styles.chevron} size="1em" />
      <Tooltip placement="left" title={uiText(stale ? 'client.runningAgents.stale' : 'client.runningAgents.average')}
        styles={{ root: { maxWidth: 400 } }}>
        <span className={styles.mean} data-agent-average>{mean?.toFixed(1) ?? '—'} TPS</span>
      </Tooltip>
    </button>
    {expanded && <div id={listId} className={styles.rows}>
      {stale && <p className={styles.stale} role="status">{uiText('client.runningAgents.stale')}</p>}
      {agents.map(agent => <AgentRow key={agent.id} agent={stale ? { ...agent, metrics: null } : agent} flyout={flyout}
        time={agentDuration(agent, stale ? 0 : now - receivedAt)} />)}
    </div>}
  </div>;
}

function Indicator({ status }: { status: AgentStatus }) {
  const Icon = {
    running: null, pendingInit: Clock3, completed: CircleCheck, failed: CircleX, interrupted: CirclePause,
    waitingOnApproval: CircleAlert, waitingOnUserInput: CircleAlert, closed: CirclePause,
  }[status];
  return <span className={styles.indicator} data-state={status} aria-hidden>
    {Icon ? <Icon size="1.05em" /> : <span className={styles.dot} />}
  </span>;
}

function AgentRow({ agent, flyout, time }: { agent: RunningAgent; flyout: AgentFlyout; time: string }) {
  const infoId = useId();
  const descriptionId = useId();
  const name = agentName(agent);
  const target = flyout.target?.id === agent.id ? flyout.target : undefined;
  const { activity, status } = agent;
  const enter = (anchor: HTMLButtonElement, focus = false) => flyout.open(agent.id, anchor, focus);
  return <>
    <button type="button" className={styles.agent} data-running-agent={agent.id} data-status={status}
      aria-haspopup="dialog" aria-expanded={Boolean(target)} aria-controls={target ? infoId : undefined}
      aria-label={uiText('client.runningAgents.details', { name })} aria-describedby={descriptionId}
      onPointerEnter={event => { if (event.pointerType !== 'touch') enter(event.currentTarget); }}
      onPointerLeave={event => { if (event.pointerType !== 'touch') flyout.leave(); }}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) enter(event.currentTarget); }}
      onClick={event => enter(event.currentTarget, event.detail === 0)}
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft') return;
        event.preventDefault();
        enter(event.currentTarget, true);
      }}>
      <span className={styles.identity}>
        <Indicator status={status} />
        <strong>{name}</strong>
        <span className={styles.model}>{agentModel(agent)}</span>
        <span className={styles.duration}>{time}</span>
      </span>
      <span id={descriptionId} className={styles.progress}>
        {agentProgress(agent)}
      </span>
      {activity && <span className={styles.stats}>
        <span>{uiText('client.runningAgents.tools', { count: activity.toolCount })}</span>
        <span>{uiText('client.runningAgents.files', { count: activity.fileCount })}</span>
        <span>{agentTokens(agent.totalTokens)}</span>
      </span>}
    </button>
    {target && createPortal(<AgentDetails agent={agent} id={infoId} time={time}
      flyout={{ ...flyout, target }} />, target.panel)}
  </>;
}

function AgentDetails({ agent, id, time, flyout }: {
  agent: RunningAgent; id: string; time: string;
  flyout: AgentFlyout & { target: NonNullable<AgentFlyout['target']> };
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFlyoutPosition(ref, flyout.target, flyout.close);
  const { activity, status } = agent;
  const message = activity?.message || (status === 'running' ? agentProgress(agent) : null);
  const name = agentName(agent);
  const title = agent.path?.replace(/^\/root\//, '') || name;
  const files = activity?.files ?? [];
  const extra = (activity?.fileCount ?? 0) - files.length;
  const firstToken = formatConversationTtft(agent.metrics);
  return <div ref={ref} id={id} className={styles.flyout} data-agent-details role="dialog" tabIndex={-1}
    aria-label={uiText('client.runningAgents.details', { name })}
    onPointerEnter={flyout.cancel} onPointerLeave={event => { if (event.pointerType !== 'touch') flyout.leave(); }}>
    <div className={styles.head}>
      <strong>{title}</strong>
      <span className={styles.status} data-state={status}><Indicator status={status} />{statusText(status)}</span>
    </div>
    <div className={styles.subtitle}>{[agentModel(agent), agent.nickname !== name && agent.nickname]
      .filter(Boolean).join(' · ')}</div>
    <div className={styles.metrics}>
      <span><Timer size="1em" />{uiText('client.runningAgents.elapsed')}<b>{time}</b></span>
      <span><Gauge size="1em" />{uiText('client.runningAgents.speed')}
        <b>{formatConversationTps(agent.metrics)} TPS</b></span>
      <span><Coins size="1em" />{uiText('client.runningAgents.usage')}
        <b>{agent.totalTokens?.toLocaleString(guiLocale()) ?? '—'}</b></span>
      <span><Hourglass size="1em" />{uiText('client.mobile.timeToFirstToken')}
        <b>{firstToken === '—' ? firstToken : uiText('client.shared.s', { value1: firstToken })}</b></span>
    </div>
    {(message || activity) && <div className={styles.block}>
      <div className={styles.update}>
        <strong>{uiText('client.runningAgents.activity')}</strong>
        {activity && <span><Wrench size="1em" />
          {uiText('client.runningAgents.tools', { count: activity.toolCount })}</span>}
      </div>
      <p>{message || statusText(status)}</p>
    </div>}
    {files.length > 0 && <div className={styles.block}>
      <strong>{uiText('client.runningAgents.edits')} <span>{activity?.fileCount}</span></strong>
      {files.map((file, index) => <span className={styles.file} key={index}><FileCode2 size="1em" />{file}</span>)}
      {extra > 0 && <span className={styles.more}>{uiText('client.runningAgents.more', { count: extra })}</span>}
    </div>}
  </div>;
}
