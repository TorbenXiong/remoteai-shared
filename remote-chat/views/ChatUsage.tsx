import { displayError, displayText } from '../../localization/browserClient';
import { getLocale, t, useLanguage } from '../../localization/browserClient';
import { formatAccountCredits } from '../accountCredits';
import { Tooltip } from 'antd';
import { useVisibleChatUsage } from './useVisibleChatUsage';
import { useConnectedUsage } from '../ChatUsageContext';
import { formatCost, formatThreadTokens, formatTokens, usageTrailing,
  type ReadUsage } from '../usage';
import './chatUsage.css';
import type { ThreadTokenUsage } from './types';
import { formatConversationCost, type ReadConversationMetrics } from '../conversationMetrics';
import { useConversationMetrics } from '../client/useConversationMetrics';
import { ConversationPerformanceValues } from './ConversationPerformance';
import { QuotaProgress } from '../../chat/QuotaProgress';
import { ChatContextProgress } from './ChatContextProgress';
import { ChatUsageCard } from './ChatUsageCard';

export function ChatUsage({ read, active, ready, tokenUsage, onContextSettings,
  quotaProgress = false, showAccountCredits = false, card = false,
  readConversationMetrics, threadId }: {
  read?: ReadUsage; active: boolean; ready: boolean; tokenUsage?: ThreadTokenUsage;
  onContextSettings?: () => void;
  quotaProgress?: boolean;
  showAccountCredits?: boolean;
  card?: boolean;
  readConversationMetrics?: ReadConversationMetrics; threadId?: string | null;
}) {
  useLanguage();
  const connected = useConnectedUsage();
  const own = useVisibleChatUsage(read, !connected && active && ready, threadId ?? undefined);
  const { usage, error, visible } = connected ?? own;
  const metrics = useConversationMetrics(readConversationMetrics, threadId ?? null, active && ready && visible);
  const trailing = usageTrailing(usage, displayText, formatCost, { compactQuota: quotaProgress });
  const notice = ready ? (error ? displayError(error) : t("client.chat.loadingTodaySUsage")) : t("client.chat.connectToViewTodaySUsage");
  if (card) return <ChatUsageCard usage={usage} tokenUsage={tokenUsage} metrics={metrics} trailing={trailing}
    notice={read ? notice : '—'} onContextSettings={onContextSettings} disabled={!ready || !active} />;
  return <div className="chat-usage" role="group" aria-label={t("client.chat.todaySUsage")}>
    <ChatContextProgress usage={tokenUsage} onSettings={onContextSettings} disabled={!ready || !active} />
    {usage && trailing && <QuotaLine trailing={trailing}
      remaining={quotaProgress ? usage.primaryRemainingPercent ?? undefined : undefined} />}
    <div className="chat-usage-summary">
      <span className="chat-usage-thread">{t("client.shared.currentChat")}{' '}
        <strong className="chat-usage-tokens">{formatThreadTokens(tokenUsage?.total.totalTokens)} Token</strong>
        {' · '}<strong className="chat-usage-cost">{formatConversationCost(metrics)}</strong>
      </span>
      {usage ? <>
        <span>{t("client.chat.today")} <strong className="chat-usage-tokens">{formatTokens(usage.totalTokens)} Token</strong></span>
        <span>· <strong className="chat-usage-cost">{formatCost(usage.estimatedCostUsd)}</strong></span>
      </> : <span>{notice}</span>}
      {showAccountCredits && <span className="chat-usage-credits">{t('client.chat.accountCredits')}{' '}
        <strong className="chat-usage-tokens">{formatAccountCredits(usage?.accountCredits, getLocale(),
          t('client.chat.accountCreditsUnlimited'))}</strong>
      </span>}
      {readConversationMetrics && <span className="chat-usage-performance">
        <ConversationPerformanceValues metrics={metrics} />
      </span>}
    </div>
  </div>;
}

const USAGE_TOOLTIP_STYLES = { root: { maxWidth: 400 }, body: { fontSize: 12, overflowWrap: 'anywhere' } } as const;

function QuotaLine({ trailing, remaining }: {
  trailing: NonNullable<ReturnType<typeof usageTrailing>>; remaining?: number;
}) {
  const content = <>
    <Tooltip title={trailing.description} styles={USAGE_TOOLTIP_STYLES}>
      <strong className={`chat-usage-${trailing.tone}`} tabIndex={0}>{trailing.text}</strong>
    </Tooltip>
    {trailing.quota && <Tooltip title={trailing.quota.description} styles={USAGE_TOOLTIP_STYLES}>
      <span tabIndex={0}> · {trailing.quota.remaining} · {trailing.quota.total}</span>
    </Tooltip>}
  </>;
  return <span className="chat-usage-quota-line">{remaining === undefined ? content
    : <QuotaProgress trailing={trailing} remaining={remaining}>{content}</QuotaProgress>}</span>;
}
