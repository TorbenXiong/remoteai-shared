import { useMemo } from 'react';
import { HtmlPreviewFrame } from '../../file-preview/HtmlPreviewFrame';
import { chatPreviewLoader } from '../../file-preview/chatLoader';
import type { FileClient } from '../fileDownload';
import { filePreviewKind } from '../../file-preview/kinds';
import { t } from '../../localization/browserClient';
import { ChatCodeBlock } from './ChatCodeBlock';
import './markdownPreview.css';

export function isHtmlPath(path: string) { return filePreviewKind(path) === 'html'; }

export function ChatHtmlPreview({ text, path, client, threadId, source }: {
  text: string; path: string; client: FileClient; threadId: string; source: boolean;
}) {
  const load = useMemo(() => chatPreviewLoader(client, threadId), [client, threadId]);
  return <section className="chat-html-preview">
    {source ? <ChatCodeBlock text={text} language="html" label="HTML" copyLabel={t("client.chat.copyFileContents")} />
      : <HtmlPreviewFrame text={text} path={path} load={load} className="chat-html-frame" />}
  </section>;
}
