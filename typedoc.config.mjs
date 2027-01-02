import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sourceLinkOptions } from './typedoc/sourceLinks.mjs';
import { packageDirs } from './scripts/lib/package-dirs.mjs';

/** The package most readers want, listed ahead of the alphabet. */
const FIRST = 'core';

/** Every published package, each converted with the `typedoc.config.mjs` beside it. */
function publishedPackages() {
  const dirs = [];
  const all = packageDirs(import.meta.dirname);
  for (const { dir, path } of [...all.filter((p) => p.name === FIRST), ...all.filter((p) => p.name !== FIRST)]) {
    if (JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).private) continue;
    if (!existsSync(join(dir, 'typedoc.config.mjs'))) {
      throw new Error(`${path} is published but has no typedoc.config.mjs`);
    }
    dirs.push(path);
  }
  return dirs;
}

/** @type {Partial<import('typedoc').TypeDocOptions>} */
export default {
  entryPointStrategy: 'packages',
  entryPoints: publishedPackages(),
  // Keep the order above; TypeDoc would otherwise alphabetize core into the middle.
  sortEntryPoints: false,
  // Read by `scripts/build-reference.ts`, which splits it per package for the site's package pages, and by forge's
  // index pages (its `typedoc` option's default path). Outside `dist-demo`, which deploys whole.
  json: 'dist/typedoc.json',
  plugin: ['./typedoc/plugin.mjs'],
  categorizeByGroup: false,
  packageOptions: {
    excludePrivate: true,
    excludeInternal: true,
    excludeExternals: true,
    exclude: ['**/*.test.ts', '**/*.test.tsx'],
    skipErrorChecking: true,
    // Source paths from the repository root, where a reader can find them; TypeDoc's default is each package's common directory.
    displayBasePath: import.meta.dirname,
    ...sourceLinkOptions(import.meta.dirname),
  },
};
