import { createContext, useContext, useEffect } from 'react';
import type { LibraryList } from './actions';

/** A host may hand off one file at a time. Use the visible editor's normal import and save checks. */
export interface LibraryFileRequest {
  page: 'notes' | 'mind-map' | 'workbooks';
  accept(importFile: (file: File) => Promise<boolean>): void;
  cancel(): void;
}

export const LibraryFileContext = createContext<LibraryFileRequest | undefined>(undefined);

export function useOpenLibraryFile(list: LibraryList, open?: (file: File) => Promise<boolean>) {
  const request = useContext(LibraryFileContext);
  useEffect(() => {
    if (!request || request.page !== list.kind || !list.active) return;
    if (!list.loaded && list.loadingFailed) return request.cancel();
    if (!list.loaded || list.busy || list.dialog || !open) return;
    request.accept(file => {
      list.tree.clear();
      return open(file);
    });
  }, [list, request, open]);
}
