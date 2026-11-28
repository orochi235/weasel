/**
 * A test file's fingerprint: one hash of everything a pass of it rests on, so a pass on record under the
 * same fingerprint says the file would pass again (`scripts/lib/test-ledger.mjs`). That is the content of
 * every file it depends on by name (`scripts/lib/test-deps.mjs`), the run's own inputs (the triggers in
 * `fleet-triggers.mjs`: `vitest.config.ts`, the setup files, everything they load, the root manifests and
 * tsconfigs), the manifests and configs of each workspace it reaches, and the lockfile's external packages.
 *
 * The lockfile counts by `externalHash` (`module-cache.mjs`) rather than whole: a workspace version bump
 * moves only workspace entries, which the workspace's own manifest already carries.
 */
import { createHash } from 'node:crypto';
import { matchesGlob } from 'node:path';
import { isTestFile, SCOPED, TRIGGERS } from './fleet-triggers.mjs';
import { externalHash } from './module-cache.mjs';

/** Bumped when what a fingerprint covers changes, so every pass recorded before it stops counting. */
export const FINGERPRINT_VERSION = 1;
const LOCKFILE = 'package-lock.json';

/** A matcher for `globs` that tries a glob only on paths starting with its literal prefix, since most paths match none. */
const matcherFor = (globs) => {
  const split = globs.map((glob) => ({ glob, prefix: glob.slice(0, glob.search(/[*?{[]/) >>> 0) }));
  return (path) => split.some(({ glob, prefix }) => path.startsWith(prefix) && matchesGlob(path, glob));
};
const isScoped = matcherFor(SCOPED);
const isTrigger = matcherFor(TRIGGERS);
const workspaceOf = (path) => (/^(packages|apps)\/[^/]+\//.test(path) ? path.split('/').slice(0, 2).join('/') : undefined);

/**
 * The fingerprint of each test in `tests`, from `files` (path → blob id), `depsOf(test)` (its
 * dependency set) and `lock`, the parsed lockfile.
 */
export const fingerprintsFor = ({ files, tests, depsOf, lock }) => {
  const global = [`v${FINGERPRINT_VERSION}`, `lock:${externalHash(lock)}`];
  const scoped = new Map();
  for (const [path, blob] of files) {
    if (path === LOCKFILE || isTestFile(path)) continue;
    if (isScoped(path)) {
      const ws = path.split('/').slice(0, 2).join('/');
      if (!scoped.has(ws)) scoped.set(ws, []);
      scoped.get(ws).push(`${path}:${blob}`);
    } else if (isTrigger(path)) global.push(`${path}:${blob}`);
  }
  const head = createHash('sha1').update(global.sort().join('\n')).digest('hex');
  for (const entries of scoped.values()) entries.sort();
  const lineOf = new Map();
  const wsOf = new Map();
  const out = new Map();
  for (const test of tests) {
    const deps = [...depsOf(test)].sort();
    const hash = createHash('sha1').update(head);
    const reached = new Set();
    let body = '';
    for (const dep of deps) {
      if (!lineOf.has(dep)) {
        lineOf.set(dep, `\n${dep}:${files.get(dep) ?? '-'}`);
        wsOf.set(dep, workspaceOf(dep));
      }
      body += lineOf.get(dep);
      if (wsOf.get(dep)) reached.add(wsOf.get(dep));
    }
    for (const ws of [...reached].sort()) hash.update((scoped.get(ws) ?? []).join('\n'));
    out.set(test, hash.update(body).digest('hex').slice(0, 20));
  }
  return out;
};
