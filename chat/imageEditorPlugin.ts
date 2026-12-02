import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';
import { IMAGE_EDITOR_ASSET } from './imageEditorAsset';
import { imageEditorScript } from './imageEditorScript';

/** Package the trusted editor as a same-origin asset, without allowing inline scripts in the host. */
export function imageEditorPlugin(): Plugin {
  const source = `const config = JSON.parse(document.getElementById('image-editor-config').textContent);\n`
    + imageEditorScript;
  const digest = createHash('sha256').update(source).digest('hex').slice(0, 16);
  const builtAsset = `assets/image-editor-${digest}.js`;
  let base = '/';
  return {
    name: 'chat-image-editor',
    config(_, { command }) {
      if (command === 'build') return { define: { 'import.meta.env.IMAGE_EDITOR_ASSET': JSON.stringify(builtAsset) } };
    },
    configResolved(config) { base = config.base; },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split('?')[0] !== `${base}${IMAGE_EDITOR_ASSET}`) { next(); return; }
        response.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        response.setHeader('Cache-Control', 'no-store');
        response.end(source);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: builtAsset, source });
    },
  };
}
