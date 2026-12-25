import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { pickSuitePort } from '../../scripts/lib/suitePort.ts';
import { VITE_CACHE_ENV, suiteCacheDir } from '../../scripts/lib/e2e-vite-cache.ts';
import { SWIFTSHADER_ARGS } from '../../scripts/chromium-gpu-args.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../..');
const port = await pickSuitePort('WEASEL_VISUAL_PORT');
// `./fixture` carries it into every page.goto as `?backend=`.
const webgpu = process.env.WEASEL_VISUAL_BACKEND === 'webgpu';
// The headless shell runs with the GPU process off, which cannot present a
// WebGPU canvas; the visual jobs run on the GPU-less runner.

export default defineConfig({
  testDir: here,
  testMatch: /\.spec\.ts$/,
  // Captures read the canvas backing store (see diff.ts readCanvasPixels), so
  // baseline dimensions are the demo's own canvas size and do NOT depend on the
  // viewport or on layout above the canvas. deviceScaleFactor still matters —
  // the kit sizes the backing store by DPR, so changing it rescales every
  // baseline. The viewport is fixed mainly to keep demo layout stable.
  use: {
    // A port given in WEASEL_VISUAL_PORT is reused outside CI if something listens there: a server of
    // another checkout or app fails every baseline, which reads like a mass regression.
    baseURL: `http://localhost:${port}`,
    headless: true,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    // Chromium's 2D-canvas rasterizer antialiases hairline (≤1px) strokes only
    // on the GPU path; the CI runner has no GPU and draws them hard-edged. Tile
    // patterns build their textures with canvas2d strokes, so without this the
    // same baseline cannot pass on both. Forcing the software path locally is a
    // no-op on CI, which already takes it.
    launchOptions: {
      args: ['--disable-accelerated-2d-canvas', ...(webgpu ? SWIFTSHADER_ARGS : [])],
    },
  },
  // Playwright's built-in snapshot dir is NOT used. diff.ts manages its own
  // baselines/ directory so we have full control over diff thresholds and
  // naming conventions.
  snapshotDir: resolve(here, 'baselines'),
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
    env: { WAKE_EXTRA: String(port), WEASEL_UNWATCHED: '1', [VITE_CACHE_ENV]: suiteCacheDir(repoRoot, 'visual', port) },
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  globalTeardown: resolve(repoRoot, 'scripts/lib/e2e-vite-cache.ts'),
  // No retries in CI — a failing visual test is a real regression.
  retries: 0,
  workers: 1,   // serial: deterministic ordering for baseline update workflow
});
