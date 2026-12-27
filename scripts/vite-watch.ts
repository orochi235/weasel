import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { watchRecovery } from '../packages/forge/src/vite/watchRecovery.ts';
import { settledWatch } from '../packages/forge/src/vite/watchSettle.ts';

/**
 * How every dev server in the repo watches files.
 *
 * It stays off the agent worktrees under this checkout's `.claude/`: each is a whole second checkout, with its own
 * `node_modules`, and watching them costs the server for files it never serves. Anchored to this checkout, so a
 * server started inside a worktree still watches itself.
 *
 * It reports a change only once the write has settled, as forge's plugin does (`settledWatch`);
 * `scripts/watch-settle.mjs` reproduces the change chokidar drops without it off macOS.
 *
 * An edit the OS never reports is served anyway, by `watchRecovery` from `@weasel-js/forge/vite`.
 *
 * `WEASEL_UNWATCHED=1` turns watching off (`unwatched`). The Playwright suites set it for their servers: on a fleet
 * node the files `onto` has just synced are reported seconds late, and each re-bundle restarts the server under a test.
 */
export function devWatch(): Plugin[] {
  const ignored = resolve(import.meta.dirname, '..', '.claude') + '/**';
  return [
    {
      name: 'weasel:dev-watch',
      config: () => ({ server: { watch: { ignored: [ignored], ...settledWatch(undefined) } } }),
    },
    watchRecovery(),
    ...(process.env.WEASEL_UNWATCHED ? [unwatched()] : []),
  ];
}

/**
 * Turns the file watcher off, for a server no edit should reach: one that only loads modules through a dev config and
 * exits (`check:forge-stories`), or one a test suite drives. Watched, a file another process writes can restart it (`prebundleWorkspace` re-bundles on a
 * package edit), and a module evaluating through the closed server's runner then fails its next import with
 * `transport was disconnected, cannot call "fetchModule"`. An inline `server.watch: null` cannot do this: vite's
 * config merge skips a null, so `devWatch`'s options win. A config hook that runs last sets it.
 */
export function unwatched(): Plugin {
  return {
    name: 'weasel:unwatched',
    enforce: 'post',
    config(config) {
      config.server = { ...config.server, watch: null };
    },
  };
}
