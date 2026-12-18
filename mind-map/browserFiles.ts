import type { RefObject } from 'react';
import type { MapListView } from './useMapList';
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

// Subscribe once for the whole page. Native drops on the editor and browser drops on the sidebar
// both use the visible session. The sandbox handles browser drops directly on the canvas.
export function useMapFileDrop(target: RefObject<HTMLElement>, view: MapListView, native?: NativeFileDrop) {
  const { files, list, sidebar } = view;
  const deliver = (items: File[], element: Element | null) => {
    if (items.length !== 1) return sidebar.hint('mapFileType');
    const folder = element?.closest<HTMLElement>('[data-note-drop]')?.dataset.noteDrop;
    list.tree.clear();
    return files?.dropFile(items[0], folder);
  };
  return useFileDrop({
    target, scope: view.library.options.scope, active: list.active && !!files,
    disabled: !!list.dialog || list.busy, subscribe: native?.subscribe, addFiles: deliver,
    addPaths: native && (async (paths, current, element) => {
      if (paths.length !== 1 || !mapFilePattern.test(paths[0])) return sidebar.hint('mapFileType');
      const items = await native.readFiles(paths);
      if (current()) await deliver(items, element);
    }),
    report: () => sidebar.hint('fileError'),
  });
}
