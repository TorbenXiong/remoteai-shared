import { downloadManager } from '../downloads/manager';
import { downloadBlob } from '../remote-chat/views/fileDownloadTarget';
import type { WorkbookLibrary } from './library';
import { workbookExport, workbookMime, type PickedWorkbook, type WorkbookFiles } from './model';

function browserWorkbook(file: File): PickedWorkbook {
  return { name: file.name, size: file.size, read: async () => new Uint8Array(await file.arrayBuffer()) };
}

/** The editor validates the archive asynchronously. Wait for its acknowledgement before advancing the queue. */
export async function openBrowserWorkbook(library: WorkbookLibrary, file: File) {
  const previous = library.session;
  await library.importFile(async () => browserWorkbook(file));
  const session = library.session;
  if (!session || session === previous) return false;
  if (session.ready) return true;
  return new Promise<boolean>(resolve => {
    const stop = library.subscribe(() => {
      if (library.session === session && !session.ready) return;
      clearTimeout(timeout);
      stop();
      resolve(session.ready);
    });
    // The editor also has a startup timeout. Release the subscription if the account changes meanwhile.
    const timeout = setTimeout(() => { stop(); resolve(false); }, 60_000);
  });
}

function pick(): Promise<PickedWorkbook | undefined> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.xlsx,' + workbookMime;
    input.oncancel = () => resolve(undefined);
    input.onchange = () => {
      const file = input.files?.[0];
      resolve(file && browserWorkbook(file));
    };
    input.click();
  });
}

export function browserWorkbookFiles(owner: string): WorkbookFiles {
  return {
    pick,
    async save(name, bytes) {
      const file = new Blob([bytes.slice().buffer], { type: workbookMime });
      try {
        await downloadManager.addExport(workbookExport(owner, name), file);
      } catch {
        // Quota exhaustion must not also prevent the user from saving an external backup.
        downloadBlob(file, name);
        return 'direct';
      }
      downloadBlob(file, name);
    },
  };
}
