import { filePreviewKind } from '../../file-preview/kinds';
import { isJsonPath, MAX_JSON_HIGHLIGHT_MB, MEBIBYTE } from '../../file-preview/jsonHighlightLimit';
import { isMapDownload } from '../../mind-map/exportDownloads';
import { isDownloadOnlyFile } from '../../remote-chat/filePreview';
import { canPreviewCompletedDownload } from '../previewCompletedDownload';
import type { DownloadTask } from '../types';

// The desktop preview reader streams media, but decodes text up to the AgentHub reader's limits.
const MAX_TEXT_BYTES = 2 * MEBIBYTE;

export function canPreviewWorkspaceDownload(task: DownloadTask) {
  const { name, size } = task;
  if (task.sync || task.browser?.awaitingConfirmation || isMapDownload(task)
    || !['completed', 'ready'].includes(task.status) || !Number.isSafeInteger(size) || size < 0
    || isDownloadOnlyFile(name, { mediaPreview: true })) return false;
  const kind = filePreviewKind(name);
  if (kind === 'workbook') return canPreviewCompletedDownload(task, 'direct');
  if (kind && kind !== 'markdown') return true;
  if (isJsonPath(name)) return size <= MAX_JSON_HIGHLIGHT_MB * MEBIBYTE;
  // .ts and .mts may be MPEG transport streams. AgentHub inspects their packet signatures.
  if (/\.m?ts$/i.test(name)) return true;
  return size <= MAX_TEXT_BYTES && canPreviewCompletedDownload(task, 'direct');
}
