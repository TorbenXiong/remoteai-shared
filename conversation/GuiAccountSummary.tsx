import { uiText } from "../localization/uiText";
import { useContext, type ReactNode } from 'react';
import { DesktopUsageContext } from '../chat/DesktopUsageContext';
import { QuotaEstimate } from '../chat/QuotaEstimate';
import { remainingTone } from '../accounts/format';
import { MAX_REMAINING_PERCENT } from './autoSwitchSettings';
import styles from './ProxyAccountSummary.module.less';

export type AccountSummary = { plan?: string | null } & (
  { detail: string } | { remainingPercent: number | null | undefined }
);

function GuiPrimaryQuota({ remaining }: { remaining: number }) {
  return <span className={`${styles.quota} ${styles[remainingTone(remaining)]}`}>
    <span className={styles.track} role="progressbar" aria-label={uiText("client.usage.primaryUsageRemaining")}
      aria-valuemin={0} aria-valuemax={MAX_REMAINING_PERCENT} aria-valuenow={remaining}>
      <span className={styles.fill} style={{ width: `${remaining}%` }} />
    </span>
    <small>{remaining}%</small>
  </span>;
}

export function GuiAccountSummary({ name, summary, renderTrigger }: {
  name: string; summary: AccountSummary; renderTrigger: (body: ReactNode) => ReactNode;
}) {
  const { usage, concurrent } = useContext(DesktopUsageContext);
  const { plan } = summary;
  const detail = 'detail' in summary ? summary.detail : uiText('client.workspaceSettings.primaryUsageRemaining');
  const percent = 'remainingPercent' in summary
    ? concurrent ? usage?.primaryRemainingPercent : summary.remainingPercent
    : null;
  const remaining = typeof percent === 'number' && Number.isFinite(percent)
    ? Math.round(Math.max(0, Math.min(MAX_REMAINING_PERCENT, percent))) : null;
  const body = <span className={styles.current}>
    <span className={styles.identity}>
      <span className={styles.name}>{name}</span>
      {plan && <span className={styles.plan}>{plan}</span>}
      {concurrent && <span className={`${styles.plan} ${styles.auto}`} translate="no"
        title={uiText('client.workspaceSettings.concurrentAssignment')}>auto</span>}
    </span>
    {remaining === null ? <small>{detail}</small> : <GuiPrimaryQuota remaining={remaining} />}
  </span>;
  return <>
    {renderTrigger(body)}
    {remaining !== null && <span className={styles.estimate}><QuotaEstimate usage={usage} translate={uiText} /></span>}
  </>;
}
