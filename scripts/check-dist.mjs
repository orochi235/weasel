#!/usr/bin/env node
/**
 * The postbuild's checks that read `dist`, run before a branch reports ready, so the batch's postbuild confirms
 * them rather than finding them: builds every package, then runs each check, reporting each as it finishes, and
 * exits 1 if any failed. App builds, consumer smokes and e2e stay with the batch (`npm run test:fleet:postbuild`).
 * Run it on the fleet: `onto do --kind lint -- node scripts/check-dist.mjs`.
 */
import { spawnSync } from 'node:child_process';

const HELP = `usage: node scripts/check-dist.mjs [--no-build]

Builds every package, then runs the postbuild checks that read dist:
check:unnameable, check:treeshake, check:react-free, check:manifests,
check:bundled-deps and check:idle-deps. Exits 1 if any fails.

  --no-build   skip the build; the dist on disk is current
  -h, --help   print this and exit`;

const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help')) {
  console.log(HELP);
  process.exit(0);
}
const unknown = args.filter((a) => a !== '--no-build');
if (unknown.length > 0) {
  console.error(`check-dist: unknown argument ${unknown.join(' ')}\n\n${HELP}`);
  process.exit(2);
}

const CHECKS = ['check:unnameable', 'check:treeshake', 'check:react-free', 'check:manifests', 'check:bundled-deps', 'check:idle-deps'];
const steps = [...(args.includes('--no-build') ? [] : ['build']), ...CHECKS];
const failed = [];
steps.forEach((script, i) => {
  const t0 = Date.now();
  const run = spawnSync('npm', ['run', script], { stdio: 'inherit' });
  const ok = run.status === 0;
  const secs = ((Date.now() - t0) / 1000).toFixed(1).padStart(6);
  console.log(`check-dist: ${String(i + 1).padStart(2)}/${steps.length} ${ok ? 'ok  ' : 'FAIL'} ${secs}s  ${script}`);
  if (!ok) {
    failed.push(script);
    if (script === 'build') process.exit(1);
  }
});
console.log(failed.length ? `check-dist: failed: ${failed.join(', ')}` : 'check-dist: every check passed');
process.exit(failed.length ? 1 : 0);
