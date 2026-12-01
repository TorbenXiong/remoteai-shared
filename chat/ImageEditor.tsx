import { remoteErrorText } from '../localization/errors';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Modal, theme } from 'antd';
import { editedImageMessage, imageEditorHtml, type ImageEditorOutputLimits } from './imageEditorHtml';
import { IMAGE_EDITOR_ASSET } from './imageEditorAsset';
import type { ConnectionMode } from '../remote-chat/protocol';
import { darkColors, type ThemeMode } from '../theme/mode';
import { useDocumentThemeMode } from '../theme/useDocumentThemeMode';
import './imageEditor.css';

export function ImageEditor({ dataUrl, save, close, translate: t, language, mode, themeMode: override, outputLimits, zIndex }: {
  dataUrl: string; save: (dataUrl: string) => void; close: () => void;
  translate: (text: string) => string; language: string; mode?: ConnectionMode; themeMode?: ThemeMode;
  outputLimits?: ImageEditorOutputLimits; zIndex?: number;
}) {
  const hostTheme = useDocumentThemeMode();
  const { token } = theme.useToken();
  const themeMode = override ?? hostTheme;
  const frame = useRef<HTMLIFrameElement>(null);
  const initialTheme = useRef(themeMode);
  const html = useMemo(() => imageEditorHtml(dataUrl, t, language, {
    scriptUrl: new URL(`${import.meta.env.BASE_URL}${IMAGE_EDITOR_ASSET}`, document.baseURI).href, mode,
    themeMode: initialTheme.current, outputLimits,
  }), [dataUrl, t, language, mode, outputLimits]);
  const [error, setError] = useState('');
  // The iframe follows host typography without reloading its unsaved annotations.
  const syncAppearance = useCallback(() => {
    const root = frame.current?.contentDocument?.documentElement;
    if (!root) return;
    root.dataset.theme = themeMode;
    const properties = {
      '--editor-font-size': `${token.fontSize}px`, '--editor-font-family': token.fontFamily,
      '--editor-line-height': String(token.lineHeight), '--editor-title-size': `${token.fontSizeHeading5}px`,
      '--editor-title-line-height': String(token.lineHeightHeading5), '--editor-small-size': `${token.fontSizeSM}px`,
      '--editor-control-height': `${token.controlHeight}px`,
    };
    Object.entries(properties).forEach(([name, value]) => root.style.setProperty(name, value));
  }, [themeMode, token]);
  useLayoutEffect(syncAppearance, [syncAppearance]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || typeof event.data !== 'string') return;
      try {
        if (event.data === '{"type":"cancel"}') { close(); return; }
        const dataUrl = editedImageMessage(event.data, mode);
        if (!dataUrl) return;
        save(dataUrl);
        close();
      } catch { setError(t("client.chat.imageNotSavedTryFewerAnnotationsOrImages")); }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [save, close, t, mode]);
  const loaded = () => {
    const editorDocument = frame.current?.contentDocument;
    syncAppearance();
    if (editorDocument?.documentElement.dataset.editorInitialized !== 'true') {
      editorDocument?.getElementById('cancel')?.addEventListener('click', close, { once: true });
      setError(t("client.shared.couldNotEditThisImageOpenItAgainToRetry"));
    }
  };
  // Browser menus use a separate native popup. Keep the editor with its asset protocol and
  // message listener in the application window; the browser surface is hidden while it is open.
  return <Modal open centered getContainer={() => document.body} zIndex={zIndex} footer={null} title={null}
    closable={{ 'aria-label': t("client.shared.closeImage") }} maskClosable={false}
    onCancel={close} width="calc(100vw - 40px)" className="chat-image-editor"
    wrapClassName="chat-image-editor-wrap" destroyOnClose
    styles={themeMode === 'dark' ? {
      content: { background: darkColors.canvas, color: darkColors.ink },
    } : undefined}
    transitionName="" maskTransitionName="">
    {/* Only our own editor and validated image data are embedded. Keeping the local origin lets
        Chromium deliver pointer gestures reliably; the document CSP only permits local images and scripts. */}
    <iframe ref={frame} title={t("client.chat.annotateImage.46176b")} srcDoc={html} sandbox="allow-scripts allow-same-origin" onLoad={loaded} />
    {!!error && <p role="alert" style={themeMode === 'dark' ? { color: darkColors.danger } : undefined}>{remoteErrorText(error)}</p>}
  </Modal>;
}
