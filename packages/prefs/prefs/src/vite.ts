/**
 * @weasel-js/prefs/vite — a Vite plugin serving prefs schemas' defaults as a
 * stylesheet. Vite is an optional peer of this package; nothing else loads it.
 *
 * @packageDocumentation
 */
import { getOwn } from '@weasel-js/registry';
import { resolve } from 'node:path';
import type { Environment, Plugin, ResolvedConfig } from 'vite';
import { flatPlugins, trackClientPlugin } from './appPlugins';
import { prefsCss, type PrefsCssOptions } from './css';
import { createDefaultsSource } from './defaultsSource';
import { importSchemaModule } from './schemaModule';
import type { PrefGroup } from '@weasel-js/prefs-schema';

const ID = 'virtual:weasel-prefs.css';
const RESOLVED = `\0${ID}`;
const NAME = 'weasel-prefs-css';

/** Options for {@link weaselPrefsCss}. */
export interface WeaselPrefsCssOptions {
  /** Each schema to write: the module, as a path from Vite's root, and the name it exports its `PrefGroup` under. */
  schemas: Record<string, string>;
  /** How each schema is written, as `prefsCss` takes it. */
  css?: PrefsCssOptions;
}

/**
 * Serves `virtual:weasel-prefs.css`: every schema's `prefsCss` at its
 * defaults, in the order `schemas` lists them, through Vite's own CSS
 * pipeline. Import it once (`import 'virtual:weasel-prefs.css'`). Schemas are
 * loaded in Node through Vite, resolving as the app's client does, so they may
 * be TypeScript, a package gives them the export it gives the app: its
 * `browser` one, where it has one, and the app's own plugins resolve, load, and
 * transform what they import. One that needs a browser as it loads fails
 * the sheet. In dev, saving a schema module or anything it imports rewrites
 * the sheet.
 */
export function weaselPrefsCss(options: WeaselPrefsCssOptions): Plugin {
  // By config, since one plugin may serve several at once, each with a sheet of its own.
  const served = new WeakMap<ResolvedConfig, Served>();
  const servedFor = (environment: Pick<Environment, 'getTopLevelConfig'>): Served => {
    const config = environment.getTopLevelConfig();
    let state = served.get(config);
    if (!state) served.set(config, (state = { config, sheet: null, files: new Set(), failed: false }));
    return state;
  };
  const appPlugins = new WeakSet<Plugin>();

  const start = (config: ResolvedConfig): Sheet => {
    const read = new Set<string>();
    return { read, css: buildSheet(config, appPlugins, options, read) };
  };
  const watch = (state: Served, watcher: { addWatchFile(file: string): void }, read: Set<string>): void => {
    state.files = read;
    for (const file of read) watcher.addWatchFile(file);
  };

  return {
    name: NAME,
    async config({ plugins }) {
      // Only here are they apart from the ones Vite adds, which the schemas' environment has its own of.
      for (const plugin of await flatPlugins(plugins)) {
        if (plugin.name === NAME) continue;
        appPlugins.add(plugin);
        trackClientPlugin(plugin);
      }
    },
    resolveId(id) {
      return id === ID ? RESOLVED : undefined;
    },
    async load(id) {
      if (id !== RESOLVED) return undefined;
      const state = servedFor(this.environment);
      for (;;) {
        const pending = (state.sheet ??= start(state.config));
        try {
          const css = await pending.css;
          // A file it read changed while it built: build again rather than serve and keep the earlier value.
          if (state.sheet !== pending) continue;
          watch(state, this, pending.read);
          state.failed = false;
          return css;
        } catch (error) {
          if (state.sheet !== pending) continue;
          state.sheet = null;
          // Watch what it read before it failed, so fixing it rebuilds the sheet.
          watch(state, this, pending.read);
          state.failed = true;
          throw error;
        }
      }
    },
    watchChange(id) {
      const state = servedFor(this.environment);
      if (state.files.has(id) || state.sheet?.read.has(id)) state.sheet = null;
    },
    // Vite ties the schema's files to the sheet only once it has loaded, and a page whose import of it failed never ran:
    // without a reload, one stays in error after the fix. A file created may be the one an import did not find.
    hotUpdate({ file, type }) {
      const { failed, files } = servedFor(this.environment);
      if (!failed || this.environment.name !== 'client') return;
      if (type === 'create' || files.has(file)) this.environment.hot.send({ type: 'full-reload' });
    },
  };
}

/** What the plugin holds for one Vite config it serves. */
interface Served {
  config: ResolvedConfig;
  sheet: Sheet | null;
  /** The files the last sheet to finish read. */
  files: Set<string>;
  failed: boolean;
}

/** A sheet being built: the files read so far, and its CSS once built. */
interface Sheet {
  read: Set<string>;
  css: Promise<string>;
}

/** Every schema's `prefsCss`, adding each file it reads to `read` as it goes, the schema modules first. */
async function buildSheet(config: ResolvedConfig, appPlugins: WeakSet<Plugin>, options: WeaselPrefsCssOptions, read: Set<string>): Promise<string> {
  const parts: string[] = [];
  const files = Object.entries(options.schemas).map(([id, name]) => [id, name, resolve(config.root, id)] as const);
  for (const [, , file] of files) read.add(file);
  for (const [id, name, file] of files) {
    const module = await importSchemaModule(config, appPlugins, file, read);
    const schema = getOwn(module, name) as PrefGroup | undefined;
    if (!schema || typeof schema !== 'object' || !('children' in schema)) {
      throw new Error(`[weasel-prefs] ${id} exports no PrefGroup named "${name}"`);
    }
    parts.push(prefsCss(createDefaultsSource(schema), options.css));
  }
  return parts.join('\n\n');
}
