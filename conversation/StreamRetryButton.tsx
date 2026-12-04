import { useRetrySeconds } from './useRetrySeconds';
import { RotateCcw } from 'lucide-react';
import { useTurnRetry } from '../chat/TurnRetryContext';
import { uiText } from '../localization/uiText';
import { formatTurnDuration, SECOND_MS } from './turnTiming';
import styles from './RequestErrorNotice.module.less';

export function StreamRetryButton({ turnId, retryAtMs }: { turnId: string; retryAtMs: number }) {
  const action = useTurnRetry(turnId);
  const seconds = useRetrySeconds(retryAtMs);
  const retrying = seconds === 0 || action?.pending;
  return <button type="button" className={styles.retryButton} disabled={!action || action.disabled || retrying}
    onClick={() => void action?.retry()} title={seconds > 0
      ? uiText('client.composer.retryingAutomaticallyInSeconds', { value1: seconds }) : undefined}>
    <RotateCcw size={14} aria-hidden="true" />
    {retrying ? uiText('client.chat.retrying') : uiText('client.terminal.retry')}
    {!retrying && <span>{formatTurnDuration(seconds * SECOND_MS)}</span>}
  </button>;
}
