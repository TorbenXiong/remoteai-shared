import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { fromByteArray } from 'base64-js';
import { EMPTY_IMAGE } from '../chat/ImageGallery';
import { ImageViewer } from '../chat/ImageViewer';
import { startRecording } from '../chat/dictation/recording';
import { copyText } from '../clipboard';
import { displayText } from '../localization/messages';
import { subscribeInterfaceLanguage } from '../localization/interfaceLanguage';
import { openExternalUrl } from '../platform/openExternalUrl';
import { saveLoungeImage } from '../lounge/saveImage';
import { useMapImageViewer } from './useMapImageViewer';
import type { EditorActions } from './bridge';
import type { MapController } from './controller';
import type { MapLibrary } from './library';
import { librarySession } from './librarySession';
import { checkPickedSize, loadPickedFile, pickerTypes, type ExportFile, type PickRequest } from './editorFiles';
import { editorSession } from './editorSession';
import { MapVoice } from './voice';

async function download({ name, mime, bytes }: ExportFile) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mime }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

function appearance(frame: HTMLIFrameElement) {
  const root = document.documentElement;
  return { text: displayText, size: parseFloat(getComputedStyle(frame).fontSize) || 14,
    dark: root.dataset.theme === 'dark' || root.classList.contains('dark') || root.dataset.themeMode === 'dark' };
}

interface BrowserEditor {
  controller: MapController; frame: HTMLIFrameElement; back(cover?: unknown): void;
  originalImages: boolean; viewImage: EditorActions['viewImage'];
}

function browserEditor({ controller, frame, back, originalImages, viewImage }: BrowserEditor) {
  const send = (data: unknown) => frame.contentWindow?.postMessage(data, '*');
  const assets = controller.options.assets;
  const voice = new MapVoice(controller, startRecording, state => send({ type: 'audio', state }));
  function pick(request: PickRequest) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = request.kind === 'xmind' ? '.xmind' : pickerTypes[request.kind];
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file || !frame.isConnected) return;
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
      await download({ ...file, bytes });
    },
  }, () => appearance(frame));
}

interface PageProps { html: string; onBack(cover?: unknown): void; originalImages?: boolean }
type Props = PageProps & (
  { library: MapLibrary; controller?: never } | { controller: MapController; library?: never }
);

export function MindMapPage(props: Props) {
  return props.library ? <FileBrowser {...props} /> : <MapFrame {...props} />;
}

function FileBrowser({ library, ...props }: PageProps & { library: MapLibrary }) {
  const controller = useSyncExternalStore(library.subscribe, library.current);
  if (!controller) return <MapFrame key="library" {...props} library={library} />;
  return <MapFrame key={controller.file.id} {...props} controller={controller} onBack={cover => library.back(cover)} />;
}

function MapFrame(props: Props) {
  const { controller, library, html, onBack, originalImages = false } = props;
  const { open, current } = useMapImageViewer(controller);
  const frame = useRef<HTMLIFrameElement>(null);
  const back = useRef(onBack);
  back.current = onBack;
  const viewingImage = !!current;
  const wasViewing = useRef(false);
  useLayoutEffect(() => {
    // Removing a modal in the parent document loses keyboard focus inside the sandbox.
    if (!viewingImage && wasViewing.current) frame.current?.contentWindow?.focus();
    wasViewing.current = viewingImage;
  }, [viewingImage]);
  useLayoutEffect(() => {
    const host = frame.current!;
    const editor = controller
      ? browserEditor({ controller, frame: host, back: cover => back.current(cover), originalImages, viewImage: open })
      : librarySession(library, { send: value => host.contentWindow?.postMessage(value, '*'),
        back: () => back.current(), appearance: () => appearance(host) });
    const receive = (event: MessageEvent) => {
      if (event.source === host.contentWindow) editor.receive(event.data);
    };
    const language = subscribeInterfaceLanguage(editor.render);
    const theme = new MutationObserver(editor.render);
    theme.observe(document.documentElement, { attributes: true });
    const recover = () => void (controller ?? library).refresh();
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
  }, [controller, library, open, originalImages]);
  return <section style={{ position: 'relative', flex: '1 1 auto', minHeight: 'min(65vh, 28rem)', height: '100%',
    width: '100%' }}>
    <iframe ref={frame} sandbox="allow-scripts" title={displayText('client.mindMap.title')} srcDoc={html}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, fontSize: 'inherit' }} />
    {controller && current && <ImageViewer key={current.file.hash} {...current.props} mobileTapToClose
      thumbnail={current.props.thumbnail ?? EMPTY_IMAGE} autoLoadOriginal translate={displayText}
      download={saveLoungeImage} load={async options => {
        const { bytes, mime } = await controller.images.original(current.file, options);
        return 'data:' + mime + ';base64,' + fromByteArray(bytes);
      }} />}
  </section>;
}
