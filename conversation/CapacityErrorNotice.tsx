import { uiText } from "../localization/uiText";
import { CircleAlert, X } from "lucide-react";
import type { ReactNode } from 'react';
import type { CapacityRetryState } from "./capacityRetry";
import styles from "./RequestErrorNotice.module.less";
import { StreamRetryButton } from "./StreamRetryButton";

export interface CapacityRetryControl {
  retry?: CapacityRetryState;
  onCancelRetry?: () => void;
}

export function CapacityErrorNotice({ retry, onCancelRetry, action, stream, time }: CapacityRetryControl & {
  time?: string; action?: ReactNode; stream?: { turnId: string; retryAtMs: number };
}) {
  return <div className={styles.capacityNotice} data-stream-retry={stream ? true : undefined}>
    <div className={styles.capacityContent}>
      <CircleAlert size={20} aria-hidden="true" />
      <span className={styles.capacityMessage}>{uiText('client.chat.modelAtCapacity')}</span>
    </div>
    {time && <time>{time}</time>}
    {action && <div className={styles.capacityAction}>{action}</div>}
    {stream && <StreamRetryButton {...stream} />}
    {retry && <div className={styles.countdown}>
      <span role="status">{retry.seconds > 0 ? uiText("client.composer.retryingAutomaticallyInSeconds", { value1: retry.seconds }) : uiText("client.composer.waitingToRetry")}</span>
      <button type="button" aria-label={uiText("client.composer.stopAutomaticRetries")} onClick={onCancelRetry}>
        <X size={14} aria-hidden="true" />
      </button>
    </div>}
  </div>;
}
