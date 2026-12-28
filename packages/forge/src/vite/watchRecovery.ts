import type { IncomingMessage } from 'node:http';
import { isAbsolute, relative } from 'node:path';
import { type EnvironmentModuleNode, isCSSRequest, normalizePath, type Plugin, type ViteDevServer } from 'vite';
import { fileTimeOf, type MissedEvent, pendingReads, servedFiles, withoutQuery } from './watchServed.ts';
import { watchLatencyOf } from './watchSettle.ts';

/** The plugin's name; a server with two copies runs only the first, ahead of forge's own a config names one. */
export const WATCH_RECOVERY = 'weasel-watch-recovery';

/** Options for the `watchRecovery` vite plugin. */
export interface WatchRecoveryOptions {
  /**
   * How long the watcher must have reported nothing before the served files are checked for changes it missed,
   * and how often they are checked while it stays quiet, in milliseconds. Default 2000. Past what one timer holds,
   * `Infinity` among them, the files are checked only as they are served. A change a request or a check finds is
   * replayed once the watcher's own event for it can no longer arrive, so no change is replayed twice: half a second,
   * plus what `server.watch` adds by `awaitWriteFinish`, `atomic`, or a polling interval. Throws a `RangeError` for a
   * value that is not above 0.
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

/** The files the transform `mod` just finished inlined, as a stylesheet's `@import`s are. */
function inlinedBy(mod: EnvironmentModuleNode, before: ImportsBefore, skipped: (file: string) => boolean): Set<string> {
  // Vite makes a new set for each transform that imports anything; a stylesheet that imports nothing keeps its old one.
  if (before.get(mod) === mod.importedModules) return new Set();
  // Only a file-only entry, as a stylesheet's `@import` makes: a virtual module's id can look like a path.
  return new Set([...mod.importedModules].flatMap(({ type, file }) => (type === 'asset' && file && !skipped(file) ? [file] : [])));
}

/**
 * Calls `finished` with each module whose transform `environment` finishes, and returns what stops it. Vite enters a
 * stylesheet's imports in the module graph after every plugin's hooks, so only its taking the result is late enough;
 * a transform that fails never gets there.
 */
function onTransformed(environment: Environments[string], finished: (mod: EnvironmentModuleNode) => void): () => void {
  const graph = environment.moduleGraph;
  const taken = graph.updateModuleTransformResult;
  const watched: typeof taken = (mod, result) => {
    taken.call(graph, mod, result);
    if (result) finished(mod);
  };
  graph.updateModuleTransformResult = watched;
  return () => {
    if (graph.updateModuleTransformResult === watched) graph.updateModuleTransformResult = taken;
  };
}

/** How a module's read and stamp are told apart from the same id in another environment. */
const keyOf = (environment: string, id: string) => `${environment}\0${id}`;

const graphed = (environments: Environments, file: string) =>
  Object.values(environments).some((environment) => environment.moduleGraph.getModulesByFile(file)?.size);

/** A request a browser makes to show a page, which vite never answers with a module. */
const NAVIGATION = /^(?:document|iframe|frame|fencedframe)$/;

/**
 * The URL `req` asks vite's module graph for, read as vite's own middleware reads it under `base`; undefined for a
 * navigation, and for a malformed URL, which is vite's to answer.
 */
function moduleUrlOf(req: IncomingMessage, base: string): string | undefined {
  if (NAVIGATION.test(String(req.headers['sec-fetch-dest']))) return undefined;
  let url = req.url ?? '';
  if (base !== '/' && url.startsWith(base)) url = url.slice(base.length - 1);
  try {
    url = decodeURI(url).replace('__x00__', '\0');
  } catch {
    return undefined;
  }
  if (url.startsWith('/@id/')) url = url.slice('/@id/'.length);
  const linked = isCSSRequest(url) && req.headers.accept?.includes('text/css') && !/[?&]direct\b/.test(url);
  return linked ? url.replace(/\?|$/, (query) => (query ? '?direct&' : '?direct')) : url;
}

/**
 * Runs `sweep` every `quietMs`, and again `latency` after one that found a change not yet due, since that waits
 * out the watcher's latency rather than another quiet interval.
 */
function sweepEvery(quietMs: number, latency: number, sweep: () => boolean) {
  let recheck: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    if (!sweep() || quietMs <= latency || recheck !== undefined) return;
    recheck = setTimeout(() => {
      recheck = undefined;
      run();
    }, latency);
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
  const latency = watchLatencyOf(server.watcher.options);
  const served = servedFiles(latency);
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

  const unhooks = Object.values(server.environments).map((environment) =>
    onTransformed(environment, (mod) => {
      if (mod.id) served.pulledIn(keyOf(environment.name, mod.id), inlinedBy(mod, importsBefore, skipped));
    }),
  );

  const sweep = (): boolean => {
    const now = Date.now();
    if (now - lastEvent < quietMs) return false;
    for (const file of served.goneFiles()) if (!graphed(server.environments, file)) served.drop(file);
    const { due, waiting } = served.sweep(now);
    for (const [file, event] of due) recover(file, event, 'pushing it to the page');
    return waiting;
  };

  /** Replays what a request finds missed and due, leaving to the watcher what its own event may still report. */
  const check = (file: string) => {
    const now = Date.now();
    for (const each of [file, ...served.depsOf(file)]) {
      const owed = served.owed(each, now, true);
      if (owed?.due) recover(each, owed.event, 'serving the new text');
    }
  };

  /** The file of the client module `req` names, if vite has one, by any URL that resolves to it. */
  const fileNamedBy = async (req: IncomingMessage): Promise<string | undefined> => {
    const url = moduleUrlOf(req, server.config.base);
    if (url === undefined) return undefined;
    const { moduleGraph } = server.environments.client;
    try {
      const [, id] = await moduleGraph.resolveUrl(url);
      return moduleGraph.getModuleById(id)?.file ?? undefined;
    } catch {
      return undefined;
    }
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
  server.middlewares.use(function weaselWatchRecovery(req, _res, next) {
    if (req.method !== 'GET') {
      next();
      return;
    }
    fileNamedBy(req)
      .then((file) => {
        // A request for no client module may render a page, whose cached server modules reach no hook.
        for (const each of file === undefined ? served.serverFiles() : [file]) check(each);
      })
      .then(() => next(), next);
  });
  const timers = quietMs <= LONGEST_TIMER_MS ? sweepEvery(quietMs, latency, sweep) : undefined;

  return {
    read,
    served,
    skipped,
    transforming: (mod: EnvironmentModuleNode) => void importsBefore.set(mod, mod.importedModules),
    stop() {
      for (const [event, listener] of heard) server.watcher.off(event, listener);
      for (const unhook of unhooks) unhook();
      timers?.stop();
      read.clear();
      served.clear();
    },
  };
}

type Recovery = ReturnType<typeof startRecovery>;

/**
 * A plugin that serves an edit the OS never reported. Each module vite serves from a file is stamped with the file's
 * modification time when vite reads it, and compared with the file again when it is requested, when a request names no
 * client module (for the modules a server environment loaded, which that request may render), and once the watcher has
 * been quiet for `quietMs` (every module). A change found is replayed through vite's watcher: the module is
 * transformed again and the open page gets the update, or a reload, as it would have from the event.
 * Each recovery logs one line naming the file.
 */
export function watchRecovery({ quietMs = QUIET_MS }: WatchRecoveryOptions = {}): Plugin {
  if (!(quietMs > 0)) throw new RangeError(`watchRecovery: quietMs must be above 0, got ${quietMs}`);
  /** Each server's recovery, under each of its environments, so two live servers sharing this plugin keep their own. */
  const recoveries = new WeakMap<object, Recovery>();
  /** The context of each transform seen, which a copy listed twice is called with twice. */
  const transforms = new WeakSet<object>();

  const self: Plugin<WatchRecoveryApi> = {
    name: WATCH_RECOVERY,
    apply: 'serve',
    // Vite stops at the first load hook that returns code, so this one has to run ahead of it.
    enforce: 'pre',
    api: { sweeps: quietMs <= LONGEST_TIMER_MS },
    configureServer(server) {
      if (server.config.server.watch === null || recoveryIn(server.config.plugins) !== self) return;
      // A config can list this one copy twice, and vite then calls each hook twice.
      if (Object.values(server.environments).some((environment) => recoveries.has(environment))) return;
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
        if (!recovery || transforms.has(this)) return;
        transforms.add(this);
        const key = keyOf(this.environment.name, id);
        const read = recovery.read.take(key);
        if (this.environment.mode !== 'dev') return;
        const mod = this.environment.moduleGraph.getModuleById(id);
        if (!mod) return;
        recovery.transforming(mod);
        if (!mod.file || recovery.skipped(mod.file)) return;
        // A plugin whose load hook still ran first leaves no read, and an edit since its own goes unseen here.
        const mtime = read?.mtime ?? fileTimeOf(mod.file);
        if (typeof mtime === 'number') recovery.served.stamp(mod.file, key, mtime, read?.at ?? Date.now(), this.environment.name === 'client');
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
