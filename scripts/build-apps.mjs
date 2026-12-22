// `npm run build:apps`: the four sites pages.yml deploys, built at once, for ci.yml and the fleet's
// post-build job. Each has its own out dir and dep cache, so none reads what another writes; one
// after another they were a third of that job (105 s, 2026-12-22).
import { fileURLToPath } from 'node:url';
import { buildAll, npmRun } from './build-workspaces.mjs';
import { cli } from './lib/help.mjs';
import { exitUnlessOwnInstall } from './lib/own-install.mjs';

const APPS = ['demo', 'draw', 'chart', 'forge'];

cli(import.meta.url, {
  summary: 'Builds the site, draw, chart, and forge at once. At the first failure it lets the running builds finish and exits with the failed one\'s code.',
});
exitUnlessOwnInstall(fileURLToPath(new URL('..', import.meta.url)));
const built = { count: 0 };
const failed = await buildAll(new Map(APPS.map((app) => [app, []])), (app) => npmRun(app, [`build:${app}`], APPS.length, built), APPS.length);
if (failed) {
  console.error(`\n[build] ${failed.name} failed (exit ${failed.code}).`);
  process.exit(failed.code);
}
