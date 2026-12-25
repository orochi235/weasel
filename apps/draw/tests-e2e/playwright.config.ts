import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { pickSuitePort } from '../../../scripts/lib/suitePort.ts';
import { VITE_CACHE_ENV, suiteCacheDir } from '../../../scripts/lib/e2e-vite-cache.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');

// WeaselDraw's e2e suite, `npm run test:e2e:draw`. Not part of `npm test`; ci.yml
// runs it after the build, and so `test:fleet:postbuild` does. `DRAW_E2E_URL` aims it
// at a draw server already running, such as one `npm run dev:fleet` serves.
// An empty value means no remote, as unset does, so a cleared variable starts a local server.
const remote = process.env.DRAW_E2E_URL || undefined;
const port = remote ? 0 : await pickSuitePort('DRAW_E2E_PORT');

export default defineConfig({
  testDir: here,
  testMatch: /\.spec\.ts$/,
  use: {
    baseURL: remote ?? `http://localhost:${port}`,
    headless: true,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: remote ? undefined : {
    command: `npx vite --config apps/draw/vite.config.ts --port ${port}`,
    cwd: repoRoot,
    url: `http://localhost:${port}/weasel/draw/`,
    // apps/draw/vite.config.ts loads vite-plugin-wake, which otherwise stops
    // any other running copy of this app to take its remembered port.
    // WAKE_EXTRA runs an extra copy on exactly this port instead, leaving a
    // developer's dev server alone.
    // WEASEL_UNWATCHED keeps a late file event from restarting the server mid-test.
    // The optimizer cache is this run's own, removed by the teardown.
    env: { WAKE_EXTRA: String(port), WEASEL_UNWATCHED: '1', [VITE_CACHE_ENV]: suiteCacheDir(repoRoot, 'draw', port) },
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  globalTeardown: remote ? undefined : resolve(repoRoot, 'scripts/lib/e2e-vite-cache.ts'),
  retries: 0,
  workers: 1,
});
