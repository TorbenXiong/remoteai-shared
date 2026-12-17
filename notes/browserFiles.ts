import { useRef } from 'react';
import { useFileDrop } from '../chat/useFileDrop';
import { downloadManager } from '../downloads/manager';
import type { NativeFileDrop } from '../remote-chat/views/composerProps';
import { downloadBlob } from '../remote-chat/views/fileDownloadTarget';
import { isMarkdownFile, markdownMime, type MarkdownFile } from './markdownFiles';
import type { NoteFiles } from './useNoteFiles';
import type { NotesView } from './useNotes';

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
  async save(source, markdown) {
    const file = new Blob([markdown], { type: markdownMime + ';charset=utf-8' });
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
    addFiles: selected => files.importFiles(async () => browserMarkdown(selected)),
    addPaths: native && (async (paths, current) => {
      if (!paths.every(isMarkdownFile)) return library.notify('fileType');
      await files.importFiles(async () => {
        const selected = await native.readFiles(paths);
        return current() ? browserMarkdown(selected) : [];
      });
    }),
    report: () => library.notify('importFailed'),
  });
  return { target, dragging: drop.dragging, handlers: drop.handlers };
}
