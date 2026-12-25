import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import type { Plugin, ResolvedConfig, ViteDevServer } from 'vite';
import { APP_SOURCES, TESTING, workspaceEntries } from './lib/packageEntries.mjs';
import { isPathImport, pathImportsIn, reachByPath, resolvePath } from './vite-prebundle-reach.ts';
import { sourcedStarsNamed } from './vite-prebundle-stars.ts';

const SPECIFIER = /(?:from|import)\s*\(?\s*'(@weasel-js\/[\w./-]+)'/g;
const SOURCE_FILE = /\.(ts|tsx|js|jsx|mjs)$/;
/** What a bundle is built from: rolldown inlines an imported JSON file, so editing one changes the bundle too. */
const BUNDLED_FILE = /\.(ts|tsx|js|jsx|mjs|json)$/;
const STORY_FILE = /\.stories\.(ts|tsx)$/;

function sourceFilter(stories: boolean, kind = SOURCE_FILE): (file: string) => boolean {
  const skipped = stories ? /\.(test|spec)\./ : /\.(test|spec|stories)\./;
  return (file) => kind.test(file) && !skipped.test(file) && !file.includes('/node_modules/');
}

/** The workspace specifiers one source file imports, stylesheets left out: the optimizer only takes JS. */
export function specifiersIn(code: string): string[] {
  return [...code.matchAll(SPECIFIER)].map((m) => m[1]!).filter((s) => !/\.(css|less)$/.test(s));
}

function filesUnder(dirs: readonly string[], keep: (file: string) => boolean): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name.startsWith('.')) continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (keep(path)) out.push(path);
    }
  };
  dirs.forEach(walk);
  return out;
}

function specifiersOf(files: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const file of files) for (const s of specifiersIn(readFileSync(file, 'utf8'))) out.add(s);
  return out;
}

/** Every workspace specifier the source under `dirs` imports; `stories` reads `*.stories.*` files too. */
export function specifiersUnder(dirs: readonly string[], stories = false): Set<string> {
  return specifiersOf(filesUnder(dirs, sourceFilter(stories)));
}

/**
 * The modules of bundled trees that `served` files load by relative path, directly or through one another. Each is
 * left out of the bundles and served from source, so the served file and the bundle share one copy.
 */
export function sourcedFromBundled(served: Iterable<string>, bundled: readonly string[]): Set<string> {
  const inBundle = (file: string) => under(file, bundled);
  return new Set([...reachByPath(served, inBundle)].filter(inBundle));
}

export interface Workspace {
  /** Package name → its directory under `packages/`. */
  readonly dirs: ReadonlyMap<string, string>;
  /** Package name → the workspace packages it depends on. */
  readonly deps: ReadonlyMap<string, readonly string[]>;
}

function readWorkspace(repoRoot: string): Workspace {
  const dirs = new Map<string, string>();
  const deps = new Map<string, string[]>();
  const packages = resolve(repoRoot, 'packages');
  for (const name of readdirSync(packages)) {
    const manifest = join(packages, name, 'package.json');
    if (!existsSync(manifest)) continue;
    const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
    dirs.set(pkg.name, join(packages, name));
    deps.set(pkg.name, Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies }).filter((d) => d.startsWith('@weasel-js/')));
  }
  return { dirs, deps };
}

/**
 * The packages that have to be served from source: any with a tree in `sourceDirs`, and any that
 * depends on one, since a bundle holding it would carry a second copy of that source.
 */
export function sourcePackages(ws: Workspace, sourceDirs: readonly string[]): Set<string> {
  const seeds = [...ws.dirs].filter(([, dir]) => sourceDirs.some((own) => own === dir || own.startsWith(dir + sep)));
  const source = new Set(seeds.map(([name]) => name));
  const reaches = (name: string, seen = new Set<string>()): boolean => {
    if (source.has(name)) return true;
    if (seen.has(name)) return false;
    seen.add(name);
    return (ws.deps.get(name) ?? []).some((d) => reaches(d, seen));
  };
  for (const name of ws.dirs.keys()) if (reaches(name)) source.add(name);
  return source;
}

/** Each workspace specifier's source file, a `*` entry expanded to every directory it matches, and the test helpers
 *  `vite-aliases.ts` makes importable without an `exports` entry. */
export function entryFiles(repoRoot: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const { dir, name: pkg, entries } of workspaceEntries(repoRoot)) {
    for (const { specifier, source } of entries) {
      if (!source) continue;
      const [head, tail] = source.split('*');
      if (tail === undefined) { out.set(specifier, join(dir, source)); continue; }
      const holder = join(dir, head!);
      if (!existsSync(holder)) continue;
      for (const name of readdirSync(holder)) {
        if (existsSync(join(holder, name + tail))) out.set(specifier.replace('*', name), join(holder, name + tail));
      }
    }
    const testing = join(dir, 'src', TESTING);
    if (!existsSync(testing)) continue;
    for (const file of filesUnder([testing], (f) => SOURCE_FILE.test(f))) {
      out.set(`${pkg}/${TESTING}/${relative(testing, file).replace(SOURCE_FILE, '')}`, file);
    }
  }
  return out;
}

/**
 * Whether a specifier names a module served from source. `sourcedExternal` keeps such a module out of the bundles
 * when a bundled module imports it, but the optimizer bundles an entry without asking, so listing it would load a
 * second copy.
 */
export const namesSourced = (entries: ReadonlyMap<string, string>, sourced: ReadonlySet<string>) => (specifier: string) => {
  const file = entries.get(specifier);
  return file !== undefined && sourced.has(file);
};

/** The package a specifier names: `@weasel-js/ui/components/Icon` → `@weasel-js/ui`. */
const packageOf = (specifier: string) => specifier.split('/').slice(0, 2).join('/');

/** The trees that end up inside the bundles: each bundled package, and each app source not among the app's own. */
export function bundledDirs(repoRoot: string, sourceDirs: readonly string[], ws: Workspace, source: ReadonlySet<string>): string[] {
  const packages = [...ws.dirs].filter(([name]) => !source.has(name)).map(([, dir]) => dir);
  const apps = Object.values(APP_SOURCES).map((dir) => resolve(repoRoot, dir));
  return [...packages, ...apps].filter((dir) => !sourceDirs.some((own) => own.startsWith(dir)));
}

const under = (file: string, dirs: readonly string[]) => dirs.some((dir) => file === dir || file.startsWith(dir + sep));

/**
 * Whether the bundles cached in `cacheDir` were built from anything other than `inputs` and the files they name as
 * they are now. vite's cache key sees neither: a package edited while no server ran is otherwise served stale.
 */
const PREBUNDLE_CODE = ['vite-prebundle.ts', 'vite-prebundle-reach.ts', 'vite-prebundle-stars.ts'].map((f) => join(import.meta.dirname, f));

function bundleStamp(inputs: readonly string[], files: readonly string[]): string {
  const hash = createHash('sha1').update(inputs.join('\n'));
  // The bundles are this code's output too, so a change to it re-bundles.
  for (const own of PREBUNDLE_CODE) hash.update(readFileSync(own));
  for (const file of files) hash.update(`${file}:${statSync(file).mtimeMs}\n`);
  return hash.digest('hex');
}

/** Whether `stamp` differs from the one recorded in `cacheDir`, recording it. */
function recordStamp(cacheDir: string, stamp: string): boolean {
  const record = join(cacheDir, 'weasel-prebundle.stamp');
  if (existsSync(record) && readFileSync(record, 'utf8') === stamp) return false;
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(record, stamp);
  return true;
}

/** Leaves `sourced` modules out of the bundles: an import of one stays an import, of the dev server's copy. */
function sourcedExternal(sourced: () => ReadonlySet<string>, entries: ReadonlyMap<string, string>) {
  return {
    name: 'weasel:prebundle-sourced',
    resolveId(id: string, importer?: string) {
      if (!importer) return null;
      // A workspace specifier reaches this plugin unresolved, so its entry module is looked up here.
      const entry = entries.get(id);
      if (entry) return sourced().has(entry) ? { id: entry, external: 'absolute' as const } : null;
      if (!(isPathImport(id) || isAbsolute(id))) return null;
      const file = resolvePath(dirname(importer), id);
      return file && sourced().has(file) ? { id: file, external: 'absolute' as const } : null;
    },
  };
}

/** Leaves `./x.json?url` and its kind to the dev server: rolldown reads the query as part of the file name. */
function viteQueriesExternal() {
  return {
    name: 'weasel:prebundle-vite-queries',
    resolveId(id: string, importer?: string) {
      if (!importer || !id.startsWith('.') || !/\?(url|raw|inline|worker|sharedworker)\b/.test(id)) return null;
      return { id: resolve(dirname(importer), id), external: 'absolute' as const };
    },
  };
}

/**
 * `server.restart(true)`, less its leak. Each restart left its environments reachable, and with them its whole module
 * graph: ~30 MB a restart on forge (`scripts/probe-dev-restarts.ts`). vite hands them to the next server, whose
 * closures keep them, and rolldown's resolver holds a handle that is never released on a closure that reaches them.
 * Neither holder can be reached from here, so the outgoing environments are emptied once the new server is up, all but
 * the fields of vite's `PartialEnvironment` (`KEPT_AFTER_CLOSE`).
 */
export async function restartLeavingNothing(server: ViteDevServer, force = true): Promise<void> {
  // vite's default loader imports each load of the config file as a new ES module, and Node never frees one: forge's
  // bundled config, with every plugin it inlines, stayed ~2 MB a restart. The module runner's evaluation is collected.
  server.config.inlineConfig.configLoader ??= 'runner';
  const outgoing = server.environments as Record<string, object>;
  await server.restart(force && !(await rebundledApart(server.config)));
  if (server.environments === outgoing) return;
  for (const [name, env] of Object.entries(outgoing)) {
    for (const key of Object.keys(env)) if (!KEPT_AFTER_CLOSE.has(key)) delete (env as Record<string, unknown>)[key];
    delete outgoing[name];
  }
}

/**
 * Re-bundles in a child process that writes the optimizer cache and exits, so the server restarts without forcing and
 * reads that cache. rolldown's allocator, mimalloc, keeps what each bundling run used: in the server, forge's footprint
 * reached 2.66 GB after 30 forced restarts, against 1.13 GB this way (`scripts/probe-dev-restarts.ts`). A config not
 * read from a file cannot be handed over, so its server re-bundles itself.
 */
function rebundledApart(config: ResolvedConfig | undefined): Promise<boolean> {
  if (!config?.configFile) return Promise.resolve(false);
  // The server's cwd, since vite resolves a relative `root` in the config file against it (`root: 'apps/site'`).
  const child = spawn(process.execPath, [APART, config.configFile, config.mode], { cwd: process.cwd(), stdio: ['ignore', 'inherit', 'inherit'] });
  return new Promise((done) => {
    child.once('error', () => done(false));
    child.once('exit', (code) => done(code === 0));
  });
}

const APART = join(import.meta.dirname, 'vite-prebundle-apart.ts');

// vite's dep optimizer cancels a run on close without waiting for it, and the run, with its 1 s "bundling" timer,
// reads these until it ends: emptied, it throws outside any catch and the dev server exits (vite 8.3).
const KEPT_AFTER_CLOSE = new Set(['name', 'config', 'logger', '_options', '_topLevelConfig']);

export interface PrebundleOptions {
  /** Read `*.stories.*` files under `sourceDirs` for specifiers, for a server that loads stories. */
  readonly stories?: boolean;
  /**
   * Trees holding stories that reach their subject through package specifiers. By default each is served from
   * source like `sourceDirs`, keeping HMR for its package. With `WEASEL_DEV_BUNDLE_STORIES=1` only its
   * `*.stories.*` files are served from source and its package is bundled; whatever a story still imports by
   * relative path is left out of the bundles and served from source too.
   */
  readonly storyTrees?: readonly string[];
  /**
   * Files served from source besides `sourceDirs`, such as test files. What they import by path is served from source
   * too, and the rest of its package is bundled.
   */
  readonly servedFiles?: readonly string[];
  /** Re-bundles when a bundled file changes. A test runner's server has no restart to give it, so it passes `false`. */
  readonly watch?: boolean;
  /**
   * Bundles nothing and serves every package from source, as `WEASEL_DEV_SOURCE=1` does. A server whose own
   * transform has to see package source passes `true`: the bundles are built by the optimizer's plugins, never its.
   */
  readonly fromSource?: boolean;
}

/** The trees served from source and the story trees whose packages are bundled, as `env` asks. */
export function storyServing(
  sourceDirs: readonly string[],
  storyTrees: readonly string[],
  env: Record<string, string | undefined> = process.env,
): { sourceDirs: string[]; storyTrees: string[] } {
  return env.WEASEL_DEV_BUNDLE_STORIES === '1'
    ? { sourceDirs: [...sourceDirs], storyTrees: [...storyTrees] }
    : { sourceDirs: [...sourceDirs, ...storyTrees], storyTrees: [] };
}

/**
 * Pre-bundles the workspace packages an app imports, so a dev page load fetches bundles instead
 * of one request per source file: chart went from 2,009 requests to 135. `sourceDirs` are the
 * trees served from source, scanned for the `@weasel-js/*` specifiers they import.
 * Every one has to be listed, or a module the bundles also hold loads a second copy from source,
 * so an edit that adds a specifier re-bundles too. A package with a tree in `sourceDirs` stays
 * source, with every package that depends on it.
 *
 * A saved package file re-bundles and reloads the page, in a few seconds rather than an HMR
 * patch. `WEASEL_DEV_SOURCE=1`, or `fromSource`, serves the packages file by file again, with HMR.
 */
export function prebundleWorkspace(repoRoot: string, ownDirs: string[], options: PrebundleOptions = {}): Plugin {
  const off = options.fromSource === true || process.env.WEASEL_DEV_SOURCE === '1';
  const { sourceDirs, storyTrees } = storyServing(ownDirs, options.storyTrees ?? []);
  const read = sourceFilter((options.stories ?? false) || storyTrees.length > 0);
  const input = sourceFilter((options.stories ?? false) || storyTrees.length > 0, BUNDLED_FILE);
  const ws = readWorkspace(repoRoot);
  const source = sourcePackages(ws, sourceDirs);
  const served = [...sourceDirs, ...[...source].map((name) => ws.dirs.get(name)!)];
  const bundled = bundledDirs(repoRoot, sourceDirs, ws, source);
  const bundles = (specifier: string) => !source.has(packageOf(specifier));
  const isStory = (file: string) => STORY_FILE.test(file) && under(file, storyTrees);
  const entries = entryFiles(repoRoot);
  let listed = new Set<string>();
  let sourced = new Set<string>();
  let fromSourceEntry = (_specifier: string) => false;
  let stamp = '';
  return {
    name: 'weasel:prebundle-workspace',
    apply: 'serve',
    config() {
      // vite's less/sass worker pool only unrefs its threads on close, so every restart left its workers running, each a
      // whole isolate (vite 8.3). Compiling on the main thread starts none.
      const css = { preprocessorMaxWorkers: 0 };
      if (off) return { css };
      const servedFiles = [
        ...filesUnder(served, read),
        ...filesUnder(storyTrees, (file) => STORY_FILE.test(file)),
        ...(options.servedFiles ?? []),
      ];
      sourced = sourcedFromBundled(servedFiles, bundled);
      fromSourceEntry = namesSourced(entries, sourced);
      listed = new Set([...specifiersOf([...servedFiles, ...sourced])].filter((s) => bundles(s) && !fromSourceEntry(s)));
      const inBundles = filesUnder(bundled, (file) => input(file) && !isStory(file) && !sourced.has(file)).sort();
      stamp = bundleStamp([...sourced].sort(), inBundles);
      const imported = [...sourced].filter((file) => !isStory(file)).length;
      if (imported) console.info(`prebundle: serving ${imported} module(s) of bundled packages from source, since source imports them by path`);
      return {
        css,
        optimizeDeps: {
          include: [...listed].sort(),
          // Without the extensions the optimizer leaves every .tsx file external, served from source.
          extensions: ['.tsx', '.jsx'],
          rolldownOptions: {
            plugins: [viteQueriesExternal(), sourcedExternal(() => sourced, entries), sourcedStarsNamed(() => sourced)],
            // vite names a bundle's URL (`?v=`) from its config and lockfile, never the bundle's contents, and serves it
            // `immutable`: a re-bundle under the same name runs the old copy in the browser until a hard reload. The
            // stamp is the contents, and an intro is part of the config vite hashes.
            output: { intro: `/* weasel-prebundle ${stamp.slice(0, 12)} */` },
          },
        },
      };
    },
    configResolved(config) {
      if (off || !recordStamp(config.cacheDir, stamp)) return;
      // Each environment's optimizer reads its own resolved options. Never set false: it would outrank a forced restart.
      for (const env of Object.values(config.environments)) env.optimizeDeps.force = true;
    },
    configureServer(server) {
      if (off || options.watch === false) return;
      server.watcher.add(bundled);
      let timer: ReturnType<typeof setTimeout> | undefined;
      // A restart outlasts the debounce, and two at once race for the port: the second dies `already in use`.
      let restarting: Promise<void> | undefined;
      let again = false;
      const restart = () => {
        if (restarting) { again = true; return; }
        restarting = restartLeavingNothing(server).finally(() => {
          restarting = undefined;
          if (again) { again = false; restart(); }
        });
      };
      const rebundle = (why: string) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          server.config.logger.info(`re-bundling workspace packages: ${why}`, { timestamp: true });
          restart();
        }, 200);
      };
      const fromSource = (file: string) => under(file, served) || isStory(file) || sourced.has(file);
      const onFile = (file: string) => {
        if (!input(file)) return;
        if (!fromSource(file)) return under(file, bundled) ? rebundle(relative(repoRoot, file)) : undefined;
        if (!read(file)) return;
        let code: string;
        try { code = readFileSync(file, 'utf8'); } catch { return; }
        const fresh = specifiersIn(code).find((s) => bundles(s) && !listed.has(s) && !fromSourceEntry(s));
        if (fresh) return rebundle(`${fresh} is newly imported`);
        const reached = pathImportsIn(code).map((s) => resolvePath(dirname(file), s));
        const bundledNow = reached.find((target) => target && under(target, bundled) && !sourced.has(target));
        if (bundledNow) rebundle(`${relative(repoRoot, bundledNow)} is newly imported by path`);
      };
      server.watcher.on('change', onFile);
      server.watcher.on('add', onFile);
      server.watcher.on('unlink', (file) => input(file) && !fromSource(file) && under(file, bundled) && rebundle(relative(repoRoot, file)));
    },
  };
}
