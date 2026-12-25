import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { hasOwnKey } from '@weasel-js/registry';
import { PACKAGE_ICONS, packageIcon } from '../releaseIcons';

const PACKAGES_DIR = resolve(__dirname, '../../../packages');

/** Published packages whose badge waits on the maintainer's sketch (docs/TODO.md). Drawing one removes it here. */
const AWAITING_SKETCH = ['export', 'lottie', 'paint-kinds', 'prefs-editor', 'prefs-kernel', 'prefs-schema', 'replay', 'scale', 'text-tools', 'tiles', 'ui-canvas'];

it('gives every published package a release-chip badge, but those awaiting a sketch', () => {
  const published = readdirSync(PACKAGES_DIR)
    .map((dir) => join(PACKAGES_DIR, dir, 'package.json'))
    .filter(existsSync)
    .map((file) => JSON.parse(readFileSync(file, 'utf8')) as { name: string; private?: boolean })
    .filter((manifest) => !manifest.private)
    .map((manifest) => manifest.name.replace(/^@weasel-js\//, ''));
  expect(published.filter((name) => !hasOwnKey(PACKAGE_ICONS, name)).sort()).toEqual(AWAITING_SKETCH);
});

it('gives no badge to a package named like an Object.prototype member', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) expect(packageIcon(name)).toBeUndefined();
});
