import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useTurnRetry } from '../chat/TurnRetryContext';
import { uiText } from '../localization/uiText';
import { formatTurnDuration, SECOND_MS } from './turnTiming';
import styles from './RequestErrorNotice.module.less';

export function StreamRetryButton({ turnId, retryAtMs }: { turnId: string; retryAtMs: number }) {
  const action = useTurnRetry(turnId);
  const [now, setNow] = useState(Date.now);
  const seconds = Math.max(0, Math.ceil((retryAtMs - now) / SECOND_MS));
  useEffect(() => {
    // A backgrounded viewer resumes from the host deadline. The engine owns automatic dispatch.
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      const remaining = retryAtMs - current;
      if (remaining > 0) timer = setTimeout(tick, remaining % SECOND_MS || SECOND_MS);
    };
    tick();
    return () => clearTimeout(timer);
  }, [retryAtMs]);
  const retrying = seconds === 0 || action?.pending;
  return <button type="button" className={styles.retryButton} disabled={!action || action.disabled || retrying}
    onClick={() => void action?.retry()} title={seconds > 0
      ? uiText('client.composer.retryingAutomaticallyInSeconds', { value1: seconds }) : undefined}>
    <RotateCcw size={14} aria-hidden="true" />
    {retrying ? uiText('client.chat.retrying') : uiText('client.terminal.retry')}
    {!retrying && <span>{formatTurnDuration(seconds * SECOND_MS)}</span>}
  </button>;
}
