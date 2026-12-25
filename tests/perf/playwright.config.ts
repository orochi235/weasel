import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { perfLaunchArgs } from './lib/launchArgs';
import { pickSuitePort } from '../../scripts/lib/suitePort.ts';
import { VITE_CACHE_ENV, suiteCacheDir } from '../../scripts/lib/e2e-vite-cache.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../..');
const port = await pickSuitePort('WEASEL_PERF_PORT');

// Performance / stress harness. These specs drive the demos under a real GL
// renderer and assert on wall-clock timing and crash-freedom — they are NOT
// pixel-baseline tests, so they deliberately live outside tests/visual/ where
// their timing-sensitive assertions would otherwise red the visual gate on
// slow shared CI runners. Run manually with `npm run test:perf`.
export default defineConfig({
  testDir: here,
  testMatch: /\.spec\.ts$/,
  use: {
    baseURL: `http://localhost:${port}`,
    headless: true,
    launchOptions: { args: perfLaunchArgs },
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npx vite --config vite.config.ts --port ${port}`,
    cwd: repoRoot,
    port,
    // vite.config.ts loads vite-plugin-wake, which otherwise stops any other
    // running copy of this app to take its remembered port. WAKE_EXTRA runs
    // an extra copy on exactly this port instead, leaving a developer's dev
    // server alone.
    // WEASEL_UNWATCHED keeps a late file event from restarting the server mid-test.
    // The optimizer cache is this run's own, removed by the teardown.
    env: { WAKE_EXTRA: String(port), WEASEL_UNWATCHED: '1', [VITE_CACHE_ENV]: suiteCacheDir(repoRoot, 'perf', port) },
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  globalTeardown: resolve(repoRoot, 'scripts/lib/e2e-vite-cache.ts'),
  retries: 0,
  workers: 1,
});
