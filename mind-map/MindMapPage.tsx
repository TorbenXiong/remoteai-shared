import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { Button, Space, theme } from 'antd';
import { fromByteArray } from 'base64-js';
import { EMPTY_IMAGE } from '../chat/ImageGallery';
import { ImageViewer } from '../chat/ImageViewer';
import { startRecording } from '../chat/dictation/recording';
import { copyText } from '../clipboard';
import { downloadManager } from '../downloads/manager';
import { hostedFrame } from '../file-preview/hostedFrame';
import { useFrameStartup } from '../file-preview/useFrameStartup';
import { displayText } from '../localization/messages';
import { subscribeInterfaceLanguage } from '../localization/interfaceLanguage';
import { openExternalUrl } from '../platform/openExternalUrl';
import { saveLoungeImage } from '../lounge/saveImage';
import type { NativeFileDrop } from '../remote-chat/views/composerProps';
import { downloadBlob } from '../remote-chat/views/fileDownloadTarget';
import { pickBrowserMap, readBrowserMap, useMapFileDrop } from './browserFiles';
import { useFileSidebar, useFrameSidebar, type FileSidebar } from '../library/useFileSidebar';
import { LibraryWelcome } from '../library/LibrarySidebar';
import { LibraryDialog } from '../library/LibraryDialog';
import { useOpenLibraryFile } from '../library/useOpenLibraryFile';
import { MapSidebar } from './MapSidebar';
import { useMapList } from './useMapList';
import type { FileHost, MapSidebarHost } from './fileSession';
import { useMapImageViewer } from './useMapImageViewer';
import type { EditorActions } from './bridge';
import type { MapController } from './controller';
import type { MapLibrary } from './library';
import { librarySession } from './librarySession';
import { checkPickedSize, loadPickedFile, pickerTypes, type ExportFile, type PickRequest } from './editorFiles';
import { editorSession } from './editorSession';
import { mapExportSource } from './exportDownloads';
import { MapVoice } from './voice';

async function exportMap(owner: string, { name, mime, bytes }: ExportFile) {
  const file = new Blob([bytes], { type: mime });
  await downloadManager.addExport(mapExportSource(owner, name, displayText), file);
  downloadBlob(file, name);
}

function appearance(frame: RefObject<HTMLIFrameElement>) {
  const root = document.documentElement;
  const size = frame.current && parseFloat(getComputedStyle(frame.current).fontSize);
  return { text: displayText, size: size || 14,
    dark: root.dataset.theme === 'dark' || root.classList.contains('dark') || root.dataset.themeMode === 'dark' };
}

interface BrowserEditor {
  controller: MapController; frame: RefObject<HTMLIFrameElement>; back(cover?: unknown): void;
  download: EditorActions['download'];
  files?: FileHost;
  originalImages: boolean; viewImage: EditorActions['viewImage'];
}

function browserEditor({ controller, frame, back, originalImages, viewImage, files, download }: BrowserEditor) {
  const send = (data: unknown) => frame.current?.contentWindow?.postMessage(data, '*');
  const assets = controller.options.assets;
  const voice = new MapVoice(controller, startRecording, state => send({ type: 'audio', state }));
  function pick(request: PickRequest) {
    const host = frame.current;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = request.kind === 'xmind' ? '.xmind' : pickerTypes[request.kind];
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || !host?.isConnected) return;
      try {
        checkPickedSize(request.kind, file.size, controller.fileLimit);
        const bytes = new Uint8Array(await file.arrayBuffer());
        await loadPickedFile(controller, request, { name: file.name, mime: file.type, bytes }, send);
      } catch (error) { controller.report(error); }
    };
    input.click();
  }
  return editorSession(controller, {
    send, back, pick, download, voice, link: openExternalUrl, copy: copyText,
    viewImage,
    thumbnail: async file => {
      if (!originalImages) return controller.images.thumbnail(file);
      const { bytes, mime } = await controller.images.original(file);
      return new Blob([new Uint8Array(bytes)], { type: mime });
    },
    open: async file => {
      const bytes = await assets.read(file.hash);
      if (!bytes) throw new Error('client.mindMap.invalid');
      downloadBlob(new Blob([bytes], { type: file.mime }), file.name);
    },
  }, () => appearance(frame), files);
}

interface PageProps {
  html: string; onBack(cover?: unknown): void; originalImages?: boolean; nativeDrop?: NativeFileDrop;
  downloadOwner: string; active?: boolean; mobile?: boolean;
}
type Props = PageProps & (
  { library: MapLibrary; controller?: never } | { controller: MapController; library?: never }
);
type FrameProps = Props & { owner?: MapLibrary; sidebar?: MapSidebarHost; fileSidebar?: FileSidebar };

export function MindMapPage(props: Props) {
  return props.library ? <FileBrowser {...props} /> : <MapFrame {...props} />;
}

function FileBrowser({ library, ...props }: PageProps & { library: MapLibrary }) {
  const { mobile = false, active = true } = props;
  const view = useMapList(library, active, props.onBack);
  const { current, list, sidebar, files } = view;
  const fileSidebar = useFileSidebar(mobile, list.selected, files && (() => files.closeFile()));
  const { token } = theme.useToken();
  const page = useRef<HTMLElement>(null);
  const drop = useMapFileDrop(page, view, props.nativeDrop);
  useOpenLibraryFile(list, files && (async file => {
    await files.dropFile(file);
    return !!library.current() && library.current() !== current;
  }));
  const className = 'library-page mind-map-page' + (mobile ? ' notes-mobile' : '');
  return <section className={className} hidden={!active} ref={page} aria-label={list.title}
    data-list-ready={!current && !!view.files && !library.syncing}
    style={{ fontSize: mobile ? undefined : token.fontSize }} {...drop.handlers}>
    {(!mobile || !current) && <MapSidebar view={view} mobile={mobile} sidebar={fileSidebar} />}
    <div className={mobile && !current ? 'map-background' : 'notes-workspace map-space'}>
      {current ? <MapFrame key={current.file.id} {...props} controller={current} sidebar={sidebar}
        fileSidebar={fileSidebar} owner={library} onBack={cover => library.back(cover)} />
        : <>
          {!mobile && <LibraryWelcome view={list} />}
          <MapFrame key="library" {...props} library={library} sidebar={sidebar} />
        </>}
    </div>
    {list.dialog && <LibraryDialog dialog={list.dialog} mobile={mobile} />}
    {drop.dragging && <div className="notes-drop"><span>{displayText('client.mindMap.dropMap')}</span></div>}
  </section>;
}

function useMapFrame(props: FrameProps) {
  const { controller, library, onBack, originalImages = false, nativeDrop, downloadOwner, sidebar } = props;
  const owner = props.owner ?? library;
  const { phase, ready, retry, waitForReply } = useFrameStartup();
  const failed = phase === 'failed';
  // Keep the frame and its drafts, but release the editor session (including the microphone) while away.
  // A tab switch during startup must still allow the frame's one-time ready message through.
  const paused = props.active === false && phase === 'ready';
  const { open, current } = useMapImageViewer(controller);
  const frame = useRef<HTMLIFrameElement>(null);
  useFrameSidebar(frame, props.fileSidebar, !!owner && !!controller && !paused && phase === 'ready');
  const back = useRef(onBack);
  back.current = onBack;
  const viewingImage = !!current;
  const wasViewing = useRef(false);
  useLayoutEffect(() => {
    // Removing a modal in the parent document loses keyboard focus inside the sandbox.
    if (!viewingImage && wasViewing.current) frame.current?.contentWindow?.focus();
    wasViewing.current = viewingImage;
  }, [viewingImage]);
  // Reuse the editor's last document reference so resuming cannot reset selection and undo history.
  const editor = useMemo(() => {
    const send = (value: unknown) => frame.current?.contentWindow?.postMessage(value, '*');
    const download = (file: ExportFile) => exportMap(downloadOwner, file);
    const files = owner && { library: owner, controller, send, download, sidebar, text: displayText,
      pick: pickBrowserMap, readDrop: readBrowserMap, nativeDrop: !!nativeDrop };
    return controller
      ? browserEditor({ controller, frame, back: cover => back.current(cover), originalImages,
        viewImage: open, files, download })
      : librarySession({ files: files!, appearance: () => appearance(frame) });
  }, [controller, owner, open, originalImages, nativeDrop, downloadOwner, sidebar]);
  useLayoutEffect(() => {
    const host = frame.current;
    if (!host || failed || paused) return;
    const receive = (event: MessageEvent) => {
      if (!host.isConnected || event.source !== host.contentWindow) return;
      if (event.data?.type === 'ready') ready();
      editor.receive(event.data);
    };
    const language = subscribeInterfaceLanguage(editor.render);
    const theme = new MutationObserver(editor.render);
    theme.observe(document.documentElement, { attributes: true });
    const recover = () => { void controller?.refresh(); void owner?.refresh(); };
    window.addEventListener('message', receive);
    window.addEventListener('online', recover);
    const close = editor.open();
    return () => {
      close();
      language();
      theme.disconnect();
      window.removeEventListener('online', recover);
      window.removeEventListener('message', receive);
    };
  }, [controller, owner, editor, failed, paused, ready]);
  return { phase, frame, current, failed, retry, waitForReply };
}

function MapFrame(props: FrameProps) {
  const { controller, html, onBack, active = true } = props;
  const srcDoc = useMemo(() => hostedFrame(html), [html]);
  const { phase, frame, current, failed, retry, waitForReply } = useMapFrame(props);
  const decoding = !!props.library && !failed;
  return <section className={decoding ? 'map-decoder' : 'map-frame'} hidden={!active} aria-hidden={decoding}
    style={props.sidebar ? undefined : { position: 'relative', flex: 1, width: '100%', height: '100%' }}>
    {failed ? <Space direction="vertical" align="center" style={{ maxWidth: 400, textAlign: 'center' }}>
      <strong>{displayText('client.mindMap.title')}</strong>
      <div role="alert">{displayText('client.mobile.couldNotOpenThePageTryAgainLater')}</div>
      <Space wrap>
        <Button onClick={() => onBack()}>{displayText('client.mobile.back')}</Button>
        <Button type="primary" onClick={retry}>{displayText('client.terminal.retry')}</Button>
      </Space>
    </Space> : <iframe ref={frame} sandbox="allow-scripts" title={displayText('client.mindMap.title')}
      srcDoc={srcDoc} onLoad={waitForReply} tabIndex={decoding ? -1 : undefined}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, fontSize: 'inherit',
        visibility: phase === 'ready' && !decoding ? 'visible' : 'hidden' }} />}
    {!failed && phase !== 'ready' && <span role="status">{displayText('client.projectBrowser.loading')}</span>}
    {active && controller && current && <ImageViewer key={current.file.hash} {...current.props} mobileTapToClose
      thumbnail={current.props.thumbnail ?? EMPTY_IMAGE} autoLoadOriginal translate={displayText}
      download={saveLoungeImage} load={async options => {
        const { bytes, mime } = await controller.images.original(current.file, options);
        return 'data:' + mime + ';base64,' + fromByteArray(bytes);
      }} />}
  </section>;
}
