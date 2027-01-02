/**
 * Changes that reach tests with no import edge to follow: a branch changing any of these runs
 * everything (`branchChanges` in `fleet-tree.mjs`). A test file is never one: `related` finds it.
 */

/** Read by npm, tsc, onto or vitest itself rather than imported. */
export const INPUTS = ['**/package.json', 'package-lock.json', '**/tsconfig*.json', '.onto/tests', 'vitest.config.ts'];

/**
 * What `vitest.config.ts`, the run's launcher and the setup files load, and nothing else: a plugin
 * only a dev server or a build loads (`scripts/vite-site-proxy.ts`) reaches only the tests that
 * import it. `fleet-triggers.test.ts` fails on a loaded file none of these covers, and on one these
 * cover that nothing loads.
 */
export const LOADED = [
  'vitest.*setup.ts',
  'packages/labkit/src/test-setup.ts',
  'scripts/*.setup.ts',
  'scripts/vite-{aliases,build-info,demo-sources,demo-timestamps,get-started,package-docs,prebundle,prebundle-reach,prebundle-stars,watch}.ts',
  'scripts/vitest-{browser-cache,browser-commands,browser-deps,browser-overlay,browser-prebundle,css-cache-key,forge-a11y-index,load-reruns,own-frame,related-as-source,resolve-cache-key,timeout-retries}.ts',
  'scripts/vitest-{browser-spread,fleet-fail,first-sequencer,overlap}.mjs',
  'scripts/{chromium-gpu-args,headless-source}.ts',
  'scripts/lib/{browser-shape,crash-core,fleet-first,fleet-tree,fleet-triggers,help,imports,load-reruns,merge-progress,module-cache,node-load,overlap-verdict,own-install,package-dirs,packageEntries,prune-cache,timeout-error,too-loaded,workspaces}.mjs',
  'scripts/lib/{cssBlocks,markdownBlocks}.ts',
  'scripts/release/{changelogs,entry-marker,fixes,summary,vite-plugin}.ts',
  'scripts/release/bumps.mjs',
  'typedoc/{packageOptions,sourceLinks}.mjs',
  'apps/draw/vite-plugin-{callback-source,source-index,trait-schemas}.ts',
  'apps/draw/vite-plugin-{source-index,trait-schemas}/*.ts',
  'apps/forge/viteShared.ts',
  'packages/forge/src/vite/{ast,autoTitle,bindings,componentGraph,componentOf,componentReach,foreignStories,forgeTest,indexFile,indexStory,moduleInfo,nativeExports,ownEntries,ownKeys,storyGlob,storybookShims,trace,watchRecovery,watchSettle,wrappers}.ts',
  'packages/icons-plugin/src/{annotate,bundlers,catalog,collect,dev,gens,index,literal,loaders,parse,rewrite,scope,tables,virtual,walk}.ts',
];

export const TRIGGERS = [...INPUTS, ...LOADED];

/**
 * The triggers one workspace or app owns: a branch changing one runs that package's tests and its
 * dependents' instead of everything. No config here loads them; the root and `packages/` ones stay global.
 */
export const SCOPED = [
  'packages/*/package.json',
  'packages/*/*/package.json',
  'apps/*/package.json',
  'packages/*/tsconfig*.json',
  'packages/*/*/tsconfig*.json',
  '{packages,apps}/*/{vitest,vite}.config.*',
  'packages/*/*/{vitest,vite}.config.*',
  'apps/*/tsconfig*.json',
];

/**
 * Tests that read the source tree rather than import it, such as a check that no module outside a quarantine names
 * an unstable API: `related` cannot reach them from a change, so every branch run includes them. The last test in
 * `fleet-triggers.test.ts` fails when a test file listing or globbing a directory is missing here.
 */
export const TREE_READERS = [
  'apps/draw/icons/actions.test.ts',
  'apps/forge/a11y.shards.test.ts',
  'apps/site/__tests__/palette.test.ts',
  'apps/site/__tests__/releaseIcons.test.ts',
  'apps/site/__tests__/stylesheets.test.ts',
  'apps/site/demos/__tests__/cssModuleClasses.test.ts',
  'apps/theme-editor/scripts/brand-colors.test.ts',
  'packages/core/src/__tests__/import-shims.parity.test.ts',
  'packages/core/src/index.barrel.test.ts',
  'packages/diagram/diagram-formats/src/diagramTypeNotation.test.ts',
  'packages/editing/src/integration/core/canvas/SceneCanvas/kitActionParams.test.tsx',
  'packages/forge/src/vite/watchProbe.serve.test.ts',
  'packages/forge/src/vite/watchProbe.test.ts',
  'packages/icons/scripts/gen-icons.test.ts',
  'packages/labkit/src/lab/LabBoundary.test.tsx',
  'packages/paint-kinds/src/icons.refs.test.ts',
  'packages/prefs/prefs/src/prefsFile.adapter.test.ts',
  'packages/prefs/prefs/src/prefsFile.processes.test.ts',
  'packages/prefs/prefs/src/prefsFileLock.test.ts',
  'packages/renderer/src/testing/glRecorder.test.ts',
  'packages/theme/src/engine/emit/tokens.test.ts',
  'packages/ui/src/components/Bar/stories.classes.test.ts',
  'packages/ui/src/components/Disabled/heldStyles.test.ts',
  'packages/ui/src/components/Properties/Properties.styles.test.ts',
  'packages/ui/src/components/Toast/containment.test.ts',
  'packages/ui/src/dlog.test.ts',
  'scripts/control-sweep/judge.test.ts',
  'scripts/lib/crash-core.test.ts',
  'scripts/lib/fleet-triggers.test.ts',
  'scripts/lib/package-dirs.test.ts',
  'scripts/release/fixes.test.ts',
  'scripts/theme-store.atomic.test.ts',
  'scripts/vite-aliases.test.ts',
  'scripts/vite-demo-timestamps.test.ts',
  'typedoc/categoryOf.test.mjs',
  'typedoc/headerComments.test.mjs',
];

/** A test file, which `related` reaches on its own and so never runs everything. */
export const isTestFile = (path) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(path);
