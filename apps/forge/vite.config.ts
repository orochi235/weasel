import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { traitSchemasPlugin } from '../draw/vite-plugin-trait-schemas.ts';
import { forge } from '../../packages/forge/src/vite/index.ts';
import { weaselIcons } from '../../packages/icons-plugin/src/index.ts';
import { weaselDefines } from '../../scripts/vite-build-info.ts';
import { repoThemeStoreOptions } from '../../scripts/theme-store.ts';
import { themeStorePlugin } from '../../scripts/vite-theme-store.ts';
import { localWake } from '../../scripts/vite-wake.ts';
import { devWatch } from '../../scripts/vite-watch.ts';
import { devSourcemaps } from '../../scripts/vite-sourcemaps.ts';
import { prebundleWorkspace } from '../../scripts/vite-prebundle.ts';
import { forgeAliases, frameConfig, frameStyles, shellConfig, skipWake, stories } from './viteShared.ts';
import ports from '../../scripts/dev-ports.json' with { type: 'json' };
import { LAN_SERVER } from '../../scripts/vite-lan.ts';
import { symbolRoute } from '../shared/packageRoutes.ts';
import pkg from '../../package.json' with { type: 'json' };
import { assertOwnInstall } from '../../scripts/lib/own-install.mjs';
import { VITE_CACHE_ENV } from '../../scripts/lib/e2e-vite-cache.ts';

const repoRoot = resolve(import.meta.dirname, '../..');
assertOwnInstall(repoRoot);
const storyTrees = stories.map((glob) => glob.split('/**')[0]!);
/** Story trees whose stories reach their package through specifiers, so `WEASEL_DEV_BUNDLE_STORIES=1` can bundle it. */
const BUNDLED_STORIES = ['packages/ui/src', 'packages/labkit/src'];

export default defineConfig(({ command, isPreview }) => ({
  root: repoRoot,
  base: command === 'build' || isPreview ? '/weasel/docs/ui/forge/' : '/',
  cacheDir: process.env[VITE_CACHE_ENV] || resolve(repoRoot, 'node_modules/.vite-forge'),
  resolve: { alias: forgeAliases(repoRoot) },
  define: weaselDefines(repoRoot),
  plugins: [
    react(),
    devWatch(),
    devSourcemaps(),
    // Every other tree holding stories stays source, with its package.
    prebundleWorkspace(
      repoRoot,
      [import.meta.dirname, resolve(repoRoot, 'apps/shared'), ...storyTrees.filter((tree) => !BUNDLED_STORIES.includes(tree)).map((tree) => resolve(repoRoot, tree))],
      { stories: true, storyTrees: BUNDLED_STORIES.map((tree) => resolve(repoRoot, tree)) },
    ),
    traitSchemasPlugin({ repoRoot }),
    themeStorePlugin(repoThemeStoreOptions(repoRoot)),
    weaselIcons.vite({ mode: 'app' }),
    forge({
      stories,
      frameConfig,
      shellConfig,
      frameStyles,
      // react-aria's DOM-level props: ids, ARIA labeling, `dir`, `lang`, `hidden`, and the like.
      propControls: { skip: (file) => /@react-types[\\/]shared[\\/]src[\\/]dom\.d\.ts$/.test(file) },
      // `npm run build:api` writes the JSON; its first module is the package, any further one a subpath entry.
      typedoc: {
        href: ({ modules: [specifier, ...subpath], name }) =>
          specifier ? `${pkg.homepage}#${symbolRoute(specifier.replace(/^@[^/]+\//, ''), subpath.join('/'), name)}` : undefined,
      },
    }),
    localWake({ skip: skipWake }),
  ],
  server: { port: ports.forge, strictPort: true, ...LAN_SERVER },
  build: { outDir: resolve(repoRoot, 'dist-forge'), emptyOutDir: true },
}));
