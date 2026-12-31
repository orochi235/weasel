/**
 * `npm run check:changesets`: every pending changeset carries a valid entry marker and reads as
 * one change. The writing rules behind each check are in `docs/releasing.md` ("Writing a
 * changeset").
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cli } from '../lib/help.mjs';
import { isChangesetFile } from './bumps.mjs';
import { lintChangeset } from './lint.ts';

cli(import.meta.url, {
  summary: 'Checks that every pending changeset in .changeset/ carries a valid entry marker and reads as one change.',
  notes: 'The writing rules: docs/releasing.md, "Writing a changeset".',
});

const DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '.changeset');
const files = existsSync(DIR) ? readdirSync(DIR).filter(isChangesetFile).sort() : [];

let failed = 0;
let warned = 0;
for (const file of files) {
  const { errors, warnings } = lintChangeset(readFileSync(join(DIR, file), 'utf8'));
  if (errors.length === 0 && warnings.length === 0) continue;
  if (errors.length > 0) failed++;
  else warned++;
  console.error(`.changeset/${file}`);
  for (const error of errors) console.error(`    ${error}`);
  for (const warning of warnings) console.error(`    warning: ${warning}`);
}

if (failed > 0) {
  console.error(`
[changesets] ${failed} of ${files.length} changeset(s) need fixing. Each one ends with a marker
naming its tags, for example:

    <!-- entry: fix visual -->
    <!-- entry: rank=5 new api -->

Tags: breaking, deprecates, api, new, behavior, data, visual, perf, fix, internal.
The rules: docs/releasing.md, "Writing a changeset".`);
  process.exit(1);
}
console.log(`[changesets] OK — ${files.length} changeset(s)${warned > 0 ? `, ${warned} with warnings` : ''}.`);
