import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { observeViewport } from '../chat/viewportObserver';
import { useDiffText } from '../chat/diffText';
import { summarizeDiffFiles } from '../chat/diffSummary';
import { EditedFilesCard } from './EditedFilesSummary';
import { FileEnvironmentContext } from './fileEnvironment';
import { FileMenu } from './FileMenu';
import { PageControls, useSavedReviewPage } from './SavedReviewFiles';
import styles from './EditedFilesSummary.module.less';
import { useSavedReviewRows } from './useSavedReviewRows';
import type { ReadSavedReview } from './savedReview';
import type { DiffPanelEntry } from './detailsContext';

function summarize(files: ReturnType<typeof useSavedReviewRows>) {
  const indices = new Map<string, number | undefined>();
  const rows = files.map(file => {
    const { path } = file;
    if (!indices.has(path)) indices.set(path, file.savedIndex);
    return { path, added: file.added ?? 0, removed: file.removed ?? 0 };
  });
  // Older execution hosts return paths without counts. Keep those paths reviewable.
  const summary = files.every(file => file.added !== undefined && file.removed !== undefined)
    ? summarizeDiffFiles(rows) : { files: [...indices.keys()].map(path => ({ path })) };
  return { indices, summary };
}

export function SavedReviewSummary({ read, target, entry, open, actions, localFiles, status }: {
  read: ReadSavedReview; target: { threadId: string; turnId: string }; entry: DiffPanelEntry;
  open: (entry: DiffPanelEntry) => void; actions?: ReactNode; localFiles?: boolean; status?: string;
}) {
  const t = useDiffText();
  const environment = useContext(FileEnvironmentContext);
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (!visible && host.current) return observeViewport(host.current, near => { if (near) setVisible(true); });
  }, [visible]);
  const page = useSavedReviewPage(visible ? read : undefined, target);
  const rows = useSavedReviewRows(page.files, entry.turnReview);
  const { indices, summary } = useMemo(() => summarize(rows), [rows]);
  // Only metadata is paged into the card. File bodies stay on the host until opened.
  useEffect(() => {
    if (!page.busy && !page.error && page.next != null) page.more?.();
  }, [page.busy, page.error, page.next, page.more]);
  const partial = !!page.error || page.busy || page.next != null || !summary.files.length;
  const result = entry.turnReview?.result;
  return <div ref={host}><EditedFilesCard {...summary} title={entry.title} status={status} partial={partial}
    beforeReview={actions} onReview={() => open(entry)}
    renderFile={localFiles || environment ? props => <FileMenu {...props}>{props.path}</FileMenu> : undefined}
    onReviewFile={path => open({ ...entry, savedFile: indices.get(path), filePath: indices.get(path) === undefined ? path : undefined })}
    footer={<div className={page.busy ? styles.loading : undefined}><PageControls {...page} /></div>} />
    {(result === 'tools' || result === 'incomplete') && <small>{t('client.changeReview.' + result)}</small>}
  </div>;
}
