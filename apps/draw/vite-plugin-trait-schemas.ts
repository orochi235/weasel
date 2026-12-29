/**
 * Dev/build Vite plugin that runs a ts-morph extractor over the kit source
 * and exposes the resulting `TraitSchemaIndex` via the virtual module
 *
 *   import schemas from 'virtual:weasel-trait-schemas';
 *
 * The Bundle Inspector renders schema panels from this index.
 */
import type { Plugin, ViteDevServer } from 'vite';
import { resolve } from 'node:path';
import { extractTraitSchemas } from './vite-plugin-trait-schemas/extract.ts';
import type { TraitSchemaIndex } from './src/dev/traitSchemas.types.ts';

const VIRTUAL_ID = 'virtual:weasel-trait-schemas';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

export interface TraitSchemasPluginOptions {
  /** Absolute path to the repo root (passed in from the Vite config). */
  readonly repoRoot: string;
}

export function traitSchemasPlugin(opts: TraitSchemasPluginOptions): Plugin {
  let cached: TraitSchemaIndex | null = null;
  let server: ViteDevServer | null = null;

  let watched: ReadonlySet<string> = new Set();

  const compute = (): TraitSchemaIndex => {
    if (!cached) {
      const { index, files } = extractTraitSchemas(opts.repoRoot);
      cached = index;
      watched = files;
      server?.watcher.add([...files]);
    }
    return cached;
  };

  return {
    name: 'weasel:trait-schemas',
    configureServer(s) {
      server = s;
      if (watched.size) s.watcher.add([...watched]);
      const refresh = (file: string) => {
        if (!watched.has(resolve(file))) return;
        cached = null;
        const mod = s.moduleGraph.getModuleById(RESOLVED_ID);
        if (!mod) return;
        s.moduleGraph.invalidateModule(mod);
        void s.reloadModule(mod);
      };
      for (const event of ['change', 'add', 'unlink'] as const) s.watcher.on(event, refresh);
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
      return null;
    },
    load(id) {
      if (id !== RESOLVED_ID) return null;
      const index = compute();
      // Emit as a JSON-serializable default export. `JSON.stringify` keeps
      // the module small and avoids re-parsing TS.
      return `export default ${JSON.stringify(index)};\n`;
    },
  };
}
