import { useEffect, useState } from 'react';
import { PdfDownloadContext } from '../file-preview/PdfDownload';
import { fileResourceUrl } from '../file-preview/resourceAddress';
import { filePreviewApi, openDownloadPreview, type DownloadPreviewTarget, type FilePreviewData }
  from '../file-preview/workspace/api';
import type { BrowserResource } from '../file-preview/workspace/browserResources';
import { FilePreviewPanel } from '../file-preview/workspace/FilePreviewPanel';
import { LoungeFilePreviewContent } from '../lounge/LoungeFilePreviewContent';
import { uiText } from '../localization/uiText';
import { hasLocalBackend } from '../platform/localBackend';
import { downloadManager } from './manager';
import { verifiedDownloadContent } from './openDownload';
import { downloadedDocument } from './previewCompletedDownload';
import type { DownloadTask } from './types';

export async function readWebDownload(task: DownloadTask) {
  // Browser-engine records are opened by the native ID resolver. Calling manager.open on
  // one of those records would launch the external application.
  if (task.browser) throw new Error('client.filePreview.unavailable');
  let file: Blob | undefined;
  await downloadManager.open(task.id, async saved => { file = await verifiedDownloadContent(saved); });
  if (!file) throw new Error('client.filePreview.unavailable');
  return file;
}

function Feedback({ failed }: { failed: boolean }) {
  return <p role="status" className="file-preview-feedback">{uiText(failed
    ? 'client.workspaceActions.couldNotOpenThePreviewChooseAnotherAppToOpen' : 'client.projectBrowser.loading')}</p>;
}

export function WebDownloadPreview({ task }: { task: DownloadTask }) {
  const [bytes, setBytes] = useState<Uint8Array>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    void readWebDownload(task).then(file => file.arrayBuffer()).then(buffer => {
      if (current) setBytes(new Uint8Array(buffer));
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [task]);
  if (!bytes) return <Feedback failed={failed} />;
  return <LoungeFilePreviewContent file={downloadedDocument(task)} bytes={bytes} source={'download:' + task.id} />;
}

/** Release even a late native reply when the tab was closed, navigated away or reloaded. */
export function NativeDownloadPreview({ target, active }: { target: DownloadPreviewTarget; active: boolean }) {
  const [data, setData] = useState<FilePreviewData>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    const session = openDownloadPreview(target);
    void session.then(value => {
      if (!current) return;
      if (value) setData('downloadId' in target ? { ...value, sourceId: 'download:' + target.downloadId } : value);
      else setFailed(true);
    }).catch(() => { if (current) setFailed(true); });
    return () => {
      current = false;
      void session.then(value => value && filePreviewApi.close(value.sessionId), () => undefined)
        .catch(() => console.warn('Failed to release download preview'));
    };
  }, [target]);
  if (!data) return <Feedback failed={failed} />;
  return <FilePreviewPanel data={data} active={active} embedded fileActions={false} />;
}

export function downloadPreviewResource(task: DownloadTask): BrowserResource {
  const target = { downloadId: task.id, owner: task.source.owner };
  return { key: task.id, title: task.name, url: fileResourceUrl(`/Downloads/${task.name}`),
    render: ({ active }) => <PdfDownloadContext.Provider value="saved">
      {hasLocalBackend ? <NativeDownloadPreview target={target} active={active} /> : <WebDownloadPreview task={task} />}
    </PdfDownloadContext.Provider> };
}
