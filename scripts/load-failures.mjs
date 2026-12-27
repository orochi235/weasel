#!/usr/bin/env node
/**
 * Lists the tests that keep failing under load and passing alone, and files them (`scripts/lib/load-record.mjs`).
 *
 *   npm run load-failures                        # the repeat offenders on record
 *   npm run load-failures -- --todo <checkout>   # add each to its docs/TODO.md and commit that file
 */
import { resolve } from 'node:path';
import { cli } from './lib/help.mjs';
import { fileTodo, loadRecordPath, readLoadFailures, repeatOffenders } from './lib/load-record.mjs';

const { values } = cli(import.meta.url, {
  summary: 'Lists the tests that failed under load and passed alone in three runs or more.',
  options: {
    todo: { type: 'string', placeholder: '<checkout>', description: "file each in the checkout's docs/TODO.md, and commit that file" },
  },
  notes: 'The record is $WEASEL_LOAD_RECORD, or ~/.local/state/weasel/load-failures.jsonl.',
});

const offenders = repeatOffenders(readLoadFailures(loadRecordPath()));
if (values.todo === undefined) {
  if (offenders.length === 0) console.log('load-failures: no test has failed under load in three runs or more');
  for (const { test, runs, commits } of offenders) console.log(`${runs} runs  ${test}  (${commits.map((c) => c.slice(0, 9)).join(', ')})`);
} else {
  try {
    console.log(`load-failures: filed ${fileTodo(resolve(values.todo), offenders)} of ${offenders.length} repeat offender(s)`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
