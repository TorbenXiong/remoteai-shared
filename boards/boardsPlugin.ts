import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { editorAsset } from '../scripts/editorAsset';

export function boardsPlugin(root: URL) {
  return editorAsset('board', async () => {
    const snapshot = new URL('editor.txt', root);
    if (existsSync(snapshot)) return readFile(snapshot, 'utf8');
    const local: { buildEditor(): Promise<string> } = await import(new URL('scripts/build.mjs', root).href);
    return local.buildEditor();
  });
}
