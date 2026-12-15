/// <reference path="../scripts/build-note-editor.d.mts" />
import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';
import { buildNoteEditor } from '../scripts/build-note-editor.mjs';

export function notesPlugin(): Plugin {
  let source: string;
  let asset: string;
  let base: string;
  return {
    name: 'offline-note-editor',
    config(config, { command }) {
      source = buildNoteEditor(config.root ?? process.cwd());
      const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
      asset = command === 'build' ? `assets/notes/editor-${hash}.js` : 'assets/notes/editor.js';
      return { define: { 'import.meta.env.NOTE_EDITOR_ASSET': JSON.stringify(asset) } };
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
