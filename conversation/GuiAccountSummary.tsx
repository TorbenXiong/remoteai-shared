import { uiText } from "../localization/uiText";
import { useContext, type ReactNode } from 'react';
import { DesktopUsageContext } from '../chat/DesktopUsageContext';
import { QuotaEstimate } from '../chat/QuotaEstimate';
import { remainingTone } from '../accounts/format';
import { MAX_REMAINING_PERCENT } from './autoSwitchSettings';
import styles from './ProxyAccountSummary.module.less';

export function GuiPrimaryQuota({ remainingPercent }: { remainingPercent?: number | null }) {
  const { usage, concurrent } = useContext(DesktopUsageContext);
  if (concurrent) remainingPercent = usage?.primaryRemainingPercent;
  const remaining = typeof remainingPercent === 'number' && Number.isFinite(remainingPercent)
    ? Math.round(Math.max(0, Math.min(MAX_REMAINING_PERCENT, remainingPercent))) : null;
  if (remaining === null) return <small>{uiText("client.workspaceSettings.primaryUsageRemaining")}</small>;
  return <span className={styles.quotaSummary}>
    <span className={`${styles.quota} ${styles[remainingTone(remaining)]}`}>
      <span className={styles.track} role="progressbar" aria-label={uiText("client.usage.primaryUsageRemaining")}
        aria-valuemin={0} aria-valuemax={MAX_REMAINING_PERCENT} aria-valuenow={remaining}>
        <span className={styles.fill} style={{ width: `${remaining}%` }} />
      </span>
      <small>{remaining}%</small>
    </span>
    <span className={styles.estimate}><QuotaEstimate usage={usage} translate={uiText} /></span>
  </span>;
}

export function GuiAccountSummary({ name, plan, detail }: {
  name: string; plan?: string | null; detail: ReactNode;
}) {
  const { concurrent } = useContext(DesktopUsageContext);
  return <span className={styles.current}>
    <span className={styles.identity}>
      <span className={styles.name}>{name}</span>
      {plan && <span className={styles.plan}>{plan}</span>}
      {concurrent && <span className={`${styles.plan} ${styles.auto}`} translate="no"
        title={uiText('client.workspaceSettings.concurrentAssignment')}>auto</span>}
    </span>
    {detail}
  </span>;
}
