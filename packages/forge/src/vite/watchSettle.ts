import { createRequire } from 'node:module';
import type { WatchOptions } from 'vite';

/** chokidar's wait for a write to finish: a change is reported once the file has held still this long. */
export const WRITE_SETTLE = { stabilityThreshold: 50, pollInterval: 10 } as const;

/** How chokidar watches: macOS's FSEvents, stat polling, or `fs.watch`. */
export type WatchBackend = 'fsevents' | 'polling' | 'native';

/** What chokidar reads besides the config to choose its backend. */
export interface WatchHost {
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  /** Whether the `fsevents` module loads where vite's chokidar requires it from. */
  fseventsLoads?: boolean;
}

let fseventsLoad: boolean | undefined;
const viteLoadsFsevents = () => {
  if (fseventsLoad === undefined) {
    try {
      const requireOwn = createRequire(import.meta.url);
      createRequire(requireOwn.resolve('vite'))('fsevents');
      fseventsLoad = true;
    } catch {
      fseventsLoad = false;
    }
  }
  return fseventsLoad;
};

/** The backend vite's chokidar picks for `watch`, by the precedence of the copy vite bundles. */
export function watchBackend(watch: WatchOptions | undefined, host: WatchHost = {}): WatchBackend {
  const { platform = process.platform, env = process.env } = host;
  if ((watch?.useFsEvents ?? !watch?.usePolling) && platform === 'darwin' && (host.fseventsLoads ?? viteLoadsFsevents())) return 'fsevents';
  let polling = watch?.usePolling ?? platform === 'darwin';
  const fromEnv = env.CHOKIDAR_USEPOLLING?.toLowerCase();
  if (fromEnv !== undefined) polling = fromEnv !== 'false' && fromEnv !== '0' && fromEnv !== '';
  return polling ? 'polling' : 'native';
}

/**
 * The watch options that make a server report a change only once its write has settled, or undefined where none are
 * needed or the config already says. Every backend but fsevents drops a `change` within 50 ms of the last one it
 * reported, so a second quick save would leave the first text served; fsevents reports a path's changes ~100 ms apart.
 */
export function settledWatch(watch: WatchOptions | null | undefined, host?: WatchHost): { awaitWriteFinish: typeof WRITE_SETTLE } | undefined {
  if (watch === null || watch?.awaitWriteFinish !== undefined || watchBackend(watch, host) === 'fsevents') return undefined;
  return { awaitWriteFinish: WRITE_SETTLE };
}
