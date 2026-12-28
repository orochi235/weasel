import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { appendLoadFailures, fileTodo, loadFailureOf, loadRecordPath, readLoadFailures, recordedLine, repeatOffenders, todoEntry } from './load-record.mjs';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const scratch = () => {
  const dir = mkdtempSync(join(tmpdir(), 'load-record-'));
  dirs.push(dir);
  return dir;
};

const TEST = 'packages/forge/src/a.test.ts > A > does b';
const entry = (commit: string, test = TEST) => ({
  test, file: test.split(' > ')[0]!, commit, branch: 'topic', date: '2026-12-26T00:00:00.000Z',
});
const COMMITS = ['aaaaaaaaaaaa', 'bbbbbbbbbbbb', 'cccccccccccc'];

describe('the record', () => {
  it('reads back what was appended, making its directory', () => {
    const path = join(scratch(), 'state/weasel/load-failures.jsonl');
    appendLoadFailures(path, [entry('a'), entry('b')]);
    appendLoadFailures(path, []);
    expect(readLoadFailures(path)).toEqual([entry('a'), entry('b')]);
  });

  it('round-trips a test name holding >, quotes, and a newline', () => {
    const path = join(scratch(), 'record.jsonl');
    const odd = entry('a', 'scripts/a.test.ts > a > b says "x" and \'y\'\nthen z');
    appendLoadFailures(path, [odd]);
    expect(readLoadFailures(path)).toEqual([odd]);
  });

  it('reads a missing record as empty, and skips a line cut short', () => {
    const path = join(scratch(), 'record.jsonl');
    expect(readLoadFailures(path)).toEqual([]);
    writeFileSync(path, `${JSON.stringify(entry('a'))}\n{"test":"half`);
    expect(readLoadFailures(path)).toEqual([entry('a')]);
  });

  it('is at WEASEL_LOAD_RECORD, or under the home directory', () => {
    expect(loadRecordPath({ WEASEL_LOAD_RECORD: '/x/r.jsonl' })).toBe('/x/r.jsonl');
    expect(loadRecordPath({})).toMatch(/\/\.local\/state\/weasel\/load-failures\.jsonl$/);
  });
});

describe('a load-failure line', () => {
  it('names a test, or only a file', () => {
    expect(loadFailureOf(`weasel: load-failure ${TEST}`)).toEqual({ test: TEST, file: 'packages/forge/src/a.test.ts' });
    expect(loadFailureOf('weasel: load-failure packages/a.test.ts')).toEqual({ test: 'packages/a.test.ts', file: 'packages/a.test.ts' });
    expect(loadFailureOf('weasel: too-loaded: 11 tests timed out')).toBeUndefined();
  });
});

describe('the line a run prints on recording', () => {
  it('counts what it recorded, and the repeat offenders where there are any', () => {
    expect(recordedLine(2, 0, '/r.jsonl')).toBe('2 load failure(s) recorded in /r.jsonl');
    expect(recordedLine(1, 3, '/r.jsonl')).toBe('1 load failure(s) recorded in /r.jsonl; 3 test(s) now failed under load in three runs or more (npm run load-failures)');
  });
});

describe('repeat offenders', () => {
  it('are tests that failed at three commits', () => {
    expect(repeatOffenders(COMMITS.map((c) => entry(c)))).toEqual([{ test: TEST, file: 'packages/forge/src/a.test.ts', runs: 3, commits: COMMITS }]);
  });

  it('are counted again from a filing marker', () => {
    const filed = { filed: TEST, date: '2026-12-26T01:00:00.000Z' };
    const before = [...COMMITS.map((c) => entry(c)), filed];
    expect(repeatOffenders([...before, entry('d'), entry('e')])).toEqual([]);
    expect(repeatOffenders([...before, entry('d'), entry('e'), entry('f')])[0]).toMatchObject({ runs: 3, commits: ['d', 'e', 'f'] });
    expect(repeatOffenders([...COMMITS.map((c) => entry(c)), { ...filed, filed: 'another' }])).toHaveLength(1);
  });

  it('count a commit once', () => {
    expect(repeatOffenders([entry('a'), entry('a'), entry('b')])).toEqual([]);
    expect(repeatOffenders([entry('a'), entry('b')], { runs: 2 })).toHaveLength(1);
  });
});

describe('the TODO entry', () => {
  const offender = (file: string) => ({ test: `${file} > t`, file, runs: 3, commits: COMMITS });

  it('says what failed, where, and when it closes', () => {
    expect(todoEntry(offender('packages/forge/src/a.test.ts'))).toBe(
      '- **(P1) [agent]** Load failure: `packages/forge/src/a.test.ts > t` failed in 3 runs and passed alone each time (aaaaaaaaa, bbbbbbbbb, ccccccccc). Owner: forge. Close when it passes in five full runs in a row on a loaded node.',
    );
    expect(todoEntry(offender('apps/site/a.test.ts'))).toContain('Owner: site.');
  });
});

describe('filing', () => {
  const repo = (todo = '# TODO\n') => {
    const root = scratch();
    const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 't');
    git('config', 'user.email', 't@t');
    git('config', 'commit.gpgsign', 'false');
    mkdirSync(join(root, 'docs'));
    writeFileSync(join(root, 'docs/TODO.md'), todo);
    git('add', 'docs/TODO.md');
    git('commit', '-q', '-m', 'x');
    return { root, git, todo: () => readFileSync(join(root, 'docs/TODO.md'), 'utf8') };
  };
  const offenders = repeatOffenders(COMMITS.map((c) => entry(c)));

  it('adds the entry under its heading and commits that file alone', () => {
    const { root, git, todo } = repo();
    writeFileSync(join(root, 'other.txt'), 'x');
    git('add', 'other.txt');
    expect(fileTodo(root, offenders)).toEqual(offenders);
    expect(todo()).toBe(`# TODO\n\n## Load failures\n\n${todoEntry(offenders[0]!)}\n`);
    expect(git('log', '-1', '--format=%s', '--name-only').trim().split('\n')).toEqual(['todo: load failures', '', 'docs/TODO.md']);
    expect(git('status', '--porcelain').trim()).toBe('A  other.txt');
  });

  it('adds to the section already there, ahead of the next', () => {
    const { root, todo } = repo('# TODO\n\n## Load failures\n\n- old\n\n## Scale\n\n- s\n');
    fileTodo(root, offenders);
    expect(todo()).toBe(`# TODO\n\n## Load failures\n\n- old\n\n${todoEntry(offenders[0]!)}\n\n## Scale\n\n- s\n`);
  });

  it('skips an offender already named in the file, and commits nothing', () => {
    const { root, git } = repo(`# TODO\n\n- \`${TEST}\` is being fixed.\n`);
    expect(fileTodo(root, offenders)).toEqual([]);
    expect(git('rev-list', '--count', 'HEAD').trim()).toBe('1');
  });

  it('files a test whose name only starts a filed one', () => {
    const { root } = repo(`# TODO\n\n- \`${TEST} twice\` is being fixed.\n`);
    expect(fileTodo(root, offenders)).toHaveLength(1);
  });

  it('refuses a TODO with uncommitted changes, leaving it alone', () => {
    const { root, todo } = repo();
    writeFileSync(join(root, 'docs/TODO.md'), '# TODO\nedited\n');
    expect(() => fileTodo(root, offenders)).toThrow('weasel: todo-dirty:');
    expect(todo()).toBe('# TODO\nedited\n');
  });

  const command = join(import.meta.dirname, '../load-failures.mjs');
  const runner = (record: string) => (args: string[], env: Record<string, string> = {}) =>
    spawnSync(process.execPath, [command, ...args], {
      encoding: 'utf8',
      env: { ...process.env, ONTO_PROMOTE_LOAD: '', ONTO_PROMOTE_TESTED: '', WEASEL_LOAD_RECORD: record, ...env },
    });

  it('runs from the command, over the record WEASEL_LOAD_RECORD names', () => {
    const { root, todo } = repo();
    const record = join(scratch(), 'record.jsonl');
    appendLoadFailures(record, COMMITS.map((c) => entry(c)));
    const run = runner(record);
    expect(run([]).stdout).toContain(TEST);
    expect(run(['--todo', root])).toMatchObject({ status: 0 });
    expect(todo()).toContain(todoEntry(offenders[0]!));
  });

  it('files a retired entry again only after three more runs', () => {
    const { root, git, todo } = repo();
    const record = join(scratch(), 'record.jsonl');
    appendLoadFailures(record, COMMITS.map((c) => entry(c)));
    const run = runner(record);
    run(['--todo', root]);
    expect(readLoadFailures(record).at(-1)).toMatchObject({ filed: TEST });
    writeFileSync(join(root, 'docs/TODO.md'), '# TODO\n');
    git('commit', '-q', '-m', 'fixed', '--', 'docs/TODO.md');
    expect(run(['--todo', root]).stdout).toContain('filed 0 of 0');
    expect(todo()).toBe('# TODO\n');
    appendLoadFailures(record, ['d', 'e', 'f'].map((c) => entry(c)));
    expect(run(['--todo', root]).stdout).toContain('filed 1 of 1');
    expect(todo()).toContain('(d, e, f)');
  });

  it('starts the count again for an offender the TODO already names, too', () => {
    const { root, git, todo } = repo(`# TODO\n\n- \`${TEST}\` is being fixed.\n`);
    const record = join(scratch(), 'record.jsonl');
    appendLoadFailures(record, COMMITS.map((c) => entry(c)));
    const run = runner(record);
    expect(run(['--todo', root]).stdout).toContain('filed 0 of 1 repeat offender(s); the TODO already names 1');
    expect(readLoadFailures(record).at(-1)).toMatchObject({ filed: TEST });
    writeFileSync(join(root, 'docs/TODO.md'), '# TODO\n');
    git('commit', '-q', '-m', 'fixed', '--', 'docs/TODO.md');
    appendLoadFailures(record, ['d', 'e'].map((c) => entry(c)));
    expect(run(['--todo', root]).stdout).toContain('filed 0 of 0');
    appendLoadFailures(record, [entry('f')]);
    expect(run(['--todo', root]).stdout).toContain('filed 1 of 1');
    expect(todo()).toContain('(d, e, f)');
  });

  it('records what onto promote found to be load failures, then files', () => {
    const { root, todo } = repo();
    const record = join(scratch(), 'record.jsonl');
    const run = runner(record);
    const paths = ['packages/forge/src/a.test.ts', 'apps/site/b.test.ts'];
    const promoted = (tested: string) => ({ ONTO_PROMOTE_LOAD: paths.join(' '), ONTO_PROMOTE_TESTED: tested });
    expect(run([], promoted(COMMITS[0]!))).toMatchObject({ status: 0 });
    expect(readLoadFailures(record)).toEqual(paths.map((path) => ({ test: path, file: path, commit: COMMITS[0], branch: 'main', date: expect.any(String) })));
    run([], promoted(COMMITS[1]!));
    expect(run(['--todo', root], promoted(COMMITS[2]!)).stdout).toContain('filed 2 of 2');
    expect(todo()).toContain('Load failure: `apps/site/b.test.ts` failed in 3 runs');
  });

  it('refuses promoted failures with no tested commit, recording nothing', () => {
    const record = join(scratch(), 'record.jsonl');
    const ran = runner(record)([], { ONTO_PROMOTE_LOAD: 'packages/a.test.ts' });
    expect(ran).toMatchObject({ status: 1 });
    expect(ran.stderr).toContain('weasel: no-tested-commit:');
    expect(readLoadFailures(record)).toEqual([]);
  });
});
