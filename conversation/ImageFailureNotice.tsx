import { AlertCircle } from 'lucide-react';
import { uiText } from '../localization/uiText';
import { imageFailureKey, imageFailureKeys } from './imageGeneration';
import type { Item } from './types';
import styles from './ImageFailureNotice.module.less';

type FailureKey = NonNullable<ReturnType<typeof imageFailureKey>>;

function Notice({ reason }: { reason: FailureKey }) {
  return <div className={styles.notice} role="status">
    <AlertCircle aria-hidden="true" size={16} />
    <span>{uiText(reason)}</span>
  </div>;
}

export function ImageFailureNotice({ item }: { item: Item }) {
  const reason = imageFailureKey(item);
  return reason && <Notice reason={reason} />;
}

export function ImageFailureNotices({ items }: { items: Item[] }) {
  return imageFailureKeys(items).map(reason => <Notice key={reason} reason={reason} />);
}
