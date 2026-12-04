import { useContext } from 'react';
import { DetailsContext } from '../../conversation/detailsContext';
import type { DiffFile } from '../../chat/diff';
import { t } from '../../localization/browserClient';
import { ChatFilesSummary } from './ChatFilesSummary';
import { useReviewFiles } from '../../conversation/useReviewFiles';
import { EditedFilesSummary } from '../../conversation/EditedFilesSummary';
import { ChatChangesPill } from './ChatChangesPill';

export function ChatTurnFiles({ files, running, onOpen, onResult, review }: {
  review?: import('../../conversation/detailsContext').TurnReview;
  files: readonly DiffFile[]; running: boolean; onOpen: (filePath?: string) => void; onResult?: () => void;
}) {
  const details = useContext(DetailsContext);
  const result = onResult && <button type="button" className="chat-task-result" onClick={onResult}>
    {t("client.taskReview.reviewResult")}</button>;
  const { summary: reviewFiles } = useReviewFiles(files, details || running ? undefined : review);
  if (details) return <ChatFilesSummary files={files} review={review} compact={running} beforeReview={result} />;
  if (running) return <ChatChangesPill files={files} onOpen={() => onOpen()} />;
  return <EditedFilesSummary files={reviewFiles} title="client.chat.changesThisTurn"
    beforeReview={result} onReview={() => onOpen()} onReviewFile={onOpen} />;
}
