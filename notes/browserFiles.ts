import { useRef } from 'react';
import { useFileDrop } from '../chat/useFileDrop';
import { downloadManager } from '../downloads/manager';
import type { NativeFileDrop } from '../remote-chat/views/composerProps';
import { downloadBlob } from '../remote-chat/views/fileDownloadTarget';
import { archiveMime, isMarkdownFile, markdownMime, type MarkdownFile } from './markdownFiles';
import type { NoteFiles } from './useNoteFiles';
import type { NotesView } from './useNotes';
import { rootFolder } from './tree';

const dropFolder = (target: Element | null) =>
  target?.closest<HTMLElement>('[data-note-drop]')?.dataset.noteDrop ?? rootFolder;

export function browserMarkdown(files: File[]): MarkdownFile[] {
  return files.map(file => ({
    name: file.name, size: file.size, read: async () => new Uint8Array(await file.arrayBuffer()),
  }));
}

export const browserNoteFiles: NoteFiles = {
  pick: () => new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = '.md,.markdown,text/markdown';
    input.onchange = () => resolve(browserMarkdown(Array.from(input.files ?? [])));
    input.oncancel = () => resolve([]);
    input.click();
  }),
  async save(source, data) {
    const type = typeof data === 'string' ? markdownMime + ';charset=utf-8' : archiveMime;
    const file = new Blob([data], { type });
    await downloadManager.addExport(source, file);
    downloadBlob(file, source.path);
    return 'saved';
  },
};

export function useNoteDrop(view: NotesView, native?: NativeFileDrop) {
  const target = useRef<HTMLElement>(null);
  const { active, files, library } = view;
  const drop = useFileDrop({
    target, active, scope: library.options.scope, disabled: files.busy || !library.loaded || !!view.dialog,
    subscribe: native?.subscribe,
    addFiles: (selected, hit) => files.importFiles(async () => browserMarkdown(selected), dropFolder(hit)),
    addPaths: native && (async (paths, current, hit) => {
      if (!paths.every(isMarkdownFile)) return library.notify('fileType');
      await files.importFiles(async () => {
        const selected = await native.readFiles(paths);
        return current() ? browserMarkdown(selected) : [];
      }, dropFolder(hit));
    }),
    report: () => library.notify('importFailed'),
  });
  return { target, dragging: drop.dragging, handlers: drop.handlers };
}
