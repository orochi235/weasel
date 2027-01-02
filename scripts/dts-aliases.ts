/**
 * The `.d.ts` each weasel specifier resolves to in a built tree: the one its package's `exports` map declares.
 *
 * The counterpart to `weaselAliases()` in `vite-aliases.ts`, which maps the same specifiers to SOURCE — right for
 * vite and vitest, and wrong for `.d.ts` emission, which reads what the earlier build tiers have already emitted.
 */

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { packageDirs } from './lib/package-dirs.mjs';

interface ExportTarget {
  types?: string;
}

export interface TypeEntry {
  /** The published specifier, `*` intact for a wildcard subpath. */
  specifier: string;
  /** Absolute path to the declarations it resolves to, `*` intact. */
  types: string;
}

interface Manifest {
  name?: string;
  exports?: Record<string, ExportTarget | string>;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

function readManifests(repoRoot: string): { dir: string; pkg: Manifest }[] {
  return packageDirs(repoRoot).map(({ dir }) => ({ dir, pkg: JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) }));
}

/**
 * Workspace packages `name` reaches through `dependencies` and
 * `peerDependencies`, transitively — the set whose declarations its own
 * declaration build can touch. `devDependencies` never reach a consumer's types.
 */
export function workspaceDependencyClosure(repoRoot: string, name: string): string[] {
  const byName = new Map(
    readManifests(repoRoot).flatMap(({ pkg }) => (pkg.name ? [[pkg.name, pkg] as const] : [])),
  );
  const seen = new Set<string>();
  const visit = (current: string): void => {
    const pkg = byName.get(current);
    if (!pkg) return;
    for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies })) {
      if (!byName.has(dep) || seen.has(dep) || dep === name) continue;
      seen.add(dep);
      visit(dep);
    }
  };
  visit(name);
  return [...seen].sort();
}

/**
 * Every weasel specifier paired with its built declarations. `exclude` drops
 * packages by name — the package doing the emitting must reach its own modules
 * through source, not through the `.d.ts` this build is producing. `include`,
 * when given, keeps only the named packages.
 */
export function weaselTypeEntries(
  repoRoot: string,
  exclude: readonly string[] = [],
  include?: readonly string[],
): TypeEntry[] {
  const out: TypeEntry[] = [];
  for (const { dir, pkg } of readManifests(repoRoot)) {
    if (!pkg.name || !pkg.exports || exclude.includes(pkg.name)) continue;
    if (include && !include.includes(pkg.name)) continue;
    for (const [sub, target] of Object.entries(pkg.exports)) {
      const types = typeof target === 'string' ? undefined : target.types;
      if (!types?.endsWith('.d.ts')) continue;
      const specifier = sub === '.' ? pkg.name : `${pkg.name}/${sub.slice(2)}`;
      out.push({ specifier, types: resolve(dir, types) });
    }
  }
  return out;
}
