import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import type { Plugin } from 'vite';

async function build(root: URL): Promise<string> {
  // Exported test workspaces also run the desktop config. They carry the exact audited editor asset.
  const snapshot = new URL('editor.txt', root);
  if (existsSync(snapshot)) return readFile(snapshot, 'utf8');
  const entry = new URL('scripts/build.mjs', root);
  const local: { buildEditor(): Promise<string> } = await import(entry.href);
  return local.buildEditor();
}

/** Keep the editor out of the app's startup graph. Both hosts serve the same offline script. */
export function workbookPlugin(root: URL): Plugin {
  let source: string;
  let asset: string;
  let base: string;
  return {
    name: 'local-workbook-editor',
    async config(_, { command }) {
      source = await build(root);
      const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
      asset = command === 'build' ? `assets/workbooks/editor-${hash}.js` : 'assets/workbooks/editor.js';
      return { define: { 'import.meta.env.WORKBOOK_EDITOR_ASSET': JSON.stringify(asset) } };
    },
    configResolved(config) { base = config.base; },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split('?')[0] !== base + asset) return next();
        response.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        response.setHeader('Cache-Control', 'no-store');
        response.end(source);
      });
    },
    generateBundle() { this.emitFile({ type: 'asset', fileName: asset, source }); },
  };
}
