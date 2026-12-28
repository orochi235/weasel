import MagicString from 'magic-string';
import { createUnplugin, type UnpluginInstance } from 'unplugin';
import { libraryAnnotations } from './annotate.ts';
import { assertBundler } from './bundlers.ts';
import { fail, iconCatalog } from './catalog.ts';
import { createDevTables, unreadableBy } from './dev.ts';
import { buildLoaders, type PluginBuild } from './loaders.ts';
import { buildOutputs } from './outputs.ts';
import { modulePasses } from './passes.ts';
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

  const passes = modulePasses({
    framework: meta.framework,
    loaders,
    serving: () => app && dev,
    record: (id, use) => (app ? catalog.record(id, use) : library.record(id, [...use.refs])),
    serve: (ctx, gens, file) => devTables.take(ctx, gens, file),
  });

  return [
    {
      name: 'weasel-icons',
      enforce: 'pre',
      transformInclude: passes.source.include,
      transform: passes.source.transform,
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
          passes.keep(live);
        }
        // A watch build reruns when a table changes, though no module in its graph did.
        if (!app) return;
        try {
          catalog.settle(this, {
            file: (file, within) => {
              this.addWatchFile(file);
              const dir = outputs.dirFor(file, within);
              if (dir) this.addWatchFile(dir);
            },
            dir: (dir) => {
              if (outputs.quiet(dir)) this.addWatchFile(dir);
            },
          });
        } catch (error) {
          throw watchedError(this, error);
        }
      },
      vite: {
        outputOptions: outputs.outputOptions,
        closeWatcher: outputs.closeWatcher,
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
      rollup: { options: outputs.options, closeWatcher: outputs.closeWatcher, renderChunk: lastRenderChunk, generateBundle, shouldTransformCachedModule: passes.source.cached },
      rolldown: { outputOptions: outputs.outputOptions, closeWatcher: outputs.closeWatcher, renderChunk: lastRenderChunk, generateBundle },
    },
    // Under esbuild no plugin compiles a module to JS first, and a pass here would hand every asset a JS loader.
    ...(meta.framework === 'esbuild' ? [] : [passes.compiled()]),
  ];
});
