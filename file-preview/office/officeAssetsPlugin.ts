/// <reference path="../../scripts/build-office-script.d.mts" />
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { buildOfficeScript } from '../../scripts/build-office-script.mjs';

/** A classic script can execute inside an opaque iframe without granting it an application origin. */
export function officeAssetsPlugin(): Plugin {
  const entries = {
    docx: './docxFrame.ts',
    pptx: './pptxFrame.ts',
  };
  let dev = false;
  let base = '/';
  const entriesByUrl = new Map<string, string>();
  return {
    name: 'office-preview-assets',
    configResolved(config) { dev = config.command === 'serve'; base = config.base; },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const key = request.url?.split('?')[0];
        const entry = key && entriesByUrl.get(key);
        if (!entry) return next();
        try {
          response.setHeader('Content-Type', 'text/javascript');
          response.end(await buildOfficeScript(entry));
        } catch (error) { next(error); }
      });
    },
    async load(id) {
      if (!id.endsWith('?office-script')) return;
      const entry = id.split('?')[0];
      const format = Object.entries(entries).find(([, file]) => entry.endsWith(file.slice(1)))?.[0];
      if (!format) throw new Error('Unknown Office renderer');
      if (dev) {
        const url = `${base}office-preview/${format}.js`;
        entriesByUrl.set(url, resolve(entry));
        return `export default ${JSON.stringify(url)}`;
      }
      const asset = this.emitFile({ type: 'asset', name: `office-${format}.js`, source: await buildOfficeScript(entry) });
      return `export default import.meta.ROLLUP_FILE_URL_${asset}`;
    },
  };
}
