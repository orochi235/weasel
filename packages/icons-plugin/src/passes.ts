import { existsSync } from 'node:fs';
import type { UnpluginBuildContext, UnpluginContext, UnpluginOptions } from 'unplugin';
import type { ModuleUse } from './catalog.ts';
import { refsIn } from './collect.ts';
import { SOURCE, readGens } from './gens.ts';
import { langOfModuleType, moduleTypeIn, type buildLoaders } from './loaders.ts';
import { namespaceIn } from './namespace.ts';
import type { Lang } from './parse.ts';
import { genFiles } from './resolve.ts';
import { rewriteIconCalls } from './rewrite.ts';
import { variantOf } from './virtual.ts';

type Ctx = UnpluginBuildContext & UnpluginContext;

/** The key a module's use travels under in rollup's module `meta`, so a cached module brings it back. */
const META = 'weasel-icons';

/** What one module read, kept with it: its refs, and each icons.gen it imports with the namespace it gave. */
interface CachedUse {
  readonly file: string;
  readonly refs: readonly string[];
  readonly namespaces: readonly (readonly [gen: string, namespace: string | undefined])[];
}

/** What the source pass made of a module, for the compiled pass over the same one to add to. */
interface FirstPass {
  readonly use: CachedUse;
  readonly warned: ReadonlySet<string>;
}

const pathOf = (id: string) => id.split('?')[0]!;
const gensOf = (use: CachedUse) => [...new Set(use.namespaces.map(([gen]) => gen))];

/** Everything `first` and `then` read: a step between the two can drop an `@icon` comment, or write a new call. */
function both(first: CachedUse, then: CachedUse): CachedUse {
  return {
    file: then.file,
    refs: [...new Set([...first.refs, ...then.refs])],
    namespaces: [...new Map([...first.namespaces, ...then.namespaces])],
  };
}

export interface PassHost {
  readonly framework: string;
  readonly loaders: Pick<ReturnType<typeof buildLoaders>, 'langOf'>;
  /** Whether tables are read leniently, and kept as they are met, by a dev server. */
  serving(): boolean;
  /** Take in what a module read: in a build, all of it, in place of what it read before. */
  record(id: string, use: ModuleUse): void;
  /** Take in what a pass over a module read while serving. */
  serve(ctx: Ctx, gens: readonly string[], file: string): void;
}

/**
 * The plugin's two passes over a build's modules: `source` reads each source module as written, and `compiled` every module
 * once the other plugins are done with it, for what they wrote.
 */
export function modulePasses(host: PassHost) {
  const { framework, loaders } = host;
  const firsts = new Map<string, FirstPass>();

  /** The grammar to read a module in, or `false` for one that is not code. */
  function langIn(id: string, hookMeta: unknown, compiled: boolean): Lang | readonly Lang[] | undefined | false {
    if (framework === 'esbuild') return loaders.langOf(id) ?? false;
    const type = moduleTypeIn(hookMeta);
    // Compiled, a module is JavaScript whatever its extension, unless the bundler says it is TypeScript still.
    if (compiled && (type === undefined || type === 'js')) return ['jsx', 'tsx'];
    return langOfModuleType(type);
  }

  /** Reads and rewrites one module; `use` is what this pass over it read, and `code` is set when it changed. */
  async function read(ctx: Ctx, code: string, id: string, lang: Lang | readonly Lang[] | undefined, warn: (message: string) => void) {
    const file = pathOf(id);
    const found = await genFiles(ctx, readGens(code, file, lang), file, id);
    const namespaces = new Map<string, string | undefined>();
    for (const gen of found.files) {
      const { namespace, from } = namespaceIn(gen, host.serving() ? () => {} : undefined);
      namespaces.set(gen, namespace);
      // The rewrite writes the namespace into this module, so a watch build has to transform it again when it changes.
      for (const f of from) ctx.addWatchFile(f);
    }
    const namespaceOf = (spec: string) => namespaces.get(found.imported.get(spec) ?? '');
    const out = rewriteIconCalls(code, file, namespaceOf, warn, found.source);
    if (out && out.dynamic > 0) warn(`${file}: ${out.dynamic} icon() call(s) with a computed name resolve only from a loaded variant`);
    const use: CachedUse = { file, refs: refsIn(out?.code ?? code, file, lang), namespaces: [...namespaces] };
    return { use, out: out && out.code !== code ? out : undefined };
  }

  const pass = (compiled: boolean) =>
    async function (this: Ctx, code: string, id: string, hookMeta?: unknown) {
      if (!compiled) firsts.delete(id);
      const lang = langIn(id, hookMeta, compiled);
      if (lang === false) return null;
      const first = compiled ? firsts.get(id) : undefined;
      const warned = new Set<string>();
      const warn = (message: string) => {
        // A count can change between the passes; what it counts is the same trouble.
        const kind = message.replace(/\d+/g, '#');
        warned.add(kind);
        if (!first?.warned.has(kind)) this.warn(message);
      };
      const { use, out } = await read(this, code, id, lang, warn);
      const whole = first ? both(first.use, use) : use;
      if (!compiled) firsts.set(id, { use, warned });
      const news = !first || whole.refs.length > new Set(first.use.refs).size || whole.namespaces.length > first.use.namespaces.length;
      if (news && host.serving()) host.serve(this, gensOf(use), use.file);
      else if (news) take(id, whole);
      // rollup can hand a module back from its cache without transforming it, so its use goes with it, rewritten or not.
      if (framework !== 'rollup' || (!news && !out)) return out ? { code: out.code, map: out.map } : null;
      return { code: out?.code ?? code, map: out?.map ?? null, meta: { [META]: whole } };
    };

  const take = (id: string, use: CachedUse) => host.record(id, { file: use.file, gens: gensOf(use), refs: use.refs });

  /**
   * rollup's `shouldTransformCachedModule`: takes back the use a module brought from the cache, or asks for it to be
   * transformed afresh: when it brought none, or an icons.gen it imports now gives another namespace than the one its
   * cached code was rewritten with.
   */
  const cached = (include: (id: string) => boolean) => ({ id, meta }: { id: string; meta?: Record<string, unknown> }) => {
    if (!include(id)) return null;
    const use = meta?.[META] as CachedUse | undefined;
    if (!use) return true;
    try {
      if (use.namespaces.some(([gen, namespace]) => !existsSync(gen) || namespaceIn(gen).namespace !== namespace)) return true;
    } catch {
      return true;
    }
    take(id, use);
    return false;
  };

  // Under esbuild the build's own loaders say what is code.
  const sourceInclude = (id: string) =>
    !id.startsWith('\0') && (framework === 'esbuild' ? loaders.langOf(id) !== undefined : SOURCE.test(pathOf(id)));

  return {
    source: { include: sourceInclude, transform: pass(false), cached: cached(sourceInclude) },
    compiled: () => compiledPlugin(pass(true), cached),
    /** Drop what the source pass made of modules a rebuild no longer holds. */
    keep(live: ReadonlySet<string>) {
      for (const id of firsts.keys()) if (!live.has(id)) firsts.delete(id);
    },
  };
}

/** Every module but the plugin's own: a compiler's virtual modules can name icons too. */
const compiledInclude = (id: string) => variantOf(id) === undefined;

/**
 * Reads each module once the other plugins have compiled it, such as a single-file component or a macro's output: one
 * naming no icon still brings its package's table. vite orders it by `enforce`; rollup and rolldown read only a hook's
 * own `order`, and run the rest in list order.
 */
function compiledPlugin<R>(
  transform: (this: Ctx, code: string, id: string, ...rest: unknown[]) => R,
  cached: (include: (id: string) => boolean) => unknown,
) {
  // Set over the plugin's own hook after unplugin wraps that in `transformInclude`, so it checks the id itself.
  const last = {
    order: 'post' as const,
    handler(this: Ctx, code: string, id: string, ...rest: unknown[]) {
      return compiledInclude(id) ? transform.call(this, code, id, ...rest) : null;
    },
  };
  return {
    name: 'weasel-icons:compiled',
    enforce: 'post' as const,
    transformInclude: compiledInclude,
    transform,
    // unplugin types these hooks with each bundler's own context; the handler reads only what `Ctx` names.
    rollup: { transform: last, shouldTransformCachedModule: cached(compiledInclude) } as unknown as UnpluginOptions['rollup'],
    rolldown: { transform: last } as unknown as UnpluginOptions['rolldown'],
  };
}
