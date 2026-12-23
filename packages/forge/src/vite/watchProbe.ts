import { mkdirSync, mkdtempSync, rmSync, statSync, watch as fsWatch, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';
import { messageOf } from '../messageOf.ts';
import { LONGEST_TIMER_MS, recoveryIn } from './watchRecovery.ts';
import { watchBackend, type WatchHost } from './watchSettle.ts';

/**
 * Starts a watch on a directory and returns what stops it. Only a report made after the probe has written its file
 * counts, so one about the directory itself, or one made while the watch starts, does not settle the probe.
 */
export type WatchDir = (dir: string, onEvent: () => void) => () => void;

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
}

const WAIT_MS = 5000;
const REWRITE_MS = 250;
const PROBE_FILE = 'probe';

const watchDir: WatchDir = (dir, onEvent) => {
  const watcher = fsWatch(dir, (_event, filename) => {
    if (filename === null || filename === PROBE_FILE) onEvent();
  });
  watcher.on('error', () => {});
  watcher.unref();
  return () => watcher.close();
};

/**
 * Writes a file in a directory of its own, made in `in`, and answers whether the OS reported the write within the
 * wait. Rejects when it cannot write the file, which says nothing about the watcher.
 */
export function fileEventsArrive({ waitMs = WAIT_MS, watch = watchDir, in: parent = tmpdir() }: FileEventsOptions = {}): Promise<boolean> {
  return new Promise((resolve, reject) => {
    if (!(waitMs >= 0)) {
      reject(new RangeError(`fileEventsArrive: waitMs must be 0 or more, got ${waitMs}`));
      return;
    }
    let dir: string;
    try {
      dir = mkdtempSync(join(parent, '.forge-watch-'));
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
    const write = () => {
      try {
        writeFileSync(join(dir, PROBE_FILE), String(writes++));
        written = true;
      } catch (err) {
        settle(() => reject(err));
      }
    };
    try {
      stop = watch(dir, () => {
        if (written) settle(() => resolve(true));
      });
    } catch {
      settle(() => resolve(false));
      return;
    }
    write();
    if (settled) return;
    rewrite = setInterval(write, REWRITE_MS);
    rewrite.unref();
    if (waitMs <= LONGEST_TIMER_MS) {
      deadline = setTimeout(() => settle(() => resolve(false)), waitMs);
      deadline.unref();
    }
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
 * Where the default probe writes for `server`: on the filesystem its sources are on, in its cache directory, which its
 * watcher ignores, unless that is on another device, then in its root.
 */
function probeDirOf(server: ViteDevServer): string {
  const { cacheDir, root } = server.config;
  mkdirSync(cacheDir, { recursive: true });
  return statSync(cacheDir).dev === statSync(root).dev ? cacheDir : root;
}

/**
 * Logs a warning when a dev server that relies on file events is getting none. Probes each server once, by default by
 * writing a file where the server's sources are.
 */
export async function warnWhenWatchIsSilent(server: ViteDevServer, probe?: () => Promise<boolean>, host?: WatchHost): Promise<void> {
  const { watch } = server.config.server;
  if (watch === null || watchBackend(watch, host) === 'polling' || probed.has(server)) return;
  probed.add(server);
  let arrived: boolean;
  try {
    arrived = await (probe ? probe() : fileEventsArrive({ in: probeDirOf(server) }));
  } catch (err) {
    server.config.logger.warn(`[watch] could not check whether the OS file watcher reports changes: ${messageOf(err)}`);
    return;
  }
  if (arrived) return;
  const recovery = recoveryIn(server.config.plugins);
  const lead = probe === undefined || probe === fileEventsArrive ? UNREPORTED : PROBED;
  server.config.logger.warn(lead + (recovery ? recovering(recovery.api?.sweeps ?? true) : SILENT));
}

/** Options for the `watchProbe` vite plugin. */
export interface WatchProbeOptions {
  /**
   * Answers whether the OS is reporting file changes: false makes the plugin log its warning. Called once, as the
   * dev server starts, and not at all where the server polls or does not watch. Default: `fileEventsArrive`,
   * which writes a file on the filesystem the server's sources are on and waits five seconds for the report.
   */
  probe?: () => Promise<boolean>;
}

/** A plugin giving any dev server the warning forge's own gives when the OS reports no file changes. */
export function watchProbe({ probe }: WatchProbeOptions = {}): Plugin {
  return {
    name: WATCH_PROBE,
    apply: 'serve',
    configureServer(server) {
      void warnWhenWatchIsSilent(server, probe);
    },
  };
}
