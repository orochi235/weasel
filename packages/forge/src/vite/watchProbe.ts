import { mkdirSync, mkdtempSync, rmdirSync, rmSync, statSync, watch as fsWatch, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';
import { messageOf } from '../messageOf.ts';
import { LONGEST_TIMER_MS, recoveryIn } from './watchRecovery.ts';
import { pollsFiles } from './watchSettle.ts';

/**
 * Starts a watch on a directory and returns what stops it. Only a report made after the probe has written its file
 * counts, so one about the directory itself, or one made while the watch starts, does not settle the probe. A watch that
 * fails calls `onFail`, or throws as it starts: it can report nothing more, so the probe answers false.
 */
export type WatchDir = (dir: string, onEvent: () => void, onFail: () => void) => () => void;

export interface FileEventsOptions {
  /**
   * How long to wait for the report, in milliseconds; past `2 ** 31 - 1`, and at `Infinity`, it waits until the report.
   * Default 5000. A value below 0, or NaN, rejects with a `RangeError`.
   */
  waitMs?: number;
  /** Default: `fs.watch`. */
  watch?: WatchDir;
  /**
   * The directory to make the probe's own directory in, which puts the probe on that directory's filesystem. Default:
   * the OS temp directory.
   */
  in?: string;
  /** Ends the probe before it answers: it stops watching, removes its directory, and rejects with the signal's reason. */
  signal?: AbortSignal;
}

const WAIT_MS = 5000;
const REWRITE_MS = 250;
const PROBE_FILE = 'probe';
/** What the name of a probe's own directory starts with. */
const PROBE_DIR = '.forge-watch-';

const watchDir: WatchDir = (dir, onEvent, onFail) => {
  const watcher = fsWatch(dir, (_event, filename) => {
    if (filename === null || filename === PROBE_FILE) onEvent();
  });
  watcher.on('error', onFail);
  return () => watcher.close();
};

/**
 * Writes a file in a directory of its own, made in `in`, and answers whether the OS reported the write within the
 * wait. Rejects when it cannot write the file, which says nothing about the watcher. It keeps the process running until
 * it answers; `signal` ends it sooner.
 */
export function fileEventsArrive({ waitMs = WAIT_MS, watch = watchDir, in: parent = tmpdir(), signal }: FileEventsOptions = {}): Promise<boolean> {
  return new Promise((resolve, reject) => {
    if (!(waitMs >= 0)) {
      reject(new RangeError(`fileEventsArrive: waitMs must be 0 or more, got ${waitMs}`));
      return;
    }
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    let dir: string;
    try {
      dir = mkdtempSync(join(parent, PROBE_DIR));
    } catch (err) {
      reject(err);
      return;
    }
    let settled = false;
    let writes = 0;
    let written = false;
    let stop: (() => void) | undefined;
    let rewrite: ReturnType<typeof setInterval> | undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;
    const stopWatch = () => {
      try {
        stop?.();
      } catch {
        // A watch that fails to stop has still answered; the probe settles regardless.
      }
    };
    const settle = (end: () => void) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener('abort', abort);
      clearInterval(rewrite);
      clearTimeout(deadline);
      stopWatch();
      try {
        rmSync(dir, { recursive: true, force: true });
      } catch {
        // A probe directory left behind is clutter, not a wrong answer.
      }
      end();
    };
    const fail = () => settle(() => resolve(false));
    const abort = () => settle(() => reject(signal?.reason));
    const write = () => {
      try {
        writeFileSync(join(dir, PROBE_FILE), String(writes++));
        written = true;
      } catch (err) {
        settle(() => reject(err));
      }
    };
    signal?.addEventListener('abort', abort);
    try {
      stop = watch(
        dir,
        () => {
          if (written) settle(() => resolve(true));
        },
        fail,
      );
    } catch {
      fail();
      return;
    }
    if (settled) {
      stopWatch();
      return;
    }
    write();
    if (settled) return;
    rewrite = setInterval(write, REWRITE_MS);
    if (waitMs <= LONGEST_TIMER_MS) deadline = setTimeout(fail, waitMs);
  });
}

const UNREPORTED = `[watch] a file written ${WAIT_MS / 1000} s ago has not been reported by the OS file watcher, `;
const PROBED = '[watch] the watch probe found the OS file watcher reporting no changes, ';
const FSEVENTSD = 'On macOS, look for `fseventsd` held at 100% CPU.';

const SILENT =
  'so an edit will not reach the page until file events arrive again. `server.watch: { usePolling: true }` serves edits ' +
  'without them, and so does the `watchRecovery()` plugin beside `watchProbe()`. ' +
  FSEVENTSD;

const recovering = (sweeps: boolean) =>
  'so edits are found by their modification times instead: on the next request for the module' +
  (sweeps ? ', or within seconds once the watcher is quiet' : '') +
  ', each logged as it is served. ' +
  FSEVENTSD;

/** The plugin's name; forge leaves the probe to it when a server has one. */
export const WATCH_PROBE = 'weasel-watch-probe';

const probed = new WeakSet<ViteDevServer>();

/**
 * Where a probe writes for `server`: on the filesystem its sources are on, in its cache directory, which its
 * watcher ignores, unless that is on another device or takes no new directory, then in its root.
 */
function probeDirOf(server: ViteDevServer): string {
  const { cacheDir, root } = server.config;
  try {
    mkdirSync(cacheDir, { recursive: true });
    if (statSync(cacheDir).dev !== statSync(root).dev) return root;
    rmdirSync(mkdtempSync(join(cacheDir, PROBE_DIR)));
    return cacheDir;
  } catch {
    return root;
  }
}

/** What a server's probe is given. */
export interface WatchProbeContext {
  /** A writable directory on the filesystem the server's sources are on, which a probe writing a file writes it under. */
  in: string;
  /** Aborts when the dev server closes, after which nothing reads the probe's answer. */
  signal: AbortSignal;
}

/** Answers whether the OS is reporting file changes. */
export type WatchProbe = (context: WatchProbeContext) => Promise<boolean>;

/**
 * Logs a warning when a dev server that relies on file events is getting none. Probes each server once, by default by
 * writing a file where the server's sources are, and says nothing once `signal`, which ends with the server, aborts.
 */
export async function warnWhenWatchIsSilent(server: ViteDevServer, signal: AbortSignal, probe: WatchProbe = fileEventsArrive): Promise<void> {
  if (server.config.server.watch === null || pollsFiles(server.watcher.options) || probed.has(server)) return;
  probed.add(server);
  let arrived: boolean;
  try {
    arrived = await probe({ in: probeDirOf(server), signal });
  } catch (err) {
    if (!signal.aborted) server.config.logger.warn(`[watch] could not check whether the OS file watcher reports changes: ${messageOf(err)}`);
    return;
  }
  if (arrived || signal.aborted) return;
  const recovery = recoveryIn(server.config.plugins);
  const lead = probe === fileEventsArrive ? UNREPORTED : PROBED;
  server.config.logger.warn(lead + (recovery ? recovering(recovery.api?.sweeps ?? true) : SILENT));
}

/** Options for the `watchProbe` vite plugin. */
export interface WatchProbeOptions {
  /**
   * Answers whether the OS is reporting file changes: false makes the plugin log its warning. Called once, as the
   * dev server starts, and not at all where the server polls or does not watch. It is given a directory to
   * write `in` and a `signal` that aborts when the server closes. Default: `fileEventsArrive`, which writes a file
   * there and waits five seconds for the report.
   */
  probe?: WatchProbe;
}

/** A plugin giving any dev server the warning forge's own gives when the OS reports no file changes. */
export function watchProbe({ probe }: WatchProbeOptions = {}): Plugin {
  /** What ends each server's probe, under each of its environments, so two live servers sharing this plugin keep their own. */
  const probes = new WeakMap<object, AbortController>();
  return {
    name: WATCH_PROBE,
    apply: 'serve',
    configureServer(server) {
      const environments = Object.values(server.environments);
      // A config can list this one plugin twice, and vite then calls each hook twice.
      if (environments.some((environment) => probes.has(environment))) return;
      const ended = new AbortController();
      for (const environment of environments) probes.set(environment, ended);
      void warnWhenWatchIsSilent(server, ended.signal, probe);
    },
    buildEnd() {
      probes.get(this.environment)?.abort();
    },
  };
}
