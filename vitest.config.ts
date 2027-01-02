import { readdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { alpo } from '@msb235/alpo/vite';
import { playwright } from '@vitest/browser-playwright';
import { weaselAliases } from './scripts/vite-aliases.ts';
import { traitSchemasPlugin } from './apps/draw/vite-plugin-trait-schemas.ts';
import { sourceIndexPlugin } from './apps/draw/vite-plugin-source-index.ts';
import { frameConfig as forgeFrameConfig, stories as forgeStories } from './apps/forge/viteShared.ts';
import { a11yIndex } from './scripts/vitest-forge-a11y-index.ts';
import { forgeTest } from './packages/forge/src/vite/forgeTest.ts';
import { ownEntries as forgeOwnEntries } from './packages/forge/src/vite/ownEntries.ts';
import { weaselDefines } from './scripts/vite-build-info.ts';
import { demoTimestamps } from './scripts/vite-demo-timestamps.ts';
import { demoSources } from './scripts/vite-demo-sources.ts';
import { changelogs } from './scripts/release/vite-plugin.ts';
import { getStarted } from './scripts/vite-get-started.ts';
import { packageDocs } from './scripts/vite-package-docs.ts';
import { weaselIcons } from './packages/icons-plugin/src/index.ts';
import { browserCommands } from './scripts/vitest-browser-commands.ts';
import { browserDeps } from './scripts/vitest-browser-deps.ts';
import { browserPrebundle } from './scripts/vitest-browser-prebundle.ts';
import { uncacheWorkerModules } from './scripts/vitest-browser-cache.ts';
import { keepErrorsHome } from './scripts/vitest-browser-overlay.ts';
import { branchChanges, checksWanted, selection } from './scripts/lib/fleet-tree.mjs';
import { SCOPED, TREE_READERS, TRIGGERS } from './scripts/lib/fleet-triggers.mjs';
import { onTimeout, timeoutRetries } from './scripts/vitest-timeout-retries.ts';
import { loadReruns } from './scripts/vitest-load-reruns.ts';
import { devWatch } from './scripts/vite-watch.ts';
import { relatedAsSource } from './scripts/vitest-related-as-source.ts';
import { cssCacheKey } from './scripts/vitest-css-cache-key.ts';
import { resolveCacheKey } from './scripts/vitest-resolve-cache-key.ts';
import { HOST_GPU_ARGS } from './scripts/chromium-gpu-args.ts';
import { spreadPlaywright } from './scripts/vitest-browser-spread.mjs';
import { browserShape } from './scripts/lib/browser-shape.mjs';
import { assertOwnInstall } from './scripts/lib/own-install.mjs';
import { moduleCacheDir } from './scripts/lib/module-cache.mjs';
import FirstFailedSequencer from './scripts/vitest-first-sequencer.mjs';

assertOwnInstall(import.meta.dirname);

// On a fleet node alpo would serve that node's own checkouts of blits and windease, months old on some; CI has it take
// the installed ones, as the suite does (`.onto/tests`). `CI=0` on the job's command keeps the checkouts.
if (process.env.ONTO_JOB) process.env.CI ??= '1';

// One vitest config; named projects per surface. Each project owns its
// include glob so suites can run independently (`vitest --project=weasel-ui`).
// Default `npm test` runs the jsdom projects plus `browser`, which runs
// `*.browser.test.*` files in headless Chromium, and `forge-stories`. `npm run check:test-projects`
// fails the build on a test file no project's glob reaches.
//
// Every project extends this config's Vite options: the aliases and plugins below reach each one, which lists only
// the plugins it adds. A project that sets nothing but `test` (and no `test.css`) shares this config's Vite server,
// so its transforms sit in one module graph with every other such project's rather than in one of its own.

// Vitest disables dep discovery everywhere but its vm environment, where vite scans every index.html
// in the repo and fails on the apps' virtual modules; a scan that worked would pre-bundle react and vitest.
const vm = { environments: { __vitest_vm__: { optimizeDeps: { noDiscovery: true, include: [] } } } };

const BROWSER_TESTS = ['packages/**/*.browser.test.{ts,tsx}', 'apps/**/*.browser.test.{ts,tsx}'];
// A timeout fails its file's later tests, and the file is run again whole, only where `scripts/vitest-overlap.mjs` runs
// vitest; in any other vitest the test is retried once in its worker (`scripts/vitest-timeout-retries.ts`).
const TIMEOUTS = onTimeout();
const BROWSER_SETUP = ['./vitest.browser.setup.ts', ...TIMEOUTS.contain];
// Every WebGPU file, in a Chromium of its own: a WebGPU device lost there takes every tab of its
// process with it (docs/traps/testing.md).
// forge's axe sweep runs every story through axe twice; out of every run unless asked for (`npm run test:a11y`).
const A11Y_TESTS = ['apps/forge/a11y.*.browser.test.tsx'];
const A11Y_EXCLUDED = process.env.WEASEL_A11Y === '1' ? [] : A11Y_TESTS;
const WEBGPU_TESTS = ['packages/renderer/src/gpu/webgpu/**/*.browser.test.ts', 'packages/core/src/canvas/backend/canvasBackend.browser.test.tsx'];
// A fake audio sink: on a node whose output device does not run, a real one leaves an AudioContext
// "running" with its clock stopped, and the tests sound on every node. The GPU's flags put WebGL and
// WebGPU on the node's GPU; without them headless Chromium draws both on SwiftShader.
const BROWSER_ARGS = [...new Set(['--disable-audio-output', ...HOST_GPU_ARGS])];
const BROWSER_SHAPE = browserShape(cpus().length);
const withPrebundle = browserPrebundle(import.meta.dirname, { name: 'browser', tests: BROWSER_TESTS, setupFiles: BROWSER_SETUP });
// Both browser projects print every module load that fails: see the command it calls.
const REQUEST_LOG_SETUP = './scripts/vitest-request-log.setup.ts';
const RESIZE_LOOPS_SETUP = './scripts/vitest-resize-loops.setup.ts';
// First in every jsdom project: it has to patch React before anything imports it. See the file.
const ACT_GUARD_SETUP = './scripts/vitest-act-guard.setup.ts';
const PBT_SEED_SETUP = './scripts/vitest-pbt-seed.setup.ts';
// Property, fuzz and hostile-input files are hardening, run on demand (`npm run test:pbt`), never in a routine run:
// their counterexamples stay as plain tests.
const PBT_EXCLUDED = process.env.WEASEL_PBT === '1' ? [] : ['**/*.pbt.test.{ts,tsx}'];

const VITE_SERVER_TESTS = [
  'apps/forge/e2e.vite.test.ts',
  'packages/forge/src/csf/shims/alias.test.ts',
  'packages/forge/src/vite/capture/endpoint.test.ts',
  'packages/forge/src/vite/plugin.test.ts',
  'packages/forge/src/vite/replacedFile.test.ts',
  'packages/forge/src/vite/watchProbe.serve.test.ts',
  'packages/forge/src/vite/watchRecovery.inlined.test.ts',
  'packages/forge/src/vite/watchRecovery.test.ts',
  'packages/labkit/src/vite/labRoutes.vite.test.ts',
  'packages/labkit/src/vite/labStale.vite.test.ts',
  'packages/prefs/prefs/src/vite.app.vite.test.ts',
  'packages/prefs/prefs/src/vite.test.ts',
  'scripts/vite-prebundle.vite.test.ts',
  'scripts/vite-runner-lazy.vite.test.ts',
  'scripts/vite-wake.vite.test.ts',
  'scripts/vite-watch.vite.test.ts',
  'scripts/vitest-css-cache-key.vite.test.ts',
  'scripts/vitest-forge-a11y-index.vite.test.ts',
  'scripts/vitest-resolve-cache-key.vite.test.ts',
  'scripts/vitest-browser-deps.vite.test.ts',
  'scripts/vitest-browser-cache.vite.test.ts',
  'scripts/vitest-browser-overlay.vite.test.ts',
];

// Files of tests on real files, whose watchers and child processes are Node's own.
const NODE_TESTS = [...VITE_SERVER_TESTS, 'packages/prefs/prefs/src/layers.reproductions.test.ts', 'packages/prefs/prefs/src/{handEdited,prefsFile}*.test.ts'];

// A branch's fleet run seeds vitest's `related` with what the branch changes, so only the test files
// importing it run. Every path seeded counts as affected, which is how the gate project always runs;
// the gate itself skips the slow checks whose inputs the branch leaves alone (`scripts/lib/gate-inputs.mjs`).
const related = selection(import.meta.dirname, process.env, {
  always: [
    ...readdirSync(join(import.meta.dirname, 'scripts')).filter((f) => f.endsWith('.gate.ts')).map((f) => `scripts/${f}`),
    ...TREE_READERS,
  ],
  triggers: TRIGGERS,
  scoped: SCOPED,
});
const changes = branchChanges(import.meta.dirname, process.env, { triggers: TRIGGERS, scoped: SCOPED });
const checks = checksWanted(import.meta.dirname, process.env);

export default defineConfig({
  resolve: { alias: weaselAliases(import.meta.dirname) },
  plugins: [timeoutRetries(TIMEOUTS), loadReruns(), relatedAsSource(), devWatch(), alpo(), react(), cssCacheKey(), resolveCacheKey()],
  ...vm,
  test: {
    globalSetup: ['./scripts/fleet-tree.setup.ts', './scripts/module-cache.setup.ts'],
    fsModuleCache: true,
    fsModuleCachePath: moduleCacheDir(import.meta.dirname),
    // The jsdom projects run in `vmForks`, not `vmThreads`: V8 segfaults once one process holds 2^23 functions' dispatch
    // handles, which the threads reached between them. vitest's default limit (RAM / workers) never recycles a worker;
    // at 1 GB each is replaced about once a run (docs/traps/testing.md, "A vm worker that lives a whole run").
    vmMemoryLimit: '1gb',
    sequence: { sequencer: FirstFailedSequencer },
    ...(related && { related }),
    projects: [
      {
        test: {
          name: 'core',
          retry: TIMEOUTS.retry,
          environment: 'jsdom',
          pool: 'vmForks',
          globals: true,
          setupFiles: [ACT_GUARD_SETUP, ...TIMEOUTS.contain, './vitest.setup.ts', ...TIMEOUTS.realm, PBT_SEED_SETUP],
          include: [
            'packages/core/src/**/*.test.{ts,tsx}',
            'tests/e2e/helpers/**/*.test.{ts,tsx}',
            'tests/perf/lib/**/*.test.{ts,tsx}',
            'typedoc/**/*.test.mjs',
          ],
          exclude: ['**/*.smoke.test.{ts,tsx}', '**/*.browser.test.{ts,tsx}', '**/node_modules/**', ...PBT_EXCLUDED],
        },
      },
      {
        // The demo site reads several virtual modules that only exist because
        // `vite.config.ts` wires their plugins. Vitest does not inherit that
        // config, so without these the site's own shell — `registry.ts`,
        // `Releases.tsx` — cannot be imported by a test at all, which is why
        // it went uncovered. Its own project rather than a glob on `core`, so
        // 400-odd core files don't pay for reading every CHANGELOG.
        plugins: [
          demoTimestamps({ root: import.meta.dirname }),
          demoSources({ root: import.meta.dirname }),
          changelogs({ root: import.meta.dirname }),
          getStarted({ root: import.meta.dirname }),
          packageDocs({ root: import.meta.dirname }),
          weaselIcons.vite({ mode: 'app' }),
        ],
        test: {
          name: 'site',
          retry: TIMEOUTS.retry,
          environment: 'jsdom',
          pool: 'vmForks',
          globals: true,
          setupFiles: [ACT_GUARD_SETUP, ...TIMEOUTS.contain, './vitest.setup.ts', ...TIMEOUTS.realm, PBT_SEED_SETUP],
          // A test that mounts a whole lab demo takes ~0.6 s alone and blows the 5 s default under a full fleet run.
          testTimeout: 20_000,
          include: ['apps/site/**/*.test.{ts,tsx}'],
          exclude: ['**/*.smoke.test.{ts,tsx}', '**/*.browser.test.{ts,tsx}', '**/node_modules/**', ...PBT_EXCLUDED],
        },
      },
      {
        test: {
          name: 'smoke',
          retry: TIMEOUTS.retry,
          environment: 'jsdom',
          pool: 'vmForks',
          globals: true,
          setupFiles: [ACT_GUARD_SETUP, ...TIMEOUTS.contain, './vitest.setup.ts', ...TIMEOUTS.realm, PBT_SEED_SETUP],
          include: [
            'packages/**/*.smoke.test.{ts,tsx}',
            'apps/**/*.smoke.test.{ts,tsx}',
          ],
          // labkit's smoke test runs in the dedicated `labkit` project (own setup).
          exclude: ['**/node_modules/**', ...PBT_EXCLUDED, '**/dist/**', '.claude/**', 'packages/labkit/**', 'packages/forge/**', '**/*.browser.test.{ts,tsx}'],
        },
      },
      {
        test: {
          name: 'weasel-ui',
          retry: TIMEOUTS.retry,
          environment: 'jsdom',
          pool: 'vmForks',
          globals: true,
          setupFiles: [ACT_GUARD_SETUP, ...TIMEOUTS.contain, './vitest.setup.ts', ...TIMEOUTS.realm, PBT_SEED_SETUP],
          include: ['packages/**/*.test.{ts,tsx}', 'tests/consumers/*.test.{ts,tsx}'],
          // labkit runs in its own project below (own setup + css handling).
          // core runs in the `core` project above — it lived at the repo root
          // until the move into packages/, and this glob would otherwise
          // swallow its entire suite and run it twice.
          exclude: ['packages/labkit/**', 'packages/forge/**', 'packages/core/**', ...NODE_TESTS, '**/*.build.test.ts', '**/*.browser.test.{ts,tsx}', '**/node_modules/**', ...PBT_EXCLUDED],
        },
      },
      {
        test: {
          name: 'labkit',
          retry: TIMEOUTS.retry,
          environment: 'jsdom',
          pool: 'vmForks',
          globals: true,
          // labkit ships its own setup (jest-dom matchers, cleanup, storage
          // hoist) and imports component CSS, so it needs css handling — the
          // root setup/projects don't provide either.
          setupFiles: [ACT_GUARD_SETUP, ...TIMEOUTS.contain, './packages/labkit/src/test-setup.ts', ...TIMEOUTS.realm, PBT_SEED_SETUP],
          css: true,
          // A test that mounts a whole lab takes up to ~0.5 s alone and blows the 5 s default under a full fleet run.
          testTimeout: 20_000,
          include: ['packages/labkit/{src,scripts,examples}/**/*.{test,spec}.{ts,tsx}'],
          exclude: [...VITE_SERVER_TESTS, '**/*.browser.test.{ts,tsx}', '**/node_modules/**', ...PBT_EXCLUDED],
        },
      },
      {
        test: {
          name: 'forge',
          retry: TIMEOUTS.retry,
          environment: 'jsdom',
          pool: 'vmForks',
          globals: true,
          setupFiles: [ACT_GUARD_SETUP, ...TIMEOUTS.contain, './vitest.setup.ts', ...TIMEOUTS.realm, PBT_SEED_SETUP],
          // A test that mounts the whole workshop takes ~1 s alone and blows the 5 s default under a full fleet run.
          testTimeout: 20_000,
          include: ['packages/forge/src/**/*.test.{ts,tsx}', 'apps/forge/*.test.{ts,tsx}'],
          exclude: [...VITE_SERVER_TESTS, '**/*.browser.test.{ts,tsx}', '**/node_modules/**', ...PBT_EXCLUDED],
        },
      },
      {
        test: {
          // These start a real vite server, and rolldown's native binding
          // rejects a RegExp made in another realm, so they cannot run in a VM
          // context the way every jsdom project does.
          name: 'forge-node',
          retry: TIMEOUTS.retry,
          environment: 'node',
          pool: 'threads',
          setupFiles: [...TIMEOUTS.contain, PBT_SEED_SETUP],
          testTimeout: 20_000,
          include: [...NODE_TESTS, 'packages/icons-plugin/src/**/*.build.test.ts'],
          exclude: ['**/node_modules/**', ...PBT_EXCLUDED],
        },
      },
      {
        // The draw app's Bundle Inspector consumes
        // `virtual:weasel-trait-schemas` and `virtual:weasel-source-index`, served by Vite plugins
        // wired in `apps/draw/vite.config.ts` for dev/build. Vitest
        // doesn't inherit that config, so the plugins have to be added
        // here too or any test that imports a Bundle Inspector module
        // fails to resolve the virtual id at load time.
        plugins: [traitSchemasPlugin({ repoRoot: import.meta.dirname }), sourceIndexPlugin({ repoRoot: import.meta.dirname }), weaselIcons.vite({ mode: 'app' })],
        test: {
          name: 'draw',
          retry: TIMEOUTS.retry,
          environment: 'jsdom',
          pool: 'vmForks',
          globals: true,
          setupFiles: [ACT_GUARD_SETUP, ...TIMEOUTS.contain, './vitest.setup.ts', ...TIMEOUTS.realm, PBT_SEED_SETUP],
          // `apps/shared/` holds modules both in-repo apps import (buildInfo),
          // and `scripts/` the build-time plugins that feed them. Both ride
          // with the draw project rather than getting one of their own — same
          // jsdom environment, and no third config to keep in sync.
          include: [
            'apps/draw/**/*.test.{ts,tsx}',
            'apps/chart/**/*.test.{ts,tsx}',
            'apps/guide-stoat/**/*.test.{ts,tsx}',
            'apps/theme-editor/**/*.test.{ts,tsx}',
            'apps/ui-lab/**/*.test.{ts,tsx}',
            'apps/devtools-extension/**/*.test.{ts,tsx}',
            'apps/shared/**/*.test.{ts,tsx}',
            'scripts/**/*.test.ts',
          ],
          // A fixture is run only by the test that spawns vitest on it (scripts/lib/vitest-files.mjs).
          exclude: [...VITE_SERVER_TESTS, 'scripts/fixtures/**', '**/*.browser.test.{ts,tsx}', '**/node_modules/**', ...PBT_EXCLUDED],
        },
      },
      // The typecheck, lint, and check:* steps CI runs, as tests, so a fleet
      // run (`.onto/tests`, which is one vitest command) fails on what a push
      // would. Not in `npm test`: CI runs those steps itself.
      {
        test: {
          name: 'gate',
          retry: TIMEOUTS.retry,
          environment: 'node',
          pool: 'threads',
          setupFiles: TIMEOUTS.contain,
          testTimeout: 900_000,
          // The browser project starts only once this group ends, so a serial gate held it back by a
          // minute. Uncached, lint and check:needs beside typecheck slowed labkit's storyArgs.test.tsx
          // past its timeout; cached, typecheck is the only heavy check left.
          maxConcurrency: 3,
          include: ['scripts/**/*.gate.ts'],
          provide: { gateChanges: changes ?? null, gateChecks: checks ?? null },
        },
      },
      // Tests that need a real browser — layout, real IndexedDB, CSS that jsdom
      // resolves none of. Headless Chromium, like forge-stories below.
      {
        // a11yIndex serves forge's accessibility sweep each story file's index entry, which the browser cannot work out.
        plugins: [keepErrorsHome(), uncacheWorkerModules(), ...withPrebundle.plugins, a11yIndex()],
        ...(withPrebundle.cacheDir && { cacheDir: withPrebundle.cacheDir }),
        // A dependency met mid-run makes vite re-optimize and reload the page under the suites, and a
        // node's warm cache skips the scan that would have found it. `optimizeDeps.force` is not the
        // fix: with it the browser session never connected on two fleet nodes. `info` puts vite's
        // "Re-optimizing dependencies" line in the log, which vitest's default `warn` drops.
        logLevel: 'info',
        optimizeDeps: {
          entries: BROWSER_TESTS,
          include: browserDeps(import.meta.dirname, { entries: BROWSER_TESTS, setupFiles: BROWSER_SETUP }),
        },
        test: {
          name: 'browser',
          retry: TIMEOUTS.retry,
          include: BROWSER_TESTS,
          // The default second is not enough on a fleet node running eight other projects: a smooth
          // scroll or a dialog's close outlasts it there, and a poll that is going to pass costs nothing.
          expect: { poll: { timeout: 5000 } },
          // Browser mode's default is 15 s. A chart test drawing its shapes through the canvas takes 3.5 s
          // alone, passed at up to 14 s in full fleet runs, and was cut off at 15 s in the busiest ones.
          testTimeout: 45_000,
          setupFiles: BROWSER_SETUP,
          // After every other project in one process: a browser test's clicks and screenshots stall
          // when the node's cores are taken, and time out. `npm test` and the fleet run it beside
          // them instead, with the rest held to fewer workers (scripts/vitest-overlap.mjs).
          sequence: { groupOrder: 1 },
          // The tabs are dealt across several Chromiums (`scripts/vitest-browser-spread.mjs`): files drawing
          // WebGL in one Chromium slow each other, and past six tabs in one a test making WebGL contexts ran
          // three to five times as long.
          maxWorkers: BROWSER_SHAPE.chromiums * BROWSER_SHAPE.tabs,
          exclude: ['**/node_modules/**', ...PBT_EXCLUDED, '**/dist/**'],
          css: true,
          browser: {
            enabled: true,
            provider: spreadPlaywright({ launchOptions: { args: BROWSER_ARGS } }, BROWSER_SHAPE.chromiums),
            commands: browserCommands,
            headless: true,
            instances: [
              { browser: 'chromium', exclude: ['**/node_modules/**', ...PBT_EXCLUDED, '**/dist/**', ...WEBGPU_TESTS, ...A11Y_EXCLUDED] },
              { browser: 'chromium', name: 'browser (webgpu)', include: WEBGPU_TESTS },
            ],
          },
        },
      },
      // Every story — native and CSF — rendered and played through forge's frame, with the workshop's
      // frame setup.
      {
        plugins: [
          keepErrorsHome(),
          uncacheWorkerModules(),
          traitSchemasPlugin({ repoRoot: import.meta.dirname }),
          sourceIndexPlugin({ repoRoot: import.meta.dirname }),
          forgeTest({ stories: forgeStories, frameConfig: forgeFrameConfig }),
        ],
        define: weaselDefines(import.meta.dirname),
        // The same guard as the `browser` project's: every story and the frame they render through.
        logLevel: 'info',
        optimizeDeps: {
          include: browserDeps(import.meta.dirname, {
            entries: forgeStories,
            setupFiles: [forgeFrameConfig, ...forgeOwnEntries(['test']), ...TIMEOUTS.contain],
          }),
        },
        test: {
          name: 'forge-stories',
          retry: TIMEOUTS.retry,
          include: forgeStories,
          // Isolated, every story file's iframe imported ~2,850 modules from source again, and Linux Chromium
          // dropped every socket of the tab mid-import (VITEST_BROWSER_CONNECTION_CLOSED) within ~20 files a tab.
          isolate: false,
          setupFiles: [REQUEST_LOG_SETUP, RESIZE_LOOPS_SETUP, ...TIMEOUTS.contain],
          browser: {
            enabled: true,
            provider: playwright(),
            commands: browserCommands,
            headless: true,
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
