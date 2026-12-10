import type { ResolveImport } from './componentGraph.ts';
import { foreignStories } from './foreignStories.ts';
import type { ForeignCallee } from './indexFile.ts';
import type { ForeignStories } from './nativeExports.ts';
import { packageRootOf } from './packageName.ts';
import { createTracer } from './trace.ts';

export interface WrapperResolution {
  /** The callees that are forge's `meta` or `story`. */
  wrappers: Map<string, 'meta' | 'story'>;
  /** What following the file's imports found each one to be: a story, a function returning one, or neither. */
  foreign: ForeignStories;
  /** Every file read to decide it, so an edit to one can re-decide it. */
  reads: Set<string>;
  /** Whether an import on the way resolved to nothing, so a file added later could change the answer. */
  unresolved: boolean;
  /** Each path an import on the way was resolved from, as `importBase` reads it, so a file added there can change the answer. */
  bases: Set<string>;
}

export const NO_FOREIGN: ForeignStories = { values: {}, calls: {}, reexports: {}, specs: {} };

/** Whether two resolutions index a file the same way. */
export function sameResolution(a: WrapperResolution | undefined, b: WrapperResolution): boolean {
  const key = (r: WrapperResolution | undefined) => JSON.stringify([[...(r?.wrappers ?? [])].sort(), r?.foreign ?? NO_FOREIGN]);
  return key(a) === key(b);
}

/**
 * Decides which of a story file's foreign callees are forge's own `meta` or `story`, by following each import and
 * re-export to the function it names and comparing that with the one `@weasel-js/forge` exports; then, for a file
 * whose meta is forge's, what the other imports its exports rest on are. Unlike the component graph this follows
 * into `node_modules`, where a consumer's copy of forge lives. Each file is parsed once per resolver, so a fresh one
 * sees fresh source. `code`, where given, is the story file's source as the caller indexes it, read in place of `read`'s.
 */
export function createWrapperResolver(read: (file: string) => string) {
  const tracer = createTracer(read);

  return async (file: string, callees: readonly ForeignCallee[], resolve: ResolveImport, code?: string): Promise<WrapperResolution> => {
    const trace = tracer(resolve, code === undefined ? undefined : { file, code });
    const readFile = code === undefined ? read : (path: string) => (path === file ? code : read(path));
    const wrappers = new Map<string, 'meta' | 'story'>();
    const direct = [...(trace.info(file)?.imports.values() ?? [])].some((imp) => imp.spec === '@weasel-js/forge');
    if (callees.length === 0 && !direct) return { wrappers, foreign: NO_FOREIGN, reads: trace.reads, unresolved: false, bases: trace.bases };
    const forge = await trace.target('@weasel-js/forge', file);
    const own = new Map<string, 'meta' | 'story'>();
    const installed = new Set<string>();
    /** Adds the `meta` and `story` of the forge installation `entry` is, once per installation. */
    const install = async (entry: string, dir: string) => {
      if (installed.has(dir)) return;
      installed.add(dir);
      for (const name of ['meta', 'story'] as const) {
        const key = await trace.declaring(entry, name);
        if (key) own.set(key, name);
      }
    };
    if (forge) await install(forge, packageRootOf(forge)?.dir ?? forge);
    for (const callee of callees) {
      const from = await trace.target(callee.spec, file);
      const key = from ? await trace.declaring(from, callee.imported) : null;
      if (!key) continue;
      // A linked helper may hold its own forge, whose `meta` and `story` the runtime accepts by their shared brand.
      const declaring = key.slice(0, key.lastIndexOf('#'));
      const pkg = own.has(key) ? null : packageRootOf(declaring);
      const other = pkg?.name === '@weasel-js/forge' ? await trace.target('@weasel-js/forge', declaring) : null;
      if (pkg && other) await install(other, pkg.dir);
      const kind = own.get(key);
      if (kind) wrappers.set(callee.local, kind);
    }
    const foreign = own.size > 0 ? await foreignStories(file, wrappers, own, trace, readFile) : NO_FOREIGN;
    return { wrappers, foreign, reads: trace.reads, unresolved: trace.unresolved, bases: trace.bases };
  };
}
