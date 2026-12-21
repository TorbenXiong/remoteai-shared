import { Tooltip } from 'antd';
import { CircleHelp } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MessageTranslator } from '../localization/messages';
import type { UsageSummary } from '../remote-chat/usage';
import './quotaEstimate.css';

const QUOTA_DECIMALS = 2;
const tooltipStyles = {
  root: { maxWidth: 'min(400px, calc(100vw - 16px))' },
  body: { overflowWrap: 'anywhere', textWrap: 'balance' },
} as const;

function formatAmount(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value.toFixed(QUOTA_DECIMALS) : '—';
}

export function QuotaEstimate({ usage, translate }: {
  usage: UsageSummary | null; translate: MessageTranslator;
}) {
  if (usage?.primaryRemainingPercent == null || !Number.isFinite(usage.primaryRemainingPercent)) return null;
  const remaining = formatAmount(usage.estimatedQuota?.remainingUsd);
  const total = formatAmount(usage.estimatedQuota?.capacityUsd);
  const description = translate('client.chatQuota.ratioDescription', { remaining, total });
  return <>
    <Tooltip title={description} trigger={['hover', 'focus']} styles={tooltipStyles}>
      <span className="cs-quota-estimate" tabIndex={0} aria-label={description}>
        <span>{remaining}/<wbr /></span>{total}USD
      </span>
    </Tooltip>
    <QuotaHelp translate={translate} />
  </>;
}

function QuotaHelp({ translate }: { translate: MessageTranslator }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('keydown', dismiss, true);
    return () => document.removeEventListener('keydown', dismiss, true);
  }, [open]);
  return <Tooltip title={translate('client.chatQuota.estimateAccuracy')} trigger={['hover', 'focus']}
    placement="topLeft" arrow={{ pointAtCenter: true }} styles={tooltipStyles} open={open} onOpenChange={setOpen}>
    <button type="button" className="cs-quota-help" aria-label={translate('client.chatQuota.estimateHelp')}
      onClick={event => {
        event.stopPropagation();
        event.currentTarget.focus();
        setOpen(true);
      }}>
      <CircleHelp size="1.25em" aria-hidden="true" />
    </button>
  </Tooltip>;
}
