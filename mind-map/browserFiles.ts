import { useEffect, type RefObject } from 'react';
import { useFileDrop } from '../chat/useFileDrop';
import type { NativeFileDrop } from '../remote-chat/views/composerProps';
import { checkMapFile, mapFilePattern, mapFileTypes } from './rmind';

export async function readBrowserMap(file: unknown) {
  if (!(file instanceof File)) throw new Error('client.mindMap.mapFileType');
  checkMapFile(file.name, file.size);
  return { name: file.name, mime: file.type, bytes: new Uint8Array(await file.arrayBuffer()) };
}

export async function pickBrowserMap() {
  const file = await new Promise<File | undefined>(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = mapFileTypes;
    input.onchange = () => resolve(input.files?.[0]);
    input.oncancel = () => resolve(undefined);
    input.click();
  });
  if (file) return readBrowserMap(file);
}

// Tauri intercepts system file drops before they reach the iframe. Send a File, never a local path.
export function useMapFileDrop(frame: RefObject<HTMLIFrameElement>, scope: string, native?: NativeFileDrop) {
  const send = (value: unknown) => frame.current?.contentWindow?.postMessage(value, '*');
  const deliver = (files: File[]) => {
    if (files.length === 1) send({ type: 'nativeMapDrop', file: files[0] });
    else send({ type: 'hint', key: 'mapFileType' });
  };
  const { dragging } = useFileDrop({
    target: frame, scope, active: !!native, disabled: false, subscribe: native?.subscribe,
    addFiles: deliver,
    addPaths: native && (async (paths, current) => {
      if (paths.length !== 1 || !mapFilePattern.test(paths[0])) return deliver([]);
      const files = await native.readFiles(paths);
      if (current()) deliver(files);
    }),
    report: () => send({ type: 'hint', key: 'fileError' }),
  });
  useEffect(() => {
    if (native) frame.current?.contentWindow?.postMessage({ type: 'mapDrag', dragging }, '*');
  }, [dragging, frame, native]);
}
