import { useMemo } from 'react';
import { FileDownloadButton } from '../../downloads/FileDownloadButton';
import { chatPreviewLoader } from '../../file-preview/chatLoader';
import { WorkbookFilePreview } from '../../file-preview/WorkbookPreview';
import { FilePreviewPanel } from '../../file-preview/workspace/FilePreviewPanel';
import { t } from '../../localization/browserClient';
import { remoteWorkbookSource } from '../../workbooks/recent';
import type { FilePreviewContext } from './ChatFilePreview';

export function ChatWorkbookPreview({ path, context, active, actions, showDownload = true }: {
  path: string; context: FilePreviewContext; active: boolean; actions?: FilePreviewContext['actions'];
  showDownload?: boolean;
}) {
  const { client, threadId, ready } = context;
  const load = useMemo(() => threadId && ready ? chatPreviewLoader(client, threadId) : undefined,
    [client, threadId, ready]);
  const name = path.split(/[\\/]/).at(-1) ?? path;
  const source = remoteWorkbookSource(path, threadId, context.deviceId);
  const download = showDownload && <FileDownloadButton path={path} context={context} />;
  const data = { sessionId: '', name, path, kind: 'workbook' as const, url: '', text: null, remote: true };
  return <FilePreviewPanel data={data} active={active} embedded remoteActions={actions}
    fileActions={actions ? undefined : download} documentPreview={load
      ? <WorkbookFilePreview key={JSON.stringify([source, path])} name={name} path={path} source={source} load={load} />
      : <p role="status" className="chat-file-preview-note">
        {t('client.chat.connectToYourComputerToPreviewThisFile')}
      </p>}
  />;
}
