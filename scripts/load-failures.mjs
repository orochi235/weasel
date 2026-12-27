#!/usr/bin/env node
/**
 * Lists the tests that keep failing under load and passing alone, and files them (`scripts/lib/load-record.mjs`).
 *
 *   npm run load-failures                        # the repeat offenders on record
 *   npm run load-failures -- --todo <checkout>   # add each to its docs/TODO.md and commit that file
 *
 * `onto promote` runs it with ONTO_PROMOTE_LOAD, the test paths its retest found to be load failures (space
 * separated), and ONTO_PROMOTE_TESTED, the commit it tested; those go on record first.
 */
import { resolve } from 'node:path';
import { cli } from './lib/help.mjs';
import { appendLoadFailures, fileTodo, loadRecordPath, readLoadFailures, repeatOffenders } from './lib/load-record.mjs';

const { values } = cli(import.meta.url, {
  summary: 'Lists the tests that failed under load and passed alone in three runs or more.',
  options: {
    todo: { type: 'string', placeholder: '<checkout>', description: "file each in the checkout's docs/TODO.md, and commit that file" },
  },
  notes: 'The record is $WEASEL_LOAD_RECORD, or ~/.local/state/weasel/load-failures.jsonl.',
});

const record = loadRecordPath();
const { ONTO_PROMOTE_LOAD = '', ONTO_PROMOTE_TESTED: tested } = process.env;
const promoted = ONTO_PROMOTE_LOAD.split(/\s+/).filter(Boolean);
if (promoted.length > 0) {
  if (!tested) {
    console.error('weasel: no-tested-commit: ONTO_PROMOTE_LOAD is set and ONTO_PROMOTE_TESTED is not');
    process.exit(1);
  }
  const date = new Date().toISOString();
  appendLoadFailures(record, promoted.map((path) => ({ test: path, file: path, commit: tested, branch: 'main', date })));
}

const offenders = repeatOffenders(readLoadFailures(record));
if (values.todo === undefined) {
  if (offenders.length === 0) console.log('load-failures: no test has failed under load in three runs or more');
  for (const { test, runs, commits } of offenders) console.log(`${runs} runs  ${test}  (${commits.map((c) => c.slice(0, 9)).join(', ')})`);
} else {
  try {
    const filed = fileTodo(resolve(values.todo), offenders);
    const date = new Date().toISOString();
    // The TODO names every one of them by now, so each count starts again, filed here or before.
    appendLoadFailures(record, offenders.map(({ test }) => ({ filed: test, date })));
    const named = offenders.length - filed.length;
    console.log(`load-failures: filed ${filed.length} of ${offenders.length} repeat offender(s)${named > 0 ? `; the TODO already names ${named}` : ''}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
