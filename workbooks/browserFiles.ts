import { downloadManager } from '../downloads/manager';
import { downloadBlob } from '../remote-chat/views/fileDownloadTarget';
import { workbookExport, workbookMime, type PickedWorkbook, type WorkbookFiles } from './model';

function pick(): Promise<PickedWorkbook | undefined> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.xlsx,' + workbookMime;
    input.oncancel = () => resolve(undefined);
    input.onchange = () => {
      const file = input.files?.[0];
      resolve(file && { name: file.name, size: file.size, read: async () => new Uint8Array(await file.arrayBuffer()) });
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
