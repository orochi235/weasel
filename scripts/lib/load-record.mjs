/**
 * The record of tests that failed under load and passed alone: one JSON line per failure, appended by `fleet-test.mjs`
 * from the run's `weasel: load-failure` lines (`scripts/vitest-overlap.mjs`). A test that did so at enough commits is a
 * repeat offender, which {@link fileTodo} files in a checkout's `docs/TODO.md`. Filing one, or finding it there already,
 * leaves a marker line, `{ filed, date }`, and its count starts again there, so a retired entry is not filed again from
 * old failures.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const LINE = 'weasel: load-failure ';
const TODO = 'docs/TODO.md';
const HEADING = '## Load failures';

export const loadRecordPath = (env = process.env) =>
  env.WEASEL_LOAD_RECORD || join(homedir(), '.local/state/weasel/load-failures.jsonl');

/**
 * The test a `weasel: load-failure` line names: `<file> > <full name>`, or the file alone where no test in it failed
 * (a `beforeAll` timed out). Undefined for any other line.
 */
export const loadFailureOf = (line) => {
  if (!line.startsWith(LINE)) return undefined;
  const test = line.slice(LINE.length).trim();
  return { test, file: test.split(' > ')[0] };
};

/** What a run prints on recording `count` load failures, `repeats` tests on record being repeat offenders by then. */
export const recordedLine = (count, repeats, path) =>
  `${count} load failure(s) recorded in ${path}` +
  (repeats > 0 ? `; ${repeats} test(s) now failed under load in three runs or more (npm run load-failures)` : '');

export const appendLoadFailures = (path, entries) => {
  if (entries.length === 0) return;
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, entries.map((e) => `${JSON.stringify(e)}\n`).join(''));
};

/** Every line on record, failures and filing markers both, in the order written; a line cut short by a killed writer is left out. */
export const readLoadFailures = (path) => {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').split('\n').flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });
};

/** The tests that failed under load at `runs` commits or more since last filed. */
export const repeatOffenders = (entries, { runs = 3 } = {}) => {
  const seen = new Map();
  for (const { test, file, commit, filed } of entries) {
    if (filed !== undefined) {
      seen.delete(filed);
      continue;
    }
    if (!seen.has(test)) seen.set(test, { file, commits: new Set() });
    seen.get(test).commits.add(commit);
  }
  return [...seen]
    .filter(([, of]) => of.commits.size >= runs)
    .map(([test, of]) => ({ test, file: of.file, runs: of.commits.size, commits: [...of.commits] }));
};

/** A test name as a TODO entry holds it, on one line. */
const named = (test) => `\`${test.replace(/\s*[\r\n]+\s*/g, ' ')}\``;

const packageOf = (file) => {
  const [first, second] = file.split('/');
  return first === 'packages' || first === 'apps' ? second : first;
};

export const todoEntry = ({ test, file, runs, commits }) =>
  `- **(P1) [agent]** Load failure: ${named(test)} failed in ${runs} runs and passed alone each time (${commits.map((c) => c.slice(0, 9)).join(', ')}). ` +
  `Owner: ${packageOf(file)}. Close when it passes in five full runs in a row on a loaded node.`;

/** `text` with `entries` added at the end of the load-failures section, which is made at the end of the file if absent. */
const withEntries = (text, entries) => {
  const lines = text.trimEnd().split('\n');
  const at = lines.indexOf(HEADING);
  const added = entries.join('\n\n');
  if (at < 0) return `${lines.join('\n')}\n\n${HEADING}\n\n${added}\n`;
  const next = lines.findIndex((l, i) => i > at && l.startsWith('## '));
  const section = lines.slice(0, next < 0 ? lines.length : next).join('\n').trimEnd();
  const rest = next < 0 ? '' : `\n${lines.slice(next).join('\n')}\n`;
  return `${section}\n\n${added}\n${rest}`;
};

const refuse = (reason, why) => new Error(`weasel: ${reason}: ${why}`);

/**
 * Adds an entry to `checkout`'s TODO for each offender whose test it does not already name, commits that file alone,
 * and returns those it added. Refuses a TODO with uncommitted changes, which the commit would take with it.
 */
export const fileTodo = (checkout, offenders) => {
  const git = (...args) => execFileSync('git', args, { cwd: checkout, encoding: 'utf8' });
  const path = join(checkout, TODO);
  if (!existsSync(path)) throw refuse('no-todo', `${path} does not exist`);
  if (git('status', '--porcelain', '--', TODO).trim()) throw refuse('todo-dirty', `${path} has uncommitted changes`);
  const text = readFileSync(path, 'utf8');
  const unfiled = offenders.filter(({ test }) => !text.includes(named(test)));
  if (unfiled.length === 0) return unfiled;
  writeFileSync(path, withEntries(text, unfiled.map(todoEntry)));
  try {
    git('commit', '-q', '-m', 'todo: load failures', '--', TODO);
  } catch (error) {
    // Left edited, the file would refuse every later filing as dirty.
    writeFileSync(path, text);
    throw refuse('todo-commit-failed', String(error.stderr || error.message).trim());
  }
  return unfiled;
};
