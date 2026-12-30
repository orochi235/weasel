import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FullConfig } from '@playwright/test';

/**
 * The environment variable a dev server's vite config reads for its optimizer cache, so a Playwright suite's
 * server gets a directory of its own. Beside a developer's dev server, or another run, a shared cache is
 * re-optimized by whichever starts after a package edit (`prebundleWorkspace` forces it when its content stamp
 * changed), replacing the bundles the other's browser is loading.
 */
export const VITE_CACHE_ENV = 'WEASEL_VITE_CACHE_DIR';

/** This run's cache directory for `app`'s suite server on `port`, under the repo's node_modules. */
export function suiteCacheDir(repoRoot: string, app: string, port: number): string {
  return resolve(repoRoot, `node_modules/.vite-${app}-e2e-${port}-${randomUUID()}`);
}

/**
 * A Playwright `globalTeardown`: removes the cache directory its suite's server was given, so random ports do not
 * pile directories up.
 */
export default function removeSuiteCache(config: FullConfig): void {
  const dir = config.webServer?.env?.[VITE_CACHE_ENV];
  if (dir) rmSync(dir, { recursive: true, force: true });
}
