import { isAbsolute, relative } from 'node:path';
import { type EnvironmentModuleNode, normalizePath, type Plugin, type ViteDevServer } from 'vite';
import { fileTimeOf, type MissedEvent, pendingReads, servedFiles, WATCH_LATENCY_MS, withoutQuery } from './watchServed.ts';

/** The plugin's name; a server with two copies runs only the first, ahead of forge's own a config names one. */
export const WATCH_RECOVERY = 'weasel-watch-recovery';

/** Options for the `watchRecovery` vite plugin. */
export interface WatchRecoveryOptions {
  /**
   * How long the watcher must have reported nothing before the served files are checked for changes it missed,
   * and how often they are checked while it stays quiet, in milliseconds. Default 2000. Past what one timer holds,
   * `Infinity` among them, the files are checked only as they are served. A change a request or a check finds is
   * replayed once it has gone unreported for half a second, so the watcher's own event is not replayed twice. Throws a
   * `RangeError` for a value that is not above 0.
   */
  quietMs?: number;
}

const QUIET_MS = 2000;
/** The copies `forge` adds of its own, which give way to one the config names. */
const fallbacks = new WeakSet<Plugin>();
// `@weasel-js/registry`'s LONGEST_TIMER_MS: vitest's config loads this file before any package is built.
export const LONGEST_TIMER_MS = 2 ** 31 - 1;

/** What the plugin tells other plugins, as its `api`. */
export interface WatchRecoveryApi {
  /** Whether served files are checked once the watcher goes quiet, and not only as they are served. */
  sweeps: boolean;
}

/** The copy of the recovery plugin that runs among `plugins`: the first a config names, else forge's own. */
export function recoveryIn(plugins: readonly Plugin[]): Plugin<WatchRecoveryApi> | undefined {
  const copies = plugins.filter((p) => p.name === WATCH_RECOVERY);
  return copies.find((p) => !fallbacks.has(p)) ?? copies[0];
}

type Environments = ViteDevServer['environments'];

/** The imports each module had as its last transform started. */
type ImportsBefore = WeakMap<EnvironmentModuleNode, EnvironmentModuleNode['importedModules']>;

/**
 * The files `file`'s finished transforms pulled in, or undefined while none has finished: a module mid-transform, or
 * invalidated, has not settled what it imports.
 */
function pulledInBy(environments: Environments, file: string, before: ImportsBefore, skipped: (file: string) => boolean): Set<string> | undefined {
  let current: Set<string> | undefined;
  for (const environment of Object.values(environments)) {
    for (const mod of environment.moduleGraph.getModulesByFile(file) ?? []) {
      if (!mod.transformResult) continue;
      current ??= new Set();
      // Vite makes a new set for each transform that imports anything; a stylesheet that imports nothing keeps its old one.
      if (before.get(mod) === mod.importedModules) continue;
      // Only a file-only entry, as a stylesheet's `@import` makes: a virtual module's id can look like a path.
      for (const dep of mod.importedModules) if (dep.type === 'asset' && dep.file && !skipped(dep.file)) current.add(dep.file);
    }
  }
  return current;
}

const graphed = (environments: Environments, file: string) =>
  Object.values(environments).some((environment) => environment.moduleGraph.getModulesByFile(file)?.size);

/** The path a request URL names under `base`, decoded; undefined for a malformed one, which is vite's to answer. */
function requestPathOf(raw: string, base: string): string | undefined {
  let url = withoutQuery(raw);
  if (base !== '/' && url.startsWith(base)) url = url.slice(base.length - 1);
  try {
    return decodeURI(url);
  } catch {
    return undefined;
  }
}

/**
 * Runs `sweep` every `quietMs`, and again `WATCH_LATENCY_MS` after one that found a change not yet due, since that
 * waits out the watcher's latency rather than another quiet interval.
 */
function sweepEvery(quietMs: number, sweep: () => boolean) {
  let recheck: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    if (!sweep() || quietMs <= WATCH_LATENCY_MS || recheck !== undefined) return;
    recheck = setTimeout(() => {
      recheck = undefined;
      run();
    }, WATCH_LATENCY_MS);
    recheck.unref();
  };
  const timer = setInterval(run, quietMs);
  timer.unref();
  return {
    stop() {
      clearInterval(timer);
      clearTimeout(recheck);
    },
  };
}

/** One dev server's recovery: what it served, its timers, and the listeners that feed them. */
function startRecovery(server: ViteDevServer, quietMs: number) {
  const read = pendingReads();
  const served = servedFiles();
  const importsBefore: ImportsBefore = new WeakMap();
  const cacheDir = `${normalizePath(server.config.cacheDir)}/`;
  let lastEvent = 0;
  let replaying = false;

  const invalidate = (file: string) => {
    for (const environment of Object.values(server.environments)) environment.moduleGraph.onFileChange(file);
  };

  /** A deletion, reported or replayed. Vite's own unlink only unhooks importers: with HMR off the transform would stay. */
  const deleted = (file: string) => {
    invalidate(file);
    served.gone(file);
  };

  const recover = (file: string, event: MissedEvent, outcome: string) => {
    const name = relative(server.config.root, file);
    const { logger } = server.config;
    if (event === 'unlink') {
      deleted(file);
      logger.warn(`[watch] ${name} was deleted with no file event; dropping it from the page`, { timestamp: true });
    } else {
      invalidate(file);
      served.restamp(file);
      logger.warn(`[watch] ${name} ${event === 'add' ? 'was created' : 'changed'} with no file event; ${outcome}`, { timestamp: true });
    }
    replaying = true;
    try {
      server.watcher.emit(event, file);
    } finally {
      replaying = false;
    }
  };

  const skipped = (file: string) => !isAbsolute(file) || file.includes('/node_modules/') || file.startsWith(cacheDir);

  /** Learns what `file`'s transform pulled in, which vite enters in the module graph only after every plugin's. */
  const learnDepsOf = (file: string) => {
    const current = pulledInBy(server.environments, file, importsBefore, skipped);
    if (current) served.pulledIn(file, current);
  };

  const sweep = (): boolean => {
    const now = Date.now();
    if (now - lastEvent < quietMs) return false;
    for (const file of served.goneFiles()) if (!graphed(server.environments, file)) served.drop(file);
    for (const file of served.files()) learnDepsOf(file);
    const { due, waiting } = served.sweep(now);
    for (const [file, event] of due) recover(file, event, 'pushing it to the page');
    return waiting;
  };

  /** Replays what a request finds missed and due, leaving to the watcher what its own event may still report. */
  const check = (file: string) => {
    learnDepsOf(file);
    const now = Date.now();
    for (const each of [file, ...served.depsOf(file)]) {
      const owed = served.owed(each, now, true);
      if (owed?.due) recover(each, owed.event, 'serving the new text');
    }
  };

  /** Learns the file a request URL that is not its module's own names, once vite has served it. */
  const learn = (url: string) => {
    if (served.fileAt(url) !== undefined) return;
    server.environments.client.moduleGraph.getModuleByUrl(url).then(
      (mod) => mod?.file && served.alias(url, mod.file),
      () => {},
    );
  };

  const heard = (['add', 'change', 'unlink'] as const).map((event) => {
    const listener = (path: string) => {
      if (replaying) return;
      lastEvent = Date.now();
      const file = normalizePath(path);
      if (event === 'unlink') deleted(file);
      else served.restamp(file);
    };
    server.watcher.on(event, listener);
    return [event, listener] as const;
  });
  const { base } = server.config;
  server.middlewares.use(function weaselWatchRecovery(req, res, next) {
    const url = requestPathOf(req.url ?? '', base);
    if (url === undefined) {
      next();
      return;
    }
    const file = served.fileAt(url);
    if (file !== undefined) check(file);
    else if (req.method === 'GET') {
      // Only a response that served something can name a module; a miss leaves nothing behind to go stale.
      res.once('finish', () => (res.statusCode === 304 || (res.statusCode >= 200 && res.statusCode < 300)) && learn(url));
    }
    next();
  });
  const timers = quietMs <= LONGEST_TIMER_MS ? sweepEvery(quietMs, sweep) : undefined;

  return {
    read,
    served,
    skipped,
    transforming: (mod: EnvironmentModuleNode) => void importsBefore.set(mod, mod.importedModules),
    stop() {
      for (const [event, listener] of heard) server.watcher.off(event, listener);
      timers?.stop();
      read.clear();
      served.clear();
    },
  };
}

type Recovery = ReturnType<typeof startRecovery>;

/** How a module's read and stamp are told apart from the same id in another environment. */
const keyOf = (environment: string, id: string) => `${environment}\0${id}`;

/**
 * A plugin that serves an edit the OS never reported. Each module vite serves from a file is stamped with the file's
 * modification time when vite reads it. A request for a module whose file has changed since, and a check of every
 * served file once the watcher has been quiet for `quietMs`, replays the missed change through vite's watcher: the
 * module is transformed again and the open page gets the update, or a reload, as it would have from the event.
 * Each recovery logs one line naming the file.
 */
export function watchRecovery({ quietMs = QUIET_MS }: WatchRecoveryOptions = {}): Plugin {
  if (!(quietMs > 0)) throw new RangeError(`watchRecovery: quietMs must be above 0, got ${quietMs}`);
  /** Each server's recovery, under each of its environments, so two live servers sharing this plugin keep their own. */
  const recoveries = new WeakMap<object, Recovery>();

  const self: Plugin<WatchRecoveryApi> = {
    name: WATCH_RECOVERY,
    apply: 'serve',
    api: { sweeps: quietMs <= LONGEST_TIMER_MS },
    configureServer(server) {
      if (server.config.server.watch === null || recoveryIn(server.config.plugins) !== self) return;
      const recovery = startRecovery(server, quietMs);
      for (const environment of Object.values(server.environments)) recoveries.set(environment, recovery);
    },
    load: {
      order: 'pre',
      handler(id) {
        const recovery = recoveries.get(this.environment);
        const file = withoutQuery(id);
        if (!recovery || recovery.skipped(file)) return;
        recovery.read.set(keyOf(this.environment.name, id), fileTimeOf(file));
      },
    },
    transform: {
      order: 'pre',
      handler(_code, id) {
        const recovery = recoveries.get(this.environment);
        if (!recovery) return;
        const key = keyOf(this.environment.name, id);
        const read = recovery.read.take(key);
        if (this.environment.mode !== 'dev') return;
        const mod = this.environment.moduleGraph.getModuleById(id);
        if (mod) recovery.transforming(mod);
        if (read === undefined || !mod?.file) return;
        // Only the client's modules are asked for by URL; the rest are found by the quiet check.
        const url = this.environment.name === 'client' && mod.url ? withoutQuery(mod.url) : undefined;
        recovery.served.stamp(mod.file, key, read.mtime, read.at, url);
      },
    },
    buildEnd() {
      recoveries.get(this.environment)?.stop();
    },
  };
  return self;
}

/** A `watchRecovery()` with its defaults that runs only when the config names no copy of its own. */
export function createFallbackWatchRecovery(): Plugin {
  const plugin = watchRecovery();
  fallbacks.add(plugin);
  return plugin;
}
