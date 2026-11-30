import { existsSync, readdirSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, join } from 'node:path';
import type { IconTable } from '@weasel-js/icons';
import MagicString from 'magic-string';
import type { ViteDevServer } from 'vite';
import { createUnplugin, type UnpluginBuildContext, type UnpluginContext, type UnpluginInstance, type UnpluginOptions } from 'unplugin';
import { libraryAnnotations } from './annotate.ts';
import { assertBundler } from './bundlers.ts';
import { fail, iconCatalog, tablesFrom } from './catalog.ts';
import { collectIconRefs } from './collect.ts';
import { rewriteIconCalls } from './rewrite.ts';
import { genFile, namespaceIn, readJson, type Unreadable, packageDirFinder, reachableTables } from './tables.ts';
import { PREFIX, markedVariant, variantMarker, variantOf, type VariantFilter } from './virtual.ts';

export type { VariantFilter } from './virtual.ts';
export { collectIconRefs } from './collect.ts';

/** How {@link weaselIcons} treats the build it runs in. */
export interface WeaselIconsOptions {
  /**
   * `library` only rewrites `icon()` calls, under vite, rollup, rolldown or esbuild. `app` also emits
   * `virtual:weasel-icons` and its variants, and needs vite, rollup or rolldown: the others have no
   * hook to fill them in once every module is seen.
   */
  mode: 'library' | 'app';
  /** Extra variants, each loadable as `virtual:weasel-icons/<name>`. */
  variants?: Record<string, VariantFilter>;
}

const SOURCE = /\.[cm]?[jt]sx?$/;
const GEN_SPECIFIER = /(['"])([^'"\n]*icons\.gen(?:\.[cm]?[jt]sx?)?)\1/g;

/** The icons.gen file each specifier in `code` names: a relative or absolute one from disk, a bare one, such as a path alias, through the bundler. */
async function genFiles(ctx: object, code: string, file: string, id: string): Promise<Map<string, string | undefined>> {
  const out = new Map<string, string | undefined>();
  if (!code.includes('icons.gen')) return out;
  type Resolve = (spec: string, importer: string) => Promise<{ id: string; external?: unknown } | null>;
  const resolve = 'resolve' in ctx && typeof ctx.resolve === 'function' ? (ctx.resolve as Resolve) : undefined;
  for (const m of code.matchAll(GEN_SPECIFIER)) {
    const spec = m[2]!;
    if (out.has(spec)) continue;
    if (!resolve || spec.startsWith('.') || isAbsolute(spec)) {
      out.set(spec, genFile(spec, file));
      continue;
    }
    const hit = await resolve.call(ctx, spec, id).catch(() => null);
    const path = hit && !hit.external ? hit.id.split('?')[0]! : undefined;
    out.set(spec, path && SOURCE.test(path) && existsSync(path) ? path : undefined);
  }
  return out;
}

const TABLE = 'icons.table.json';
const GEN_FILE = /^icons\.gen\.[cm]?[jt]sx?$/;

/** Drop every loaded `virtual:weasel-icons` module, so the next request reads the catalog afresh. */
function invalidateVariants(server: ViteDevServer): void {
  for (const env of Object.values(server.environments)) {
    let hit = false;
    for (const [id, mod] of env.moduleGraph.idToModuleMap) {
      if (variantOf(id) === undefined) continue;
      env.moduleGraph.invalidateModule(mod);
      hit = true;
    }
    if (hit) env.hot.send({ type: 'full-reload' });
  }
}

/** Warns of a table that would not read. One removed before it was read, as a clean step or a branch switch does, is gone, not unreadable. */
const unreadableBy =
  (warn: (message: string) => void): Unreadable =>
  (file, error) => {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') warn(`${file} was not read: ${error.message}`);
  };

/**
 * Takes each table regenerated while serving in through `add`, so its new glyphs reach the next load.
 * A glyph it drops stays until a restart.
 */
function watchTables(server: ViteDevServer, add: (table: IconTable, file: string) => boolean): void {
  const unreadable = unreadableBy((message) => server.config.logger.warn(`weasel-icons: ${message}`));
  const reread = (file: string) => {
    if (basename(file) !== TABLE) return;
    try {
      if (!readdirSync(dirname(file)).some((n) => GEN_FILE.test(n))) return;
      if (add(readJson(file) as IconTable, file)) invalidateVariants(server);
    } catch (error) {
      unreadable(file, error as Error);
    }
  };
  server.watcher.on('change', reread);
  server.watcher.on('add', reread);
}

type PluginBuild = Parameters<NonNullable<NonNullable<UnpluginOptions['esbuild']>['setup']>>[0];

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

// esbuild's own loader for each source extension the plugin transforms.
type Loader = NonNullable<PluginBuild['initialOptions']['loader']>[string];
const ESBUILD_LOADERS: Record<string, Loader> = { '.jsx': 'jsx', '.ts': 'ts', '.mts': 'ts', '.cts': 'ts', '.tsx': 'tsx' };

/**
 * The loader a build gives a module, for unplugin to hand back with the code: its own default guesses
 * from the extension and would override the build's `loader` option.
 */
function buildLoaders() {
  let given: Record<string, Loader> | undefined;
  return {
    config: (options: PluginBuild['initialOptions']) => void (given = options.loader),
    loader: (_code: string, id: string) => {
      const ext = extname(id.split('?')[0]!).toLowerCase();
      return given?.[ext] ?? ESBUILD_LOADERS[ext] ?? 'js';
    },
  };
}

/** An IIFE is a finished script no bundler reads again, so its annotations have no reader to lose. */
const finished = (format: string | undefined) => format === 'iife';

/** The ids of every module in the build, when the bundler's context can list them. */
function liveModules(ctx: object): Set<string> | undefined {
  if (!('getModuleIds' in ctx) || typeof ctx.getModuleIds !== 'function') return undefined;
  return new Set(ctx.getModuleIds() as Iterable<string>);
}

type Ctx = UnpluginBuildContext & UnpluginContext;

/**
 * Reads a module another plugin compiles to JS, such as a single-file component, once that is done,
 * as the main plugin reads a source module: one naming no icon still brings its package's table.
 */
function compiledPlugin<R>(transform: (this: Ctx, code: string, id: string) => R) {
  return {
    name: 'weasel-icons:compiled',
    enforce: 'post' as const,
    transformInclude: (id: string) => !id.startsWith('\0') && !SOURCE.test(id.split('?')[0]!),
    transform,
  };
}

/**
 * Rewrites each `icon('x')` imported from a generated `icons.gen` into an annotated, qualified
 * literal. In `app` mode it also emits `virtual:weasel-icons`, holding only the glyphs the build
 * names, plus `/all`, `/<namespace>` and each custom variant, every one its own chunk.
 */
export const weaselIcons: UnpluginInstance<WeaselIconsOptions, true> = createUnplugin((options: WeaselIconsOptions, meta) => {
  assertBundler(options.mode, meta.framework);
  const variants = options.variants ?? {};
  for (const name of Object.keys(variants)) {
    if (name === 'all' || name === '') throw new Error(`weaselIcons: a custom variant cannot be named "${name}"`);
  }
  const app = options.mode === 'app';
  const catalog = iconCatalog(variants);
  const packageDir = packageDirFinder();
  const seenPackages = new Set<string>();
  // The tables beside every icons.gen a dev transform has seen.
  const genTables = new Set<string>();
  const library = libraryAnnotations();
  const marker = variantMarker();
  let dev = false;
  let server: ViteDevServer | undefined;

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

  async function transform(this: UnpluginBuildContext & UnpluginContext, code: string, id: string) {
    const file = id.split('?')[0]!;
    const gens: string[] = [];
    const found = await genFiles(this, code, file, id);
    const out = rewriteIconCalls(
      code,
      file,
      (spec) => {
        const gen = found.has(spec) ? found.get(spec) : genFile(spec, file);
        if (gen) gens.push(gen);
        return gen && namespaceIn(gen);
      },
      (message) => this.warn(message),
    );
    if (out && out.dynamic > 0) {
      this.warn(`${file}: ${out.dynamic} icon() call(s) with a computed name resolve only from a loaded variant`);
    }
    const named = collectIconRefs(out?.code ?? code, file);
    if (!app) {
      library.record(id, named);
    } else {
      const pkg = packageDir(file);
      if (!dev) {
        catalog.record(id, { file, gens, pkg, refs: named });
      } else {
        const fresh = pkg && !seenPackages.has(pkg) ? [pkg] : [];
        fresh.forEach((d) => seenPackages.add(d));
        // A table caught mid-rewrite is skipped: the watcher brings the finished one, and its package is read again.
        const unreadable = unreadableBy((message) => this.warn(message));
        const tables = tablesFrom(gens, fresh, catalog.holds, (file, error) => {
          fresh.forEach((d) => seenPackages.delete(d));
          unreadable(file, error);
        });
        const changed = tables.map((t) => catalog.add(this, t)).includes(true);
        const beside = gens.map((g) => join(dirname(g), TABLE));
        beside.forEach((t) => genTables.add(t));
        server?.watcher.add(beside);
        if (changed && server) invalidateVariants(server);
      }
    }
    return out ? { code: out.code, map: out.map } : null;
  }


  return [
    {
      name: 'weasel-icons',
      enforce: 'pre',
      transformInclude: (id) => !id.startsWith('\0') && SOURCE.test(id.split('?')[0]!),
      transform,
      resolveId: (id) => (app && (id === PREFIX || id.startsWith(PREFIX + '/')) ? '\0' + id : null),
      loadInclude: (id) => variantOf(id) !== undefined,
      load(id) {
        const variant = variantOf(id);
        if (variant === undefined) return null;
        // JSON.parse, as a build's module does: in an object literal a glyph named __proto__ would set the prototype.
        return dev ? `export default JSON.parse(${JSON.stringify(JSON.stringify(catalog.variant(this, variant, dev)))});` : marker.moduleFor(variant);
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
        if (app) for (const file of catalog.settle(this)) this.addWatchFile(file);
      },
      vite: {
        configResolved(config) {
          dev = config.command === 'serve';
          const unreadable = unreadableBy((message) => config.logger.warn(`weasel-icons: ${message}`));
          // Farthest first, since a later table of one namespace and owner wins each glyph both hold.
          if (app && dev) for (const t of reachableTables(config.root, unreadable).reverse()) catalog.add(this, t);
        },
        configureServer(devServer) {
          if (!app) return;
          server = devServer;
          // A dev server rooted above the app watches tables of namespaces it never uses; those stay out.
          watchTables(devServer, (table, file) => (genTables.has(file) || catalog.holds(table)) && catalog.add({}, table));
        },
        renderChunk: lastRenderChunk,
        generateBundle,
      },
      esbuild: { ...buildLoaders(), setup: (build) => (app ? undefined : guardEsbuild(build)) },
      rollup: { renderChunk: lastRenderChunk, generateBundle },
      rolldown: { renderChunk: lastRenderChunk, generateBundle },
    },
    // Under esbuild no plugin compiles a module to JS first, and a pass here would hand every asset a JS loader.
    ...(meta.framework === 'esbuild' ? [] : [compiledPlugin(transform)]),
  ];
});
