import { useMemo } from 'react';
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { mathOptions, normalizeMathDelimiters } from '../chat/mathMarkdown';
import { useCommittedCallback } from '../chat/useCommittedCallback';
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
  // Project panes supply a fresh handler on refresh. Keep selected link text mounted while using the latest handler.
  const open = useCommittedCallback(openFile);
  const components = useMemo<Components>(() => ({
    a: ({ href, children }) => {
      const file = href ? previewReference(href, path) : undefined;
      if (file) return <button className="browser-preview-link" type="button"
        onClick={() => open(file.path)}>{children}</button>;
      return <ExternalWebsiteLink href={href}>{children}</ExternalWebsiteLink>;
    },
    img: ({ src, alt }) => <BrowserPreviewImage src={src} alt={alt} path={path} load={load} />,
    pre: CodeBlock,
    table: MarkdownTable,
  }), [path, load, open]);
  return <article className={`browser-markdown ${styles.markdown}`}>
    <Markdown remarkPlugins={[remarkGfm, remarkBreaks, remarkMath]} rehypePlugins={[[rehypeKatex, mathOptions]]}
      skipHtml urlTransform={value => previewReference(value, path) ? value : defaultUrlTransform(value)}
      components={components}>{normalizeMathDelimiters(text)}</Markdown>
  </article>;
}
