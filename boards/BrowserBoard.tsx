import { Spin } from 'antd';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { randomUUID } from '../crypto/randomUUID';
import { displayText as t } from '../localization/messages';
import { currentCopy } from '../replicas/model';
import { boardDocument, boardMessage, boardSettings } from './document';
import { useBoardLoading, type BoardsView } from './useBoards';
import scrollbar from './editorScrollbar.less?inline';

function source() {
  const asset = import.meta.env.BOARD_EDITOR_ASSET ?? 'assets/boards/editor.js';
  const url = new URL(import.meta.env.BASE_URL + asset, document.baseURI).href;
  return boardDocument({ url, nonce: randomUUID().replaceAll('-', ''), scrollbar });
}

function settings(frame: HTMLIFrameElement, language: BoardsView['language']) {
  const root = document.documentElement;
  const dark = root.dataset.theme === 'dark' || root.classList.contains('dark') || root.dataset.themeMode === 'dark';
  const style = getComputedStyle(frame);
  const color = (key: string) => style.getPropertyValue('--board-' + key).trim();
  return boardSettings(language, dark, color('accent'), color('muted'));
}

export function BrowserBoard({ view }: { view: BoardsView }) {
  const { library, language } = view;
  const html = useMemo(source, []);
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useBoardLoading(library);
  const locale = useRef(language);
  locale.current = language;

  useLayoutEffect(() => {
    const host = frame.current!;
    const key = library.editorKey;
    const send = (initial: boolean) => {
      if (!library.selected || key !== library.editorKey) return;
      const scene = initial ? currentCopy(library.selected)?.scene : undefined;
      host.contentWindow?.postMessage({ type: 'render', ...settings(host, locale.current), scene }, '*');
    };
    const receive = (event: MessageEvent) => {
      if (event.origin !== 'null' || event.source !== host.contentWindow || library.editorKey !== key) return;
      const message = boardMessage(event.data);
      if (message?.type === 'ready') send(true);
      if (message?.type === 'failed') library.notify('invalid');
      if (message?.type === 'loaded') setLoaded(true);
      if (message?.type === 'save') void library.refresh();
      if (message?.type === 'input') library.changeScene(message.scene);
    };
    window.addEventListener('message', receive);
    const observer = new MutationObserver(() => send(false));
    observer.observe(document.documentElement, { attributes: true,
      attributeFilter: ['data-theme', 'class', 'data-theme-mode'] });
    return () => { window.removeEventListener('message', receive); observer.disconnect(); };
  }, [library]);

  useLayoutEffect(() => {
    const host = frame.current;
    if (host && loaded) host.contentWindow?.postMessage({ type: 'render', ...settings(host, language) }, '*');
  }, [language, loaded]);

  return <div className="boards-stage">
    <iframe className="boards-editor" title={t('client.boards.editor')} ref={frame} sandbox="allow-scripts"
      srcDoc={html} onError={() => library.notify('invalid')} />
    {!loaded && library.notice !== 'invalid' && <div className="boards-loading"><Spin /></div>}
  </div>;
}
