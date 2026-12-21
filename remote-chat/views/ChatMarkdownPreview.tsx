import { t, useLanguage } from '../../localization/browserClient';
import { ChatCodeBlock } from './ChatCodeBlock';
import { ChatMarkdown } from './ChatMarkdown';
import './markdownPreview.css';

export function ChatMarkdownPreview({ text, source, desktop }: {
  text: string; source: boolean; desktop?: boolean;
}) {
  useLanguage();
  return <section className="chat-markdown-preview">
    {source && <ChatCodeBlock text={text} language="markdown" label={t("client.chat.source")} copyLabel={t("client.chat.copySource")} />}
    {!source && (text.trim() ? <ChatMarkdown text={text} desktop={desktop} fileCitations={false} />
      : <p className="chat-muted">{t("client.chat.emptyFile")}</p>)}
  </section>;
}
