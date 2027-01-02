import { posix } from 'node:path';
import type { ResolveImport } from './componentGraph.ts';
import { type ModuleInfo, moduleInfo } from './moduleInfo.ts';

/** One pass of following imports for one story file: what it read, and whether anything failed to resolve. */
export interface Trace {
  reads: Set<string>;
  unresolved: boolean;
  /** Each path an import of a project file is resolved from, as `importBases` gives it, which a file added there can shadow. */
  bases: Set<string>;
  /** Each file `@weasel-js/forge` resolved to on the way: every forge installation the trace met. */
  forgeEntries: Set<string>;
  info(file: string): ModuleInfo | null;
  /** The file `spec` names from `importer`, or null for nothing, or for a virtual module. */
  target(spec: string, importer: string): Promise<string | null>;
  /** `file#local` for the binding `name` exported from `at` is declared as, through imports and re-exports. */
  declaring(at: string, name: string, members?: readonly string[]): Promise<string | null>;
}

/** A name more than one `export *` declares differently: unlike a missing one, it hides every other `export *`'s answer. */
const AMBIGUOUS = Symbol('ambiguous');
/** What a name is declared as: `file#local`, nothing, or ambiguous. */
type Declared = string | { namespace: string } | null | typeof AMBIGUOUS;

/**
 * Follows imports and re-exports to the binding a name was declared as. Each file is parsed once per tracer; `entry`,
 * where given, is a file's source as the caller has it, read in place of what `read` would give for it.
 */
export function createTracer(read: (file: string) => string): (resolve: ResolveImport, entry?: { file: string; code: string }) => Trace {
  const modules = new Map<string, ModuleInfo | null>();
  const info = (file: string): ModuleInfo | null => {
    if (!modules.has(file)) {
      let parsed: ModuleInfo | null = null;
      try {
        parsed = moduleInfo(read(file), file);
      } catch {
        parsed = null;
      }
      modules.set(file, parsed);
    }
    return modules.get(file) ?? null;
  };

  return (resolve, entry) => {
    let entryInfo: ModuleInfo | null | undefined;
    const infoFor = (file: string): ModuleInfo | null => {
      if (entry?.file !== file) return info(file);
      if (entryInfo === undefined) {
        try {
          entryInfo = moduleInfo(entry.code, file);
        } catch {
          entryInfo = null;
        }
      }
      return entryInfo;
    };
    const trace: Trace = {
      reads: new Set(),
      unresolved: false,
      bases: new Set(),
      forgeEntries: new Set(),
      info: infoFor,
      async target(spec, importer) {
        const id = (await resolve(spec, importer).catch(() => null))?.split('?')[0];
        if (!id) trace.unresolved = true;
        for (const base of importBases(spec, importer, id)) trace.bases.add(base);
        if (id && !id.startsWith('\0') && spec === '@weasel-js/forge') trace.forgeEntries.add(id);
        return id && !id.startsWith('\0') ? id : null;
      },
      declaring: async (at, name, members = []) => {
        const found = await memberOf(await declaring(at, name, 0, new Set()), members, 1, new Set());
        return typeof found === 'string' ? found : null;
      },
    };
    const memberOf = async (parent: Declared, members: readonly string[], depth: number, seen: Set<string>): Promise<Declared> => {
      const [name, ...rest] = members;
      if (name === undefined || parent === AMBIGUOUS) return parent;
      if (!parent || typeof parent === 'string') return null;
      return memberOf(await declaring(parent.namespace, name, depth + 1, seen), rest, depth + 1, seen);
    };
    const imported = async (at: string, spec: string, name: string, depth: number, seen: Set<string>): Promise<Declared> => {
      const next = await trace.target(spec, at);
      if (!next) return null;
      return name === '*' ? { namespace: next } : declaring(next, name, depth + 1, seen);
    };
    const localOf = async (at: string, mod: ModuleInfo, name: string, depth: number, seen: Set<string>): Promise<Declared> => {
      const local = unaliased(mod, name);
      const mark = `${at}#local:${local}`;
      if (depth > 32 || seen.has(mark)) return null;
      seen.add(mark);
      const imp = mod.imports.get(local);
      if (imp) return imported(at, imp.spec, imp.imported, depth, seen);
      const [root, ...members] = mod.picks.get(local) ?? [];
      if (root !== undefined) {
        const parent = await localOf(at, mod, root, depth + 1, seen);
        if (parent === AMBIGUOUS || (parent && typeof parent !== 'string')) return memberOf(parent, members, depth + 1, seen);
      }
      return `${at}#${local}`;
    };
    const declaring = async (at: string, name: string, depth: number, seen: Set<string>): Promise<Declared> => {
      trace.reads.add(at);
      const mod = infoFor(at);
      const mark = `${at}#export:${name}`;
      if (!mod || depth > 32 || seen.has(mark)) return null;
      seen.add(mark);
      const exp = mod.exports.get(name);
      if (exp?.kind === 'local') return localOf(at, mod, exp.local, depth + 1, seen);
      if (exp?.kind === 'from') return imported(at, exp.spec, exp.imported, depth, seen);
      if (name === 'default') return null;
      // A name two `export *` modules declare differently is ambiguous, and the module exports neither; so is one an
      // `export *` module is ambiguous in, which JavaScript reports as ambiguous rather than missing.
      const found = new Map<string, Declared>();
      for (const spec of mod.stars) {
        const next = await trace.target(spec, at);
        const binding = next ? await declaring(next, name, depth + 1, new Set(seen)) : null;
        if (binding === AMBIGUOUS) return AMBIGUOUS;
        if (binding) found.set(typeof binding === 'string' ? binding : binding.namespace, binding);
      }
      if (found.size > 1) return AMBIGUOUS;
      return found.size === 1 ? [...found.values()][0]! : null;
    };
    return trace;
  };
}

/** The name `local` is bound to through the module's chain of `const a = b` aliases. */
function unaliased(mod: ModuleInfo, local: string): string {
  const seen = new Set<string>();
  while (!mod.imports.has(local) && mod.aliases.has(local) && !seen.has(local)) {
    seen.add(local);
    local = mod.aliases.get(local)!;
  }
  return local;
}

/**
 * The path an import naming `path` is resolved from, with a script extension or a trailing `/index.<ext>` removed: an
 * added file whose own base it is (`helper.ts` beside `helper/index.ts`) can take the import over.
 */
export function importBase(path: string): string {
  return path.replace(/\/index\.[cm]?[jt]sx?$/, '').replace(/\.[cm]?[jt]sx?$/, '').replace(/\/$/, '');
}

/**
 * The paths a file added at can take over the import of `spec` from `importer`, which resolved to `id` or to nothing,
 * as `importBase` reads them: none where the import spells out the file it found, which nothing comes before.
 */
export function importBases(spec: string, importer: string, id: string | null | undefined): string[] {
  const named = /^\.\.?(\/|$)/.test(spec) ? posix.join(posix.dirname(importer), spec.split('?')[0] ?? spec) : undefined;
  if (named !== undefined && named === id) return [];
  const found = id && !id.startsWith('\0') && !id.split('/').includes('node_modules') ? id : undefined;
  return [...new Set([named, found].flatMap((path) => (path === undefined ? [] : [importBase(path)])))];
}
