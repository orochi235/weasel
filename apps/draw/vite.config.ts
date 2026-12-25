import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { weaselAliases } from '../../scripts/vite-aliases.ts';
import { weaselDefines } from '../../scripts/vite-build-info.ts';
import { localWake } from '../../scripts/vite-wake.ts';
import { devWatch } from '../../scripts/vite-watch.ts';
import { devSourcemaps } from '../../scripts/vite-sourcemaps.ts';
import { prebundleWorkspace } from '../../scripts/vite-prebundle.ts';
import { callbackSourcePlugin, packageSourceDirs } from './vite-plugin-callback-source.ts';
import { traitSchemasPlugin } from './vite-plugin-trait-schemas.ts';
import { sourceIndexPlugin } from './vite-plugin-source-index.ts';
import { watchProbe } from '../../packages/forge/src/vite/watchProbe.ts';
import { weaselIcons } from '../../packages/icons-plugin/src/index.ts';
import ports from '../../scripts/dev-ports.json' with { type: 'json' };
import { LAN_SERVER } from '../../scripts/vite-lan.ts';
import { assertOwnInstall } from '../../scripts/lib/own-install.mjs';
import { VITE_CACHE_ENV } from '../../scripts/lib/e2e-vite-cache.ts';

const repoRoot = resolve(import.meta.dirname, '../..');
assertOwnInstall(repoRoot);
const callbackSource = !!process.env.WEASEL_CALLBACK_SOURCE;

export default defineConfig({
  root: import.meta.dirname,
  base: '/weasel/draw/',
  // apps/draw has no node_modules of its own, so Vite's default cacheDir
  // resolves up to the repo root's `node_modules/.vite` — the SAME directory
  // the kit dev server uses. Two concurrent servers then clobber each
  // other's optimized-dep metadata and every page 504s with "Outdated
  // Optimize Dep". Pin a distinct cache. A Playwright suite's server passes
  // one of its own per run (scripts/lib/e2e-vite-cache.ts).
  cacheDir: process.env[VITE_CACHE_ENV] || resolve(repoRoot, 'node_modules/.vite-draw'),
  // Serve the bundled Inter MSDF atlas so registerFont() in main.tsx can fetch
  // it. Atlas files live under repoRoot/assets/fonts/inter/.
  publicDir: resolve(repoRoot, 'assets/fonts'),
  resolve: {
    alias: weaselAliases(repoRoot),
  },
  plugins: [
    react(),
    devWatch(),
    devSourcemaps(),
    // The callback-source transform below must see every package's source, which bundles hide from it (the
    // optimizer builds them with its own plugins), so turning it on serves the packages from source.
    prebundleWorkspace(repoRoot, [resolve(import.meta.dirname, 'src'), resolve(repoRoot, 'apps/shared')], { fromSource: callbackSource }),
    // Opt-in: it AST-rewrites every package's and draw's source modules on
    // every serve transform, and it exists only to put source links on the dev
    // inspector's callback rows. `sourceOf` degrades to no link without it.
    // Run `WEASEL_CALLBACK_SOURCE=1 npm run dev:draw` when you want them; it also turns prebundling off.
    ...(callbackSource
      ? [callbackSourcePlugin({
          includeDirs: [...packageSourceDirs(repoRoot), resolve(repoRoot, 'apps/draw/src')],
        })]
      : []),
    traitSchemasPlugin({ repoRoot }),
    sourceIndexPlugin({ repoRoot }),
    weaselIcons.vite({ mode: 'app' }),
    localWake(),
    watchProbe(),
  ],
  server: { port: ports.draw, strictPort: true, ...LAN_SERVER },
  define: {
    ...weaselDefines(repoRoot),
    __WEASEL_REPO_ROOT__: JSON.stringify(repoRoot),
  },
  build: {
    outDir: resolve(repoRoot, 'dist-draw'),
    emptyOutDir: true,
  },
});
