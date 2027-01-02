import type { ResolveImport } from './componentGraph.ts';
import { foreignStories } from './foreignStories.ts';
import type { ForeignCallee } from './indexFile.ts';
import type { ForeignStories } from './nativeExports.ts';
import { packageEntriesOf, packageRootOf } from './packageName.ts';
import { createTracer, type Trace } from './trace.ts';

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

export const NO_FOREIGN: ForeignStories = { values: {}, calls: {}, reexports: {} };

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
    await trace.target('@weasel-js/forge', file);
    const kindOf = forgeKinds(trace);
    // Every callee is traced before any is judged, so each is judged against every installation the others met.
    const keys: [string, string][] = [];
    for (const callee of callees) {
      const from = await trace.target(callee.spec, file);
      const key = from ? await trace.declaring(from, callee.imported, callee.members) : null;
      if (key) keys.push([callee.local, key]);
    }
    for (const [local, key] of keys) {
      const kind = await kindOf(key);
      if (kind) wrappers.set(local, kind);
    }
    const foreign = trace.forgeEntries.size > 0 ? await foreignStories(file, wrappers, kindOf, trace, readFile) : NO_FOREIGN;
    return { wrappers, foreign, reads: trace.reads, unresolved: trace.unresolved, bases: trace.bases };
  };
}

/** Whether a binding, by its declaring `file#local`, is forge's `meta` or `story`, and which. */
export type ForgeKind = (key: string) => Promise<'meta' | 'story' | undefined>;

/**
 * Answers which bindings are forge's `meta` and `story`: those that some file `@weasel-js/forge` resolved to during
 * `trace` declares under those names, each entry traced once. A linked helper may hold its own forge, whose `meta`
 * and `story` the runtime accepts by their shared brand; one declared inside a package named `@weasel-js/forge` but
 * reached without that specifier is judged against the installation that package resolves `@weasel-js/forge` to, and
 * then, since an alias can send that elsewhere, against the entries its own manifest names.
 */
export function forgeKinds(trace: Trace): ForgeKind {
  const own = new Map<string, 'meta' | 'story'>();
  const installed = new Map<string, Promise<void>>();
  const install = (entry: string): Promise<void> => {
    let done = installed.get(entry);
    if (!done) {
      done = (async () => {
        for (const name of ['meta', 'story'] as const) {
          const key = await trace.declaring(entry, name);
          if (key) own.set(key, name);
        }
      })();
      installed.set(entry, done);
    }
    return done;
  };
  const installAll = async () => {
    while ([...trace.forgeEntries].some((entry) => !installed.has(entry))) await Promise.all([...trace.forgeEntries].map(install));
    await Promise.all(installed.values());
  };
  return async (key) => {
    await installAll();
    const declaring = key.slice(0, key.lastIndexOf('#'));
    if (own.has(key)) return own.get(key);
    const root = packageRootOf(declaring);
    if (root?.name !== '@weasel-js/forge') return undefined;
    await trace.target('@weasel-js/forge', declaring);
    await installAll();
    if (own.has(key)) return own.get(key);
    for (const entry of packageEntriesOf(root.dir)) trace.forgeEntries.add(entry);
    await installAll();
    return own.get(key);
  };
}
