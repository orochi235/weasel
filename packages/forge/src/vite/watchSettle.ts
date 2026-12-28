import type { WatchOptions } from 'vite';

/** chokidar's wait for a write to finish: a change is reported once the file has held still this long. */
export const WRITE_SETTLE = { stabilityThreshold: 50, pollInterval: 10 } as const;

/**
 * The watch options that make a server report a change only once its write has settled, or undefined where the config
 * says how to wait or watches nothing. Chokidar drops a `change` within 50 ms of the last one it reported, so a second
 * quick save would leave the first text served. FSEvents reports a path's changes far enough apart not to need this,
 * but whether chokidar will use it is not known before it starts: it stops at 128 watchers in a process, and polls.
 */
export function settledWatch(watch: WatchOptions | null | undefined): { awaitWriteFinish: typeof WRITE_SETTLE } | undefined {
  return watch === null || watch?.awaitWriteFinish !== undefined ? undefined : { awaitWriteFinish: WRITE_SETTLE };
}

/** Whether a watcher polls its files, by `options` as chokidar resolved them; it reads `usePolling` only off FSEvents. */
export const pollsFiles = (options: WatchOptions): boolean => options.usePolling === true && !options.useFsEvents;

/** How late a healthy watcher's report of a change can be with none of its options adding to it: FSEvents runs ~100 ms. */
export const WATCH_LATENCY_MS = 500;

/**
 * How long after a change a healthy watcher may still report it, by `options` as chokidar resolved them: its wait for a
 * write to settle, its wait for a deleted file to come back, and its polling interval all add to `WATCH_LATENCY_MS`.
 */
export function watchLatencyOf(options: WatchOptions): number {
  const { awaitWriteFinish, atomic, interval = 0, binaryInterval = 0 } = options;
  let latency = WATCH_LATENCY_MS;
  if (typeof awaitWriteFinish === 'object') latency += (awaitWriteFinish.stabilityThreshold ?? 0) + (awaitWriteFinish.pollInterval ?? 0);
  if (typeof atomic === 'number') latency += atomic;
  // Chokidar polls a binary file at its own interval.
  if (pollsFiles(options)) latency += Math.max(interval, binaryInterval);
  return latency;
}
