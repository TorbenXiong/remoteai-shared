import { useEffect, useId, useState, type RefObject } from 'react';
import { Clock3, RefreshCw, Ticket } from 'lucide-react';
import concurrentCopy from '@remoteai/i18n/copy/desktop/concurrentUsage';
import { remainingTone, resetCountdownTime, resetCountdownWithDays } from '../accounts/format';
import { formatCompactTokenCount } from '../context-usage/format';
import { localeForLanguage, type Language } from '../localization/language';
import { uiText } from '../localization/uiText';
import type { CompanionPetTranslate } from './types';
import { petUsageVisible, type PetUsageState } from './usePetUsage';
import type { PetQuotaWindow, PetUsageSnapshot } from './usage';
import './petUsageView.css';

interface ViewProps { usage: PetUsageState; language: Language; t: CompanionPetTranslate; now: number;
  formatAmount?: (value: number, unit: string) => string }
const UNKNOWN = '—';

type QuotaSnapshot = Extract<PetUsageSnapshot, { kind: 'quota' }>;

function hasQuota(window: PetQuotaWindow) {
  return window.remaining !== null || window.minutes !== null || window.resetsAt !== null;
}

function firstQuota(snapshot: QuotaSnapshot) {
  return hasQuota(snapshot.primary) ? snapshot.primary : snapshot.secondary;
}

export function usePetUsageClock(snapshot?: PetUsageSnapshot | null) {
  const reset = snapshot?.kind === 'quota' && !snapshot.average ? firstQuota(snapshot).resetsAt : null;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!reset) return;
    let timer: number | undefined;
    const update = () => {
      window.clearInterval(timer);
      if (!petUsageVisible()) return;
      setNow(Date.now());
      timer = window.setInterval(() => setNow(Date.now()), 1000);
    };
    update();
    document.addEventListener('visibilitychange', update);
    document.addEventListener('fullscreenchange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
      document.removeEventListener('fullscreenchange', update);
    };
  }, [reset]);
  return now;
}

function countdown(reset: number | null, language: Language, now: number) {
  if (!reset) return UNKNOWN;
  return (reset * 1000 - now >= 86_400_000
    ? resetCountdownWithDays(reset, language, now) : resetCountdownTime(reset, now)) ?? UNKNOWN;
}

function percent(value: number | null) { return value === null ? UNKNOWN : `${Math.round(value)}%`; }

function amount(value: number | null, unit: string, props: ViewProps) {
  if (value === null) return UNKNOWN;
  if (props.formatAmount) return props.formatAmount(value, unit);
  const number = value.toLocaleString(localeForLanguage(props.language),
    { maximumFractionDigits: Math.abs(value) < .01 ? 4 : 2 });
  return `${number} ${unit}`.trim();
}

function tokens(value: number | null, language: Language) {
  return value === null ? UNKNOWN : formatCompactTokenCount(value, language);
}

function duration(window: PetQuotaWindow, fallback: number, language: Language) {
  const minutes = window.minutes || fallback;
  const unit = minutes % 1440 === 0 ? 'day' : minutes % 60 === 0 ? 'hour' : 'minute';
  const value = unit === 'day' ? minutes / 1440 : unit === 'hour' ? minutes / 60 : minutes;
  return new Intl.NumberFormat(localeForLanguage(language), { style: 'unit', unit, unitDisplay: 'narrow' }).format(value);
}

function balanceText(snapshot: Extract<PetUsageSnapshot, { kind: 'provider' }>, props: ViewProps, compact = false) {
  const { t } = props;
  if (snapshot.balanceState === 'unlimited') return t('providers.balance.unlimited');
  if (snapshot.balanceState === 'unconfigured') return t('providers.balance.notConfigured');
  if (snapshot.balanceState === 'failed') return t('providers.balance.failed');
  if (snapshot.balanceState === 'unavailable' || !snapshot.balance.length) {
    return compact ? UNKNOWN : t('providers.balance.unavailable');
  }
  const amounts = (compact ? snapshot.balance.slice(0, 1) : snapshot.balance)
    .map(entry => amount(entry.amount, entry.unit, props));
  if (!compact && snapshot.apiUnlimited) amounts.unshift(t('providers.balance.unlimited'));
  return amounts.join(' · ');
}

interface Metric { label: string; value: string; remaining?: number | null }
function compactMetrics(props: ViewProps): { title: string; reset?: string; metrics: Metric[] } {
  const { t, language, usage, now } = props;
  const snapshot = usage.snapshot;
  const title = t('companionPet.usageTitle');
  if (snapshot?.kind === 'quota') {
    const reset = snapshot.average ? undefined : countdown(firstQuota(snapshot).resetsAt, language, now);
    const metrics = ([['primary', 300], ['secondary', 10_080]] as const).flatMap(([key, fallback]) => {
      const window = snapshot[key];
      return hasQuota(window) ? [{ label: duration(window, fallback, language),
        value: percent(window.remaining), remaining: window.remaining }] : [];
    });
    return { title: snapshot.average ? t('settings.quotaDisplay.short') : snapshot.provider || title, reset,
      metrics: metrics.length ? metrics : [{ label: uiText('client.accounts.remaining', {}, language), value: UNKNOWN }] };
  }
  if (snapshot?.kind === 'provider') return { title: snapshot.name || title, metrics: [
    { label: t('providers.table.balance'), value: balanceText(snapshot, props, true) },
    { label: 'Token', value: tokens(snapshot.todayTokens, language) },
  ] };
  if (snapshot?.kind === 'concurrent') return { title: concurrentCopy[language].title, metrics: [
    { label: 'Token', value: tokens(snapshot.tokens, language) },
    { label: uiText('client.chat.estimatedCost', {}, language), value: amount(snapshot.cost, 'USD', props) },
  ] };
  if (snapshot?.kind === 'basic') return { title, metrics: [
    { label: uiText('client.accounts.remaining', {}, language), value: percent(snapshot.remaining),
      remaining: snapshot.remaining },
    { label: 'Token', value: tokens(snapshot.tokens, language) },
  ] };
  return { title, metrics: [{ label: uiText('client.accounts.remaining', {}, language), value: UNKNOWN }] };
}

export function PetUsageTray(props: ViewProps & {
  buttonRef: RefObject<HTMLButtonElement>; expanded: boolean; panelId: string; onOpen: () => void;
}) {
  const { t, usage, language, buttonRef, expanded, panelId, onOpen } = props;
  const { title, reset, metrics } = compactMetrics(props);
  const snapshot = usage.snapshot;
  const credits = snapshot?.kind === 'quota' && !snapshot.average ? snapshot.credits : null;
  const creditLabel = credits !== null && credits > 0
    ? uiText('client.usage.resetCards', { value1: credits }, language) : null;
  const descriptionId = useId();
  return <button type="button" className="companion-pet-usage-tray" ref={buttonRef} onClick={onOpen}
    data-kind={usage.snapshot?.kind ?? 'unavailable'} data-single-metric={metrics.length === 1}
    aria-label={t('companionPet.dataDetails')} aria-expanded={expanded} aria-controls={expanded ? panelId : undefined}
    aria-describedby={`${descriptionId}-heading ${descriptionId}-metrics`}
    aria-busy={usage.loading} title={usage.sourceName || title}>
    <span className="companion-pet-usage-heading" id={`${descriptionId}-heading`} data-device={Boolean(usage.sourceName)}>
      <span className="companion-pet-usage-title"><strong>{usage.sourceName || title}</strong>
        {creditLabel && <small className="companion-pet-reset-credits"
          role="img" aria-label={creditLabel} title={creditLabel}>
          <Ticket size="1em" aria-hidden="true" />{credits}
        </small>}
      </span>
      <small>{usage.loading ? <RefreshCw size="1em" className="companion-pet-usage-spin" />
        : usage.error ? '!' : reset && <><Clock3 size="1em" aria-label={uiText('client.usage.timeUntilReset', {}, language)} />
          {reset}</>}</small>
    </span>
    <span className="companion-pet-usage-metrics" id={`${descriptionId}-metrics`}>{metrics.map(({ label, value, remaining }, index) =>
      <span key={index} className="companion-pet-usage-metric">
        <span><small title={label}>{label}</small><strong title={value}>{value}</strong></span>
        {remaining !== undefined && <span className="companion-pet-usage-meter" aria-hidden="true">
          {remaining !== null && <span data-tone={remainingTone(remaining)} style={{ width: `${Math.min(100, remaining)}%` }} />}
        </span>}
      </span>)}</span>
  </button>;
}

function quotaDetails(snapshot: Extract<PetUsageSnapshot, { kind: 'quota' }>, props: ViewProps) {
  const { language, now } = props;
  const text = (key: Parameters<typeof uiText>[0]) => uiText(key, {}, language);
  const current = firstQuota(snapshot);
  const remaining = current.remaining;
  const tone = remaining === null ? null : remainingTone(remaining);
  const quotaStatus = tone === 'danger' ? text('client.usage.lowQuota') : tone === 'warning'
    ? text('client.usage.watchQuota') : tone ? text('client.usage.quotaAvailable') : UNKNOWN;
  const average = snapshot.average;
  const coverage = (value: string, count: number) => average ? `${value} · ${count}/${average.total}` : value;
  const rows: string[][] = [];
  if (hasQuota(snapshot.primary)) {
    rows.push([text('client.usage.primaryUsageRemaining'), coverage(percent(remaining), average?.primary ?? 0)]);
  }
  if (hasQuota(snapshot.secondary)) {
    const used = snapshot.secondary.remaining === null ? null : 100 - snapshot.secondary.remaining;
    rows.push([text('client.usage.secondaryUsageUsed'), coverage(percent(used), average?.secondary ?? 0)]);
  }
  rows.push([text('client.usage.quotaStatus'), quotaStatus]);
  if (average) return rows;
  const reset = current.resetsAt;
  return [...rows, [text('client.usage.timeUntilReset'), countdown(reset, language, now)],
    [text('client.usage.resetTime'), reset ? new Date(reset * 1000).toLocaleString(localeForLanguage(language)) : UNKNOWN],
    [text('client.usage.resetsRemaining'), snapshot.credits === null ? UNKNOWN : String(snapshot.credits)]];
}

function detailRows(props: ViewProps): string[][] {
  const { usage, language, t } = props;
  const snapshot = usage.snapshot;
  if (snapshot?.kind === 'quota') return quotaDetails(snapshot, props);
  if (snapshot?.kind === 'provider') return [
    [uiText('client.shared.model', {}, language), snapshot.model || UNKNOWN],
    [t('providers.table.balance'), balanceText(snapshot, props)],
    [t('providers.table.todayTokens'), tokens(snapshot.todayTokens, language)],
    [t('providers.table.totalTokens'), tokens(snapshot.totalTokens, language)],
  ];
  if (snapshot?.kind === 'concurrent') return [
    [concurrentCopy[language].totalTokens, tokens(snapshot.tokens, language)],
    [concurrentCopy[language].estimatedCost, amount(snapshot.cost, 'USD', props)],
    [concurrentCopy[language].accountCount, String(snapshot.accounts)],
  ];
  if (snapshot?.kind === 'basic') return [
    [uiText(snapshot.aggregated ? 'client.shared.combinedAccountQuotaRemaining'
      : 'client.shared.currentAccountQuotaRemaining', {}, language), percent(snapshot.remaining)],
    [uiText('client.usage.todaySTokenUsage', {}, language), tokens(snapshot.tokens, language)],
    [uiText('client.chat.estimatedCost', {}, language), amount(snapshot.cost, 'USD', props)],
  ];
  return [];
}

export function PetUsageRefreshButton({ usage, language }: Pick<ViewProps, 'usage' | 'language'>) {
  const label = uiText('client.chat.refresh', {}, language);
  return <button type="button" disabled={usage.loading || !usage.canRefresh} onClick={usage.refresh}
    title={label} aria-label={label}>
    <RefreshCw size="1em" className={usage.loading ? 'companion-pet-usage-spin' : undefined} />
  </button>;
}

export function PetUsageDetails(props: ViewProps) {
  const { usage, language, t } = props;
  const rows = detailRows(props);
  const summary = compactMetrics(props);
  const stale = usage.snapshot?.kind === 'quota' && usage.snapshot.average?.stale;
  const context = [usage.sourceName, summary.title !== t('companionPet.usageTitle') ? summary.title : '']
    .filter(Boolean).join(' · ');
  return <div className="companion-pet-usage-details">
    {context && <strong className="companion-pet-usage-detail-context">{context}</strong>}
    {rows.length > 0 ? <dl>{rows.map(([label, value], index) =>
      <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      : <p role="status">{usage.loading ? t('companionPet.loading') : UNKNOWN}</p>}
    {stale && <p role="status">{t('settings.quotaDisplay.stale')}</p>}
    {usage.error && <p role="alert">{uiText('client.usage.couldNotRefreshUsageStatisticsPleaseTryAgain', {}, language)}</p>}
  </div>;
}
