/**
 * `npm run version-packages -- --bump <patch|minor|major>`: what `changeset version` does, with
 * every package moved to the next `--bump` version, `patch` when it is not given, rather than the
 * one the highest pending changeset asks for. Each changeset keeps its own level, which its
 * changelog entry is listed under. Refused while pending changesets exist and none is picked as a
 * highlight; `--no-picks` versions anyway.
 *
 * Plain fixes are written to `scripts/release/fixes/` for the Releases page, and each package's changelog only
 * counts its own (`fixes.ts`).
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { registerHooks } from 'node:module';
import { getPackages } from '@manypkg/get-packages';
import { readConfig } from '@changesets/config';
import { readChangesets } from '@changesets/read';
import { readPreState } from '@changesets/pre';
import { assembleReleasePlan } from '@changesets/assemble-release-plan';
import { cli } from '../lib/help.mjs';
import { UNRELEASED } from '../../apps/shared/releases.ts';
import { isPlainFix, readPendingFixes, withFixCount, writeFixesFile } from './fixes.ts';
import { readPending } from './pick.ts';
import { releasedAt, LEVELS } from './bumps.mjs';

const { values } = cli(import.meta.url, {
  summary:
    'Versions every package at the next --bump level from the pending changesets, as `changeset version` does, and writes their changelogs. Refused while no pending changeset is picked as a highlight.',
  options: {
    bump: { type: 'string', placeholder: `<${LEVELS.join('|')}>`, default: 'patch', description: 'the level every package moves by' },
    'no-picks': { type: 'boolean', description: 'version even though no pending changeset is picked (npm run release:pick)' },
  },
});
const level = values.bump as string;
if (!LEVELS.includes(level as (typeof LEVELS)[number])) {
  console.error(`[version] --bump takes ${LEVELS.join(', ')}; got ${JSON.stringify(level)}.`);
  process.exit(1);
}

const { pending, unmarked } = readPending();
if (unmarked.length) {
  console.error(`[version] ${unmarked.length} changeset(s) have no valid entry marker; run npm run check:changesets.`);
  process.exit(1);
}
const plain = pending.filter((p) => isPlainFix(p.meta)).length;
if (plain > 0) {
  console.error(`[version] ${plain} changeset(s) are plain fixes; run npm run release:fold-fixes.`);
  process.exit(1);
}
const cwd = process.cwd();
const fixes = readPendingFixes(cwd);
if (!pending.length && !fixes.length) {
  console.error('[version] no pending changesets, and no fix noted since the last release.');
  process.exit(1);
}
if (pending.length && !pending.some((p) => p.meta.pick) && !values['no-picks']) {
  console.error('[version] no pending changeset is picked as a highlight. Run npm run release:pick first,');
  console.error('          or npm run version-packages -- --no-picks to release without highlights.');
  process.exit(1);
}

const packages = await getPackages(cwd);
const { config, errors } = await readConfig(packages.rootDir, packages);
if (errors) {
  console.error(`[version] .changeset/config.json: ${errors.join('; ')}`);
  process.exit(1);
}
const [changesets, preState] = await Promise.all([readChangesets(cwd), readPreState(cwd)]);
// A fix with no changeset still has to move its package, and with it the whole fixed group.
const moved = fixes.length ? [{ id: 'fix-notes', summary: '', releases: [{ name: '@weasel-js/core', type: 'patch' as const }] }] : [];
const whole = releasedAt(assembleReleasePlan([...changesets, ...moved], packages, config, preState), level);
const plan = {
  ...whole,
  changesets,
  releases: whole.releases.map((r) => ({ ...r, changesets: r.changesets.filter((id) => id !== 'fix-notes') })),
};
const versions = [...new Set(plan.releases.filter((r) => r.type !== 'none').map((r) => r.newVersion))];
console.log(`[version] cutting a ${level} release from ${changesets.length} changeset(s) and ${fixes.length} plain fix(es): ${versions.join(', ')}.`);
const COMMITS = new URL('./changeset-commits.mjs', import.meta.url).href;
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === '@changesets/git' && context.parentURL?.includes('/@changesets/apply-release-plan/')
      ? { url: COMMITS, shortCircuit: true }
      : next(specifier, context),
});
const { applyReleasePlan } = await import('@changesets/apply-release-plan');
await applyReleasePlan(plan, packages, config);

if (fixes.length) {
  if (versions.length !== 1) throw new Error(`[version] the packages move to ${versions.length} versions, so its fixes have no one release to be listed under`);
  const [version] = versions;
  writeFixesFile(cwd, version, fixes);
  writeFixesFile(cwd, UNRELEASED, []);
  for (const { dir, packageJson } of packages.packages) {
    const count = fixes.filter((f) => f.packages.includes(packageJson.name.replace(/^@[^/]+\//, ''))).length;
    if (count === 0) continue;
    const changelog = join(dir, 'CHANGELOG.md');
    writeFileSync(changelog, withFixCount(readFileSync(changelog, 'utf8'), version, count));
  }
}
execSync('npm install --package-lock-only --ignore-scripts', { stdio: 'inherit' });
