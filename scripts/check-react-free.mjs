#!/usr/bin/env node
/**
 * Asserts that the subpaths which promise no React keep that promise, by
 * walking the *built* module closure of each entry and failing on a React
 * specifier anywhere in it.
 *
 * Reading the sources cannot answer this: a leaf that reaches its package's
 * own barrel lands, under `splitting: true`, in a chunk the entry then imports.
 * The emitted graph is the only thing that knows.
 *
 * Run after a build. A missing entry file is a failure, not a skip: that is
 * what a stale or partial build looks like.
 *
 * An entry marked `alone` is held to more: its package declares no dependency and
 * its closure leaves the package for nothing. `check:idle-deps` reads its `.d.ts`.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importSpecifiers } from './lib/imports.mjs';
import { cli } from './lib/help.mjs';
import { REACT_FREE_ENTRIES } from './react-free-entries.mjs';
import { packageDir } from './lib/package-dirs.mjs';

cli(import.meta.url, {
  summary:
    'Fails when the built module closure of a subpath that promises no React reaches a React specifier. Run after a build: a missing entry file is a failure.',
});

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** A specifier that must not appear anywhere in a React-free closure. */
const banned = (spec) =>
  spec === 'react' || spec.startsWith('react/') || spec === 'react-dom';

/**
 * Resolves a sibling workspace specifier to the built file its `exports` map
 * names, built or not, or `null` for anything outside the kit. A walk that stops at the
 * package boundary reports the React barrel as merely external and cannot fail.
 */
function resolveWorkspace(spec) {
  const m = /^@weasel-js\/([^/]+)(?:\/(.+))?$/.exec(spec);
  if (m === null) return null;
  const [, pkg, sub] = m;
  const dir = packageDir(pkg, repoRoot);
  const manifest = resolve(dir, 'package.json');
  if (!existsSync(manifest)) return null;
  const { exports: map } = JSON.parse(readFileSync(manifest, 'utf8'));
  const entry = map?.[sub === undefined ? '.' : `./${sub}`];
  const file = typeof entry === 'string' ? entry : entry?.import;
  if (typeof file !== 'string') return null;
  return resolve(dir, file);
}

/** Walks relative imports and workspace siblings alike; collects the rest. */
function closureOf(entry) {
  const seen = new Set();
  const external = new Set();
  const unbuilt = new Set();
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const spec of importSpecifiers(readFileSync(file, 'utf8'), file)) {
      if (spec.startsWith('.')) {
        walk(resolve(dirname(file), spec));
        continue;
      }
      const sibling = resolveWorkspace(spec);
      if (sibling === null) external.add(spec);
      else if (!existsSync(sibling)) unbuilt.add(spec);
      else walk(sibling);
    }
  };
  walk(entry);
  return { modules: seen, external, unbuilt };
}

/** What the package of the built entry `abs` declares or imports from outside itself. */
function dependedOn(abs, modules, external) {
  const dir = dirname(dirname(abs));
  const { dependencies, peerDependencies, optionalDependencies } = JSON.parse(readFileSync(resolve(dir, 'package.json'), 'utf8'));
  const beyond = [...modules].filter((file) => !file.startsWith(dir + sep)).map((file) => relative(repoRoot, file));
  return [...new Set([...Object.keys({ ...dependencies, ...peerDependencies, ...optionalDependencies }), ...external, ...beyond])].sort();
}

let failed = false;
for (const { spec, why, alone } of REACT_FREE_ENTRIES) {
  const abs = resolveWorkspace(spec);
  if (abs === null) throw new Error(`${spec} names no workspace package export`);
  const file = relative(repoRoot, abs);
  if (!existsSync(abs)) {
    console.error(`✗ ${file} — not built. Run \`npm run build\` first.`);
    failed = true;
    continue;
  }
  const { modules, external, unbuilt } = closureOf(abs);
  if (unbuilt.size > 0) {
    console.error(`✗ ${file} — reaches ${[...unbuilt].sort().join(', ')}, not built, whose closure it cannot read. Run \`npm run build\` first.`);
    failed = true;
    continue;
  }
  const bad = [...external].filter(banned).sort();
  if (bad.length > 0) {
    console.error(
      `✗ ${file} (${why})\n` +
        `  imports ${bad.join(', ')} across ${modules.size} module(s) in its closure.\n` +
        '  Find the leaf that reaches a React module or a barrel, and import from\n' +
        '  the leaf it lives in instead.',
    );
    failed = true;
    continue;
  }
  const outside = alone ? dependedOn(abs, modules, external) : [];
  if (outside.length > 0) {
    console.error(`✗ ${file} (${why})\n  its package depends on ${outside.join(', ')}, and must depend on nothing.`);
    failed = true;
    continue;
  }
  console.log(
    `✓ ${relative(repoRoot, abs)} — ${modules.size} module(s), ` +
      `external: ${[...external].sort().join(', ') || 'none'}`,
  );
}

process.exit(failed ? 1 : 0);
