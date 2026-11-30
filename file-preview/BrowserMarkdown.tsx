import Markdown, { defaultUrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { mathOptions, normalizeMathDelimiters } from '../chat/mathMarkdown';
import { CodeBlock } from '../conversation/CodeBlock';
import { MarkdownTable } from '../conversation/MarkdownTable';
import styles from '../conversation/styles.module.less';
import 'katex/dist/katex.min.css';
import { previewReference } from './workspace/references';
import { BrowserPreviewImage } from './BrowserPreviewImage';
import type { PreviewLoader } from './kinds';
import { ExternalWebsiteLink } from '../browser/ExternalWebsiteLink';

export function BrowserMarkdown({ text, path, load, openFile }: {
  text: string; path: string; load: PreviewLoader; openFile: (path: string) => void;
}) {
  return <article className={`browser-markdown ${styles.markdown}`}>
    <Markdown remarkPlugins={[remarkGfm, remarkBreaks, remarkMath]} rehypePlugins={[[rehypeKatex, mathOptions]]}
      skipHtml urlTransform={value => previewReference(value, path) ? value : defaultUrlTransform(value)} components={{
        a: ({ href, children }) => {
          const file = href ? previewReference(href, path) : undefined;
          if (file) return <button className="browser-preview-link" type="button"
            onClick={() => openFile(file.path)}>{children}</button>;
          return <ExternalWebsiteLink href={href}>{children}</ExternalWebsiteLink>;
        },
        img: ({ src, alt }) => <BrowserPreviewImage src={src} alt={alt} path={path} load={load} />,
        pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
        table: ({ children }) => <MarkdownTable>{children}</MarkdownTable>,
      }}>{normalizeMathDelimiters(text)}</Markdown>
  </article>;
}
