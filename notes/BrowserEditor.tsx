import { useLayoutEffect, useMemo, useRef } from 'react';
import { randomUUID } from '../crypto/randomUUID';
import { displayText as t } from '../localization/messages';
import { editorMessage, editorSettings, noteDocument } from './document';
import { currentCopy } from './model';
import type { NotesView } from './useNotes';
import scrollbar from './editorScrollbar.less?inline';

function editorSource() {
  const asset = import.meta.env.NOTE_EDITOR_ASSET ?? 'assets/notes/editor.js';
  const url = new URL(import.meta.env.BASE_URL + asset, document.baseURI).href;
  return noteDocument({ url, nonce: randomUUID().replaceAll('-', ''), scrollbar });
}

function settings(host: HTMLIFrameElement, language: NotesView['language']) {
  const root = document.documentElement;
  const dark = root.dataset.theme === 'dark' || root.classList.contains('dark') || root.dataset.themeMode === 'dark';
  const style = getComputedStyle(host);
  const color = (key: string) => style.getPropertyValue('--note-' + key).trim();
  return { ...editorSettings(language, dark, parseFloat(style.fontSize)), family: style.fontFamily,
    palette: { paper: color('paper'), ink: color('ink'), muted: color('muted'),
      accent: color('accent'), line: color('line') } };
}

export function BrowserEditor({ view, mobile }: { view: NotesView; mobile: boolean }) {
  const { library, language } = view;
  const frame = useRef<HTMLIFrameElement>(null);
  const html = useMemo(editorSource, []);
  useLayoutEffect(() => {
    const host = frame.current!;
    const key = library.editorKey;
    const send = (initial: boolean) => {
      if (library.editorKey !== key || !library.selected) return;
      const markdown = initial ? currentCopy(library.selected)?.markdown : undefined;
      host.contentWindow?.postMessage({ type: 'render', ...settings(host, language), mobile, markdown }, '*');
    };
    const receive = (event: MessageEvent) => {
      if (event.origin !== 'null' || event.source !== host.contentWindow || library.editorKey !== key) return;
      const data = editorMessage(event.data);
      if (data?.type === 'ready') send(true);
      if (data?.type === 'failed') library.notify('invalid');
      if (data?.type === 'save') void library.refresh();
      if (data?.type === 'input') library.edit({ markdown: data.markdown });
    };
    const observer = new MutationObserver(() => send(false));
    observer.observe(document.documentElement, { attributes: true });
    window.addEventListener('message', receive);
    return () => {
      observer.disconnect();
      window.removeEventListener('message', receive);
    };
  }, [library, language, mobile]);
  return <iframe title={t('client.notes.editor')} className="notes-editor" ref={frame}
    sandbox="allow-scripts" srcDoc={html} />;
}
