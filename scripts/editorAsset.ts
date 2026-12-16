import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';

export function editorAsset(name: 'note' | 'board', build: (root: string) => string | Promise<string>): Plugin {
  let source: string;
  let asset: string;
  let base: string;
  return {
    name: 'offline-' + name + '-editor',
    async config(config, { command }) {
      source = await build(config.root ?? process.cwd());
      const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
      const file = command === 'build' ? 'editor-' + hash + '.js' : 'editor.js';
      asset = 'assets/' + name + 's/' + file;
      return { define: { ['import.meta.env.' + name.toUpperCase() + '_EDITOR_ASSET']: JSON.stringify(asset) } };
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
