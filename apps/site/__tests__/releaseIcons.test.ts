import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { hasOwnKey } from '@weasel-js/registry';
import { PACKAGE_ICONS, packageIcon } from '../releaseIcons';
import { packageDirs } from '../../../scripts/lib/package-dirs.mjs';

/** Published packages whose badge waits on the maintainer's sketch (docs/TODO.md). Drawing one removes it here. */
const AWAITING_SKETCH = ['export', 'lottie', 'paint-kinds', 'prefs-editor', 'prefs-kernel', 'prefs-schema', 'replay', 'scale', 'text-tools', 'tiles', 'ui-canvas'];

it('gives every published package a release-chip badge, but those awaiting a sketch', () => {
  const published = packageDirs()
    .map(({ dir }) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { name: string; private?: boolean })
    .filter((manifest) => !manifest.private)
    .map((manifest) => manifest.name.replace(/^@weasel-js\//, ''));
  expect(published.filter((name) => !hasOwnKey(PACKAGE_ICONS, name)).sort()).toEqual(AWAITING_SKETCH);
});

it('gives no badge to a package named like an Object.prototype member', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) expect(packageIcon(name)).toBeUndefined();
});
