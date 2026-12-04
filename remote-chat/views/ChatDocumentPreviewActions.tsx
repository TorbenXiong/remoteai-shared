import { Code, Eye } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../../localization/browserClient';
import { isMarkdownPath } from '../textPreview';
import { ChatCopyButton } from './ChatCopyButton';

export function ChatDocumentPreviewActions({ path, source, toggle, disabled, copyText, download }: {
  path: string; source: boolean; toggle: () => void; disabled: boolean; copyText?: string; download: ReactNode;
}) {
  const markdown = isMarkdownPath(path);
  const label = source ? t('client.chat.preview') : t(markdown ? 'client.chat.source' : 'client.downloads.source');
  const Icon = source ? Eye : Code;
  return <div className="chat-file-preview-actions" role="group" aria-label={t('client.projectBrowser.filePreview')}>
    <button type="button" className="chat-file-preview-mode" aria-label={label} title={label}
      disabled={disabled} onClick={toggle}><Icon aria-hidden="true" /></button>
    {copyText !== undefined && <ChatCopyButton iconOnly text={copyText}
      label={t(markdown ? 'client.chat.copySource' : 'client.chat.copyFileContents')} />}
    {download}
  </div>;
}
