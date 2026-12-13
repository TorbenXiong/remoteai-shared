import { useLayoutEffect, useRef } from 'react';
import { startRecording } from '../chat/dictation/recording';
import { copyText } from '../clipboard';
import { displayText } from '../localization/messages';
import { subscribeInterfaceLanguage } from '../localization/interfaceLanguage';
import { openExternalUrl } from '../platform/openExternalUrl';
import { browserThumbnail } from './browserThumbnail';
import type { MapController } from './controller';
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

function browserEditor(controller: MapController, frame: HTMLIFrameElement, back: () => void) {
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
    thumbnail: (file, mime) => browserThumbnail(assets, file, mime),
    open: async file => {
      const bytes = await assets.read(file.hash);
      if (!bytes) throw new Error('client.mindMap.invalid');
      await download({ ...file, bytes });
    },
  }, () => {
    const root = document.documentElement;
    return { text: displayText, size: parseFloat(getComputedStyle(frame).fontSize) || 14,
      dark: root.dataset.theme === 'dark' || root.classList.contains('dark') || root.dataset.themeMode === 'dark' };
  });
}

export function MindMapPage({ controller, html, onBack }: { controller: MapController; html: string; onBack(): void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const back = useRef(onBack);
  back.current = onBack;
  useLayoutEffect(() => {
    const host = frame.current!;
    const editor = browserEditor(controller, host, () => back.current());
    const receive = (event: MessageEvent) => {
      if (event.source === host.contentWindow) editor.receive(event.data);
    };
    const language = subscribeInterfaceLanguage(editor.render);
    const theme = new MutationObserver(editor.render);
    theme.observe(document.documentElement, { attributes: true });
    const recover = () => void controller.refresh();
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
  }, [controller]);
  return <section style={{ position: 'relative', flex: '1 1 auto', minHeight: 'min(65vh, 28rem)', height: '100%',
    width: '100%' }}>
    <iframe ref={frame} sandbox="allow-scripts" title={displayText('client.mindMap.title')} srcDoc={html}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, fontSize: 'inherit' }} />
  </section>;
}
