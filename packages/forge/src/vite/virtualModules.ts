import type { ViteDevServer } from 'vite';
import type { IndexEntry } from '../story/types.ts';
import { captureEntry, captureFrameEntry } from './capture/entries.ts';
import { frameEntry, shellEntry } from './entries.ts';
import { jsonModule } from './jsonModule.ts';
import { posixResolve } from './posixPath.ts';

export const PREFIX = 'virtual:forge/';

/** Every `virtual:forge/*` module name; `deps.js` is built apart, since it needs the resolver. */
export const MODULES = new Set([
  'index.js',
  'importers.js',
  'deps.js',
  'frame-config.js',
  'shell-config.js',
  'shell-entry.js',
  'frame-entry.js',
  'capture-entry.js',
  'capture-frame-entry.js',
]);

/** The plugin options the modules are written from. */
export interface VirtualModuleOptions {
  stories: readonly string[];
  frameConfig?: string | undefined;
  shellConfig?: string | undefined;
  frameStyles?: readonly string[] | undefined;
}

/** The plugin state the modules are read from, each read when a module loads. */
export interface VirtualModuleState {
  index(): IndexEntry[];
  /** Story files, each with its entries; a file that failed to parse has none. */
  files(): Map<string, IndexEntry[]>;
  root(): string;
  base(): string;
  /** Whether a dev server serves the modules, rather than a build writing them. */
  serving(): boolean;
}

/** The source of every virtual module but `deps.js`, by name. */
export function virtualModules(options: VirtualModuleOptions, src: VirtualModuleState): Record<string, () => string> {
  const configModule = (path: string | undefined) =>
    path ? `export { default } from ${JSON.stringify(posixResolve(src.root(), path))};\n` : 'export default {};\n';
  const frameStyles = () => (options.frameStyles ?? []).map((path) => posixResolve(src.root(), path));
  return {
    'index.js': () => jsonModule(JSON.stringify(src.index())),
    'importers.js': () => {
      const lines = [...src.files()]
        .filter(([, entries]) => entries.length > 0)
        .map(([file]) => `  ${JSON.stringify(file)}: () => import(${JSON.stringify(file)}),`);
      // Vite fetches an updated module at `?t=` its update's timestamp, which holds however the source was made.
      const revision = src.serving() ? `export const revision = Number(/[?&]t=(\\d+)/.exec(import.meta.url)?.[1] ?? 0);\n` : '';
      return `export default {\n${lines.join('\n')}\n};\n${revision}`;
    },
    'frame-config.js': () => configModule(options.frameConfig),
    'shell-config.js': () => configModule(options.shellConfig),
    'shell-entry.js': () => shellEntry(src.base(), options.stories, src.serving()),
    'frame-entry.js': () => frameEntry(frameStyles()),
    'capture-entry.js': () => captureEntry(),
    'capture-frame-entry.js': () => captureFrameEntry(frameStyles()),
  };
}

/** Drops the named virtual modules from every environment's module graph, so each loads afresh. */
export function invalidateVirtual(server: ViteDevServer, names: readonly string[]): void {
  for (const env of Object.values(server.environments)) {
    for (const name of names) {
      const mod = env.moduleGraph.getModuleById(`\0${PREFIX}${name}`);
      if (mod) env.moduleGraph.invalidateModule(mod);
    }
  }
}
