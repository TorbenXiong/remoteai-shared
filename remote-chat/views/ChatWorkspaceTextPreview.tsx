import { FileThreadContext } from '../../conversation/fileApi';
import { FilePreviewPanel } from '../../file-preview/workspace/FilePreviewPanel';
import type { FilePreviewData } from '../files';
import type { TextPreview } from '../textPreview';
import type { FilePreviewContext } from './ChatFilePreview';
import { ChatHtmlPreview, isHtmlPath } from './ChatHtmlPreview';
import { ChatMarkdownPreview } from './ChatMarkdownPreview';
import { isMarkdownPath } from '../textPreview';
import styles from '../../file-preview/workspace/preview.module.less';

/** The browser reads relative assets through the same connection as the previewed file. */
export function ChatWorkspaceTextPreview({ result, line, column, context, active }: {
  result: TextPreview; line?: number; column?: number; context: FilePreviewContext; active: boolean;
}) {
  const { path, text } = result;
  const kind = isHtmlPath(path) ? 'html' : isMarkdownPath(path) ? 'markdown' : 'text';
  const data: FilePreviewData = { ...result, line, column, name: path.split(/[\\/]/).at(-1) ?? path,
    kind, remote: true, sessionId: '', url: '' };
  const documentPreview = kind === 'html' && context.threadId
    ? <ChatHtmlPreview text={text} path={path} source={false} threadId={context.threadId} client={context.client} />
    : kind === 'markdown' ? <div className={styles.document}>
      <ChatMarkdownPreview text={text} source={false} desktop /></div> : undefined;
  return <FileThreadContext.Provider value={context.threadId}>
    <FilePreviewPanel data={data} active={active} embedded remoteActions={context.actions}
      documentPreview={documentPreview} />
  </FileThreadContext.Provider>;
}
