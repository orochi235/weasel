import { existsSync } from 'node:fs';
import MagicString from 'magic-string';
import { createUnplugin, type UnpluginBuildContext, type UnpluginContext, type UnpluginInstance, type UnpluginOptions } from 'unplugin';
import { libraryAnnotations } from './annotate.ts';
import { assertBundler } from './bundlers.ts';
import { fail, iconCatalog } from './catalog.ts';
import { createDevTables, unreadableBy } from './dev.ts';
import { refsIn } from './collect.ts';
import { SOURCE, readGens } from './gens.ts';
import { buildLoaders, langOfModuleType, moduleTypeIn, type PluginBuild } from './loaders.ts';
import { buildOutputs } from './outputs.ts';
import { genFiles } from './resolve.ts';
import { rewriteIconCalls } from './rewrite.ts';
import { namespaceIn } from './namespace.ts';
import { markedVariant, resolvedId, variantMarker, variantOf, type VariantFilter } from './virtual.ts';

export type { VariantFilter } from './virtual.ts';
export { collectIconRefs } from './collect.ts';

/**
 * How {@link weaselIcons} treats the build it runs in. `library` only rewrites `icon()` calls, under vite, rollup,
 * rolldown or esbuild. `app` also emits `virtual:weasel-icons` and its variants, and needs vite, rollup or rolldown:
 * the others have no hook to fill them in once every module is seen.
 */
export type WeaselIconsOptions =
  | {
      mode: 'library';
      /** Library mode emits no virtual module for a variant to fill, so it takes none. */
      variants?: never;
    }
  | {
      mode: 'app';
      /** Extra variants, each loadable as `virtual:weasel-icons/<name>`. */
      variants?: Record<string, VariantFilter>;
    };

const MINIFIED = 'esbuild drops the @icon annotation that library mode leaves on each icon ref when it minifies whitespace; set minifyWhitespace to false, or leave minify unset';

/** esbuild has no hook to annotate its output again, so library mode refuses to minify it away. */
function guardEsbuild(build: PluginBuild): void {
  build.onStart(() => {
    const { minify, minifyWhitespace = minify, bundle, platform = 'browser' } = build.initialOptions;
    // esbuild's documented default: a bundle for the browser is an IIFE.
    const format = build.initialOptions.format ?? (bundle && platform === 'browser' ? 'iife' : undefined);
    return minifyWhitespace && !finished(format) ? { errors: [{ text: MINIFIED }] } : undefined;
  });
}

/** An IIFE is a finished script no bundler reads again, so its annotations have no reader to lose. */
const finished = (format: string | undefined) => format === 'iife';

/** The ids of every module in the build, when the bundler's context can list them. */
function liveModules(ctx: object): Set<string> | undefined {
  if (!('getModuleIds' in ctx) || typeof ctx.getModuleIds !== 'function') return undefined;
  return new Set(ctx.getModuleIds() as Iterable<string>);
}

/** `error` naming the files to watch for its fix, which rollup reads off an error thrown once every module has loaded. */
function watchedError(ctx: object, error: unknown): unknown {
  if (!(error instanceof Error) || !('getWatchFiles' in ctx) || typeof ctx.getWatchFiles !== 'function') return error;
  return Object.assign(error, { watchFiles: ctx.getWatchFiles() as string[] });
}

type Ctx = UnpluginBuildContext & UnpluginContext;

/** The key a module's use travels under in rollup's module `meta`, so a cached module brings it back. */
const META = 'weasel-icons';

/** What one transform read, kept with the module: its refs, and each icons.gen it imports with the namespace it gave. */
interface CachedUse {
  readonly file: string;
  readonly refs: readonly string[];
  readonly namespaces: readonly (readonly [gen: string, namespace: string | undefined])[];
}

/** rollup's `shouldTransformCachedModule` for the modules `include` admits. */
type CachedHook = (include: (id: string) => boolean) => (options: { id: string; meta?: Record<string, unknown> }) => boolean | null;

/**
 * Reads a module another plugin compiles to JS, such as a single-file component, once that is done,
 * as the main plugin reads a source module: one naming no icon still brings its package's table.
 * vite orders it by `enforce`; rollup and rolldown read only a hook's own `order`, and run the rest in list order.
 */
function compiledPlugin<R>(transform: (this: Ctx, code: string, id: string, ...rest: unknown[]) => R, cached: CachedHook) {
  const include = (id: string) => !id.startsWith('\0') && !SOURCE.test(id.split('?')[0]!);
  // Set over the plugin's own hook after unplugin wraps that in `transformInclude`, so it checks the id itself.
  const last = {
    order: 'post' as const,
    handler(this: Ctx, code: string, id: string, ...rest: unknown[]) {
      return include(id) ? transform.call(this, code, id, ...rest) : null;
    },
  };
  return {
    name: 'weasel-icons:compiled',
    enforce: 'post' as const,
    transformInclude: include,
    transform,
    // unplugin types these hooks with each bundler's own context; the handler reads only what `Ctx` names.
    rollup: { transform: last, shouldTransformCachedModule: cached(include) } as unknown as UnpluginOptions['rollup'],
    rolldown: { transform: last } as unknown as UnpluginOptions['rolldown'],
  };
}

/**
 * Rewrites each `icon('x')` imported from a generated `icons.gen` into an annotated, qualified
 * literal. In `app` mode it also emits `virtual:weasel-icons`, holding only the glyphs the build
 * names, plus `/all`, `/<namespace>` and each custom variant, every one its own chunk.
 */
export const weaselIcons: UnpluginInstance<WeaselIconsOptions, true> = createUnplugin((options: WeaselIconsOptions, meta) => {
  assertBundler(options.mode, meta.framework);
  if (options.mode === 'library' && options.variants !== undefined) {
    throw new Error('weaselIcons: library mode emits no virtual:weasel-icons module, so it takes no variants');
  }
  const variants = options.variants ?? {};
  for (const name of Object.keys(variants)) {
    if (name === 'all' || name === '') throw new Error(`weaselIcons: a custom variant cannot be named "${name}"`);
  }
  const app = options.mode === 'app';
  const catalog = iconCatalog(variants);
  const devTables = createDevTables(catalog);
  const library = libraryAnnotations();
  const marker = variantMarker();
  const loaders = buildLoaders();
  const outputs = buildOutputs();
  let dev = false;

  // Runs after every module is transformed, so `refs` and `tables` are complete.
  function renderChunk(this: object, code: string, chunk: { fileName: string }) {
    if (!app) return library.renderChunk(code, chunk);
    if (!code.includes(marker.tag)) return null;
    const s = new MagicString(code);
    for (const m of code.matchAll(marker.pattern)) {
      const json = JSON.stringify(JSON.stringify(catalog.variant(this, markedVariant(m), dev)));
      s.overwrite(m.index!, m.index! + m[0].length, json);
    }
    // A string map: magic-string's object form types `sourcesContent` wider than rollup accepts.
    return { code: s.toString(), map: s.generateMap({ hires: true }).toString() };
  }
  // After the bundler's own renderChunk work, which drops plain comments. rolldown's output
  // minify, even its default dead-code pass, runs later still and drops them again.
  const lastRenderChunk = { order: 'post' as const, handler: renderChunk };
  function generateBundle(this: object, output: { format?: string }, bundle: Record<string, { type: string; code?: string }>) {
    const stripped = app || finished(output.format) ? undefined : library.stripped(bundle);
    if (stripped) fail(this, stripped);
  }

  async function transform(this: UnpluginBuildContext & UnpluginContext, code: string, id: string, hookMeta?: unknown) {
    const file = id.split('?')[0]!;
    // esbuild's loaders, else the module type the bundler gives, else the extension, as the bundler reads the module.
    const lang = meta.framework === 'esbuild' ? loaders.langOf(id) ?? false : langOfModuleType(moduleTypeIn(hookMeta));
    if (lang === false) return null;
    const found = await genFiles(this, readGens(code, file, lang), file, id);
    const namespaces = new Map<string, string | undefined>();
    const byFile = new Map<string, string | undefined>();
    for (const gen of found.files) {
      const { namespace, from } = namespaceIn(gen, dev ? () => {} : undefined);
      byFile.set(gen, namespace);
      // The rewrite writes the namespace into this module, so a watch build has to transform it again when it changes.
      for (const f of from) this.addWatchFile(f);
    }
    for (const [spec, gen] of found.imported) namespaces.set(spec, byFile.get(gen));
    const out = rewriteIconCalls(code, file, (spec) => namespaces.get(spec), (message) => this.warn(message), found.source);
    if (out && out.dynamic > 0) {
      this.warn(`${file}: ${out.dynamic} icon() call(s) with a computed name resolve only from a loaded variant`);
    }
    const named = refsIn(out?.code ?? code, file, lang);
    const use: CachedUse = { file, refs: named, namespaces: [...byFile] };
    if (app && dev) devTables.take(this, found.files, file);
    else record(id, use);
    // rollup can hand a module back from its cache without transforming it, so its use goes with it, rewritten or not.
    if (meta.framework !== 'rollup') return out ? { code: out.code, map: out.map } : null;
    return { code: out?.code ?? code, map: out?.map ?? null, meta: { [META]: use } };
  }

  /** Take in what one module read. */
  function record(id: string, use: CachedUse): void {
    if (!app) library.record(id, [...use.refs]);
    else catalog.record(id, { file: use.file, gens: [...new Set(use.namespaces.map(([gen]) => gen))], refs: use.refs });
  }

  /**
   * Takes back the use a module brought from rollup's cache, or asks for it to be transformed afresh: when it brought
   * none, or an icons.gen it imports now gives another namespace than the one its cached code was rewritten with.
   */
  const cachedHook: CachedHook = (include) => ({ id, meta: moduleMeta }) => {
    if (!include(id)) return null;
    const use = moduleMeta?.[META] as CachedUse | undefined;
    if (!use) return true;
    try {
      if (use.namespaces.some(([gen, namespace]) => !existsSync(gen) || namespaceIn(gen).namespace !== namespace)) return true;
    } catch {
      return true;
    }
    record(id, use);
    return false;
  };
  // Under esbuild the build's own loaders say what is code.
  const sourceInclude = (id: string) =>
    !id.startsWith('\0') && (meta.framework === 'esbuild' ? loaders.langOf(id) !== undefined : SOURCE.test(id.split('?')[0]!));

  return [
    {
      name: 'weasel-icons',
      enforce: 'pre',
      transformInclude: sourceInclude,
      transform,
      resolveId: (id) => (app && resolvedId(id)) || null,
      loadInclude: (id) => variantOf(id) !== undefined,
      load(id) {
        const variant = variantOf(id);
        if (variant === undefined) return null;
        // JSON.parse, as a build's module does: in an object literal a glyph named __proto__ would set the prototype.
        if (dev) return `export default JSON.parse(${JSON.stringify(JSON.stringify(catalog.variant(this, variant, dev)))});`;
        // No source of its own in a map: its loaded text holds the random marker, which would make two builds' maps differ.
        return { code: marker.moduleFor(variant), map: { mappings: '' } };
      },
      // A failed build's module graph is partial, and its own error is the one to report.
      buildEnd(error?: unknown) {
        if (dev || error) return;
        const live = liveModules(this);
        if (live) {
          catalog.keep(live);
          library.keep(live);
        }
        // A watch build reruns when a table changes, though no module in its graph did.
        if (!app) return;
        try {
          catalog.settle(this, (file, pkg) => {
            this.addWatchFile(file);
            const dir = pkg && outputs.dirFor(file, pkg);
            if (dir) this.addWatchFile(dir);
          });
        } catch (error) {
          throw watchedError(this, error);
        }
      },
      vite: {
        outputOptions: outputs.outputOptions,
        configResolved(config) {
          dev = config.command === 'serve';
          const unreadable = unreadableBy((message) => config.logger.warn(`weasel-icons: ${message}`));
          if (app && dev) devTables.start(this, config.root, unreadable);
        },
        configureServer(devServer) {
          if (app) devTables.watch(devServer);
        },
        renderChunk: lastRenderChunk,
        generateBundle,
      },
      esbuild: { ...loaders.options, setup: (build) => (app ? undefined : guardEsbuild(build)) },
      rollup: { options: outputs.options, renderChunk: lastRenderChunk, generateBundle, shouldTransformCachedModule: cachedHook(sourceInclude) },
      rolldown: { outputOptions: outputs.outputOptions, renderChunk: lastRenderChunk, generateBundle },
    },
    // Under esbuild no plugin compiles a module to JS first, and a pass here would hand every asset a JS loader.
    ...(meta.framework === 'esbuild' ? [] : [compiledPlugin(transform, cachedHook)]),
  ];
});
