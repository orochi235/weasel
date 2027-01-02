import type { Plugin, ViteDevServer } from 'vite';
import { posixResolve } from './posixPath.ts';
import { PROP_ARG_TYPES_EXPORT } from '../csf/propArgTypes.ts';
import { API_EXPORT } from '../story/api.ts';
import { createPropReader, type PropControlsOptions, type PropReader } from './propTypes.ts';
import { mtimeOf, type TypedocDocs, type TypedocHref, typedocSource, withTypedoc } from './typedoc/index.ts';
import { messageOf } from '../messageOf.ts';

/** TypeDoc's JSON, at `file`, as it now reads. */
export interface TypedocReading {
  file: string;
  docs(): TypedocDocs | null;
}

/** Which readings a story module gets. */
export interface StoryExportsOptions {
  controls: boolean;
  api: boolean;
}

/** Where TypeDoc's JSON is, and the page each export it documents is on. */
export interface TypedocOptions {
  /** The JSON `typedoc --json` wrote, relative to the vite root. Default `dist/typedoc.json`. */
  json?: string;
  /** The address of a target's page in the API reference; without it, the panel links to none. */
  href?: TypedocHref;
}

/**
 * `value`, plain JSON data, as a JavaScript literal. It names no global, `JSON` included, since the story module it goes
 * in may bind any name; and a `__proto__` key is written computed, where a plain one would set the prototype.
 */
function literal(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => literal(item ?? null)).join(',')}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  const fields = Object.entries(value).filter(([, field]) => field !== undefined);
  return `{${fields.map(([key, field]) => `${key === '__proto__' ? '["__proto__"]' : JSON.stringify(key)}:${literal(field)}`).join(',')}}`;
}

/**
 * What to append to story module `file`: the argTypes read from its component's props, and its component's API, each
 * as a named export, the API enriched from TypeDoc's output where `typedoc` has some. `sources` are the files those
 * were read from, which an edit to must reach the story.
 */
export function storyExports(
  reader: PropReader,
  file: string,
  fallback: string | undefined,
  { controls, api }: StoryExportsOptions,
  warn: (message: string) => void,
  typedoc?: TypedocReading,
): { code: string; sources: string[] } {
  let code = '';
  const sources: string[] = [];
  if (controls) {
    try {
      const table = reader.read(file);
      // Watched with no control too, since an edit there could make a prop editable.
      if (table) sources.push(...table.sources);
      if (table && Object.keys(table.argTypes).length > 0) code += `\nexport const ${PROP_ARG_TYPES_EXPORT} = ${literal(table.argTypes)};\n`;
    } catch (err) {
      warn(`could not read the props for ${file}: ${messageOf(err)}`);
    }
  }
  if (api) {
    try {
      const live = reader.api(file, fallback);
      const docs = typedoc?.docs() ?? null;
      const read = live && docs ? withTypedoc(live, docs) : live;
      const table = read && {
        props: read.props,
        inherited: read.inherited,
        ref: read.ref,
        ...(read.types ? { types: read.types } : {}),
        ...(read.href ? { href: read.href } : {}),
      };
      code += `\nexport const ${API_EXPORT} = ${literal(table)};\n`;
      if (read) sources.push(...read.sources);
      // Watched only once it exists: vite resolves a watched file as an import, and a missing one fails the story.
      if (read && typedoc && docs && read.component) sources.push(typedoc.file);
    } catch (err) {
      warn(`could not read the API for ${file}: ${messageOf(err)}`);
    }
  }
  return { code, sources };
}

/** How often the dev server checks TypeDoc's JSON for a new write, in milliseconds. */
const TYPEDOC_POLL_MS = 1000;

/**
 * Reloads each story in `served` once the JSON at `file` is no longer the one it was served with, by the modification
 * time `served` holds for it. Polled, because vite's watcher ignores the build's output directory, where the JSON is by
 * default, and a file not there yet. Returns the stop.
 */
function reloadOnTypedoc(server: ViteDevServer, file: string, served: Map<string, number | undefined>): () => void {
  const client = server.environments.client;
  const poll = setInterval(() => {
    if (served.size === 0) return;
    const now = mtimeOf(file);
    for (const [id, before] of served) {
      const mod = now === before ? undefined : client.moduleGraph.getModuleById(id);
      if (!mod) continue;
      served.set(id, now);
      client.reloadModule(mod).catch((err: unknown) => server.config.logger.error(`[forge] ${messageOf(err)}`));
    }
  }, TYPEDOC_POLL_MS);
  poll.unref();
  return () => clearInterval(poll);
}

/**
 * Appends to each story module the argTypes read from the props of its meta's `component`, which the CSF loader merges
 * under the story's own, and the component's API, which its index page shows. `stories` are the story files, as
 * absolute paths; `fallbackOf` names the import standing in for a meta that names no component.
 */
export function propControls(
  stories: () => readonly string[],
  fallbackOf: (file: string) => string | undefined,
  readings: StoryExportsOptions,
  options: PropControlsOptions = {},
  typedocOptions: TypedocOptions | false = {},
): Plugin {
  let root = process.cwd();
  let typedoc: TypedocReading | undefined;
  /** Built on the first story module served, so the TypeScript program costs nothing until a story is opened. */
  let reader: Promise<PropReader | null> | null = null;
  let serving = false;
  let watchOutside: ((paths: readonly string[]) => void) | undefined;
  /** The story modules served with an API reading, and when the TypeDoc JSON each was read with was written. */
  const served = new Map<string, number | undefined>();
  /** Each open server's stop for its TypeDoc poll, oldest first, as a restart opens the new before closing the old. */
  const stops: (() => void)[] = [];
  return {
    name: 'weaselforge:prop-controls',
    configResolved(config) {
      root = config.root;
      serving = config.command === 'serve';
      served.clear();
      reader = null;
      typedoc = undefined;
      if (typedocOptions !== false && readings.api) {
        const file = posixResolve(root, typedocOptions.json ?? 'dist/typedoc.json');
        typedoc = { file, ...typedocSource(file, typedocOptions.href) };
      }
    },
    configureServer(server) {
      const watch = (paths: readonly string[]) => server.watcher.add([...paths]);
      watchOutside = watch;
      const changed = (path: string) => {
        if (/\.[cm]?[jt]sx?$/.test(path)) void reader?.then((props) => props?.filesChanged());
      };
      const unlink = (path: string) => {
        changed(path);
        served.delete(posixResolve(path));
      };
      const stopPoll = typedoc && reloadOnTypedoc(server, typedoc.file, served);
      server.watcher.on('add', changed);
      server.watcher.on('unlink', unlink);
      stops.push(() => {
        stopPoll?.();
        if (watchOutside === watch) watchOutside = undefined;
        server.watcher.off('add', changed);
        server.watcher.off('unlink', unlink);
      });
    },
    closeServer() {
      stops.shift()?.();
    },
    async transform(code, id) {
      if (!stories().includes(id)) return undefined;
      if (!reader) {
        const building: Promise<PropReader | null> = createPropReader(root, stories, options, undefined, watchOutside).catch((err: unknown) => {
          // Dropped, so the story after a fix to what broke it (often tsconfig.json) builds the reader again.
          if (reader === building) reader = null;
          this.warn(`prop controls and the API table are off for this story: the TypeScript reader failed: ${messageOf(err)}`);
          return null;
        });
        reader = building;
      }
      const props = await reader;
      if (!props) return undefined;
      // Taken before the JSON is read, so a write landing in between reloads the story rather than passing for read.
      const written = typedoc && mtimeOf(typedoc.file);
      const added = storyExports(props, id, fallbackOf(id), readings, (message) => this.warn(message), typedoc);
      // A props type imported as a type is not in the module graph, so an edit to it would not reach the story.
      for (const source of new Set(added.sources)) if (!(serving && source === typedoc?.file)) this.addWatchFile(source);
      if (!added.code) return undefined;
      if (serving && typedoc) served.set(id, written);
      return { code: code + added.code, map: null };
    },
  };
}
