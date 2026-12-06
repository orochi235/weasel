#!/usr/bin/env node
/**
 * Fails when a package's built declarations lose its `IconName` entries. A package's `src/icons.gen.ts`
 * augments `@weasel-js/icons`' `IconName`, and the `.d.ts` bundler keeps that block only when the barrel
 * reaches the module by a named export; without one a consumer's `icon('pkg:name')` fails to typecheck.
 * Run after a build.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { cli } from './lib/help.mjs';
import { publishableWorkspaces, repoRoot } from './lib/workspaces.mjs';

const { positionals } = cli(import.meta.url, {
  summary: "Fails when a package's built .d.ts files miss an IconName entry its src/icons.gen.ts declares. Run after a build.",
  positionals: '[<checkout>]',
  notes: '<checkout> is another tree to read in place of this one, for checking its build.',
});

const root = positionals[0] ?? repoRoot;
const AUGMENT = /declare module '@weasel-js\/icons'\s*\{\s*interface IconName\s*\{([^}]*)\}/;
const ENTRY = /'([a-z0-9-]+:[A-Za-z0-9-]+)'\s*:/g;

function* declarations(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* declarations(path);
    else if (/\.d\.[cm]?ts$/.test(entry.name)) yield path;
  }
}

const failures = [];
let checked = 0;
for (const { dir, manifest } of publishableWorkspaces(root)) {
  const gen = join(dir, 'src', 'icons.gen.ts');
  if (!existsSync(gen)) continue;
  const block = AUGMENT.exec(readFileSync(gen, 'utf8'));
  if (!block) continue;
  const names = [...block[1].matchAll(ENTRY)].map((m) => m[1]);
  const dist = join(dir, 'dist');
  if (!existsSync(dist)) {
    failures.push(`${manifest.name}: no dist; build it first`);
    continue;
  }
  const built = [...declarations(dist)].map((path) => readFileSync(path, 'utf8')).join('\n');
  const missing = names.filter((name) => !built.includes(`'${name}'`) && !built.includes(`"${name}"`));
  checked++;
  if (missing.length) {
    failures.push(`${manifest.name}: ${relative(root, dist)} misses ${missing.length} of its ${names.length} IconName entries, such as '${missing[0]}'. Re-export its *IconName type from its barrel.`);
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`check:icon-types: ${checked} packages declare every IconName entry`);
