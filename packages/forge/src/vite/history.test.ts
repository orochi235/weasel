import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { withStalledCommand } from '../testing/stalledCommand';
import { fileDates } from './fileDates';
import { createHistoryReader, type Git, gitRunner, runGit, versionOf } from './history';

const commit = (hash: string, date: string, ...changes: string[]) => (parents: string) =>
  [`\0${hash}\t${parents}\t${date}`, '', ...changes].join('\n');

/** The log of `commits`, newest first, each the only child of the next. */
const linear = (...commits: ReturnType<typeof commit>[]) =>
  commits.map((made, i) => made(/^\0(\S+)/.exec(commits[i + 1]?.('') ?? '')?.[1] ?? '')).join('\n');

// Newest first, as git prints it.
const LOG = linear(
  commit('c5', '2026-10-01T10:00:00Z', 'M\tpkg/ui/src/Badge.tsx'),
  commit('c4', '2026-09-01T10:00:00Z', 'A\tpkg/ui/src/Chip.tsx', 'M\tREADME.md'),
  commit('c3', '2026-08-01T10:00:00Z', 'R092\tpkg/weasel-ui/src/Badge.tsx\tpkg/ui/src/Badge.tsx'),
  commit('c2', '2026-07-01T10:00:00Z', 'M\tpkg/weasel-ui/src/Badge.tsx'),
  commit('c1', '2026-06-01T10:00:00Z', 'A\tpkg/weasel-ui/src/Badge.tsx'),
  commit('c0', '2026-05-01T10:00:00Z', 'D\tpkg/weasel-ui/src/Badge.tsx'),
);

describe('gitRunner', () => {
  it.skipIf(process.platform === 'win32')('fails a git run that stalls past its timeout', async () => {
    await expect(withStalledCommand('git', () => gitRunner(200)(['log'], tmpdir()))).rejects.toMatchObject({ killed: true });
  });
});

describe('fileDates', () => {
  it('follows a file back through a rename to the commit that added it', () => {
    expect(fileDates(LOG, ['pkg/ui/src/Badge.tsx']).get('pkg/ui/src/Badge.tsx')).toEqual({
      created: '2026-06-01T10:00:00Z',
      modified: '2026-10-01T10:00:00Z',
      createdBy: 'c1',
      modifiedBy: 'c5',
    });
  });

  it('gives a file committed once the same date twice, and an uncommitted one nothing', () => {
    const dates = fileDates(LOG, ['pkg/ui/src/Chip.tsx', 'pkg/ui/src/New.tsx']);
    expect(dates.get('pkg/ui/src/Chip.tsx')).toEqual({
      created: '2026-09-01T10:00:00Z',
      modified: '2026-09-01T10:00:00Z',
      createdBy: 'c4',
      modifiedBy: 'c4',
    });
    expect(dates.has('pkg/ui/src/New.tsx')).toBe(false);
  });

  it('reads a path git C-quotes, as it does one holding a quote, a backslash, or a control character', () => {
    const log = linear(
      commit('c2', '2026-02-01T00:00:00Z', 'R100\t"src/a\\"b.tsx"\t"src/t\\tab\\\\c\\001é.tsx"'),
      commit('c1', '2026-01-01T00:00:00Z', 'A\t"src/a\\"b.tsx"'),
    );
    const path = 'src/t\tab\\c\u0001é.tsx';
    expect(fileDates(log, [path]).get(path)).toEqual({
      created: '2026-01-01T00:00:00Z',
      modified: '2026-02-01T00:00:00Z',
      createdBy: 'c1',
      modifiedBy: 'c2',
    });
  });

  it('reads an astral character raw in a C-quoted path', () => {
    const log = linear(commit('c1', '2026-01-01T00:00:00Z', 'A\t"src/\\"x\\" 🎨.tsx"'));
    expect(fileDates(log, ['src/"x" 🎨.tsx']).get('src/"x" 🎨.tsx')?.createdBy).toBe('c1');
  });
});

describe('fileDates of a file deleted or renamed away since (found by history.pbt)', () => {
  it('follows two files back across one commit that moves one into the name the other leaves', () => {
    const log = linear(
      commit('c2', '2026-03-01T00:00:00Z', 'R100\ta.ts\tb.ts', 'R100\tc.ts\ta.ts'),
      commit('c1', '2026-02-01T00:00:00Z', 'A\ta.ts'),
      commit('c0', '2026-01-01T00:00:00Z', 'A\tc.ts'),
    );
    const dates = fileDates(log, ['b.ts', 'a.ts']);
    expect(dates.get('b.ts')?.createdBy).toBe('c1');
    expect(dates.get('a.ts')?.createdBy).toBe('c0');
  });

  it('gives nothing to a path whose committed file was deleted, as the file there now is uncommitted', () => {
    const log = linear(commit('c1', '2026-02-01T00:00:00Z', 'D\ta.ts'), commit('c0', '2026-01-01T00:00:00Z', 'A\ta.ts'));
    expect(fileDates(log, ['a.ts']).has('a.ts')).toBe(false);
  });

  it('gives nothing to a path whose committed file was renamed away', () => {
    const log = linear(
      commit('c2', '2026-03-01T00:00:00Z', 'D\tb.ts'),
      commit('c1', '2026-02-01T00:00:00Z', 'R050\ta.ts\tb.ts'),
      commit('c0', '2026-01-01T00:00:00Z', 'A\ta.ts'),
    );
    expect(fileDates(log, ['a.ts', 'b.ts'])).toEqual(new Map());
  });
});

describe('versionOf', () => {
  it('reads the version off a scoped tag, a v tag and a bare one, past the distance git appends', () => {
    expect(versionOf('@weasel-js/ui@0.5.0~301^2~6\n')).toBe('0.5.0');
    expect(versionOf('v0.4.0~38')).toBe('0.4.0');
    expect(versionOf('2.0.0-beta.1')).toBe('2.0.0-beta.1');
  });

  it('answers null for a commit no release holds, and for a tag that is not a version', () => {
    expect(versionOf('undefined')).toBeNull();
    expect(versionOf('plan-5-complete~2')).toBeNull();
  });

  it("takes semver's prerelease and build for part of the version, and any other suffix for no release", () => {
    for (const version of ['1.2.3-rc.1', '1.2.3--x', '1.2.3+build.5', '1.2.3-beta-2.0+sha-1.7']) {
      expect(versionOf(`v${version}`)).toBe(version);
      expect(versionOf(`@scope/pkg@${version}~2`)).toBe(version);
    }
    for (const tag of ['v1.2.3_backup', '1.2.3.4', '1.2.3rc', 'v1.2.3-', 'v1.2.3-a..b', 'v1.2.3+a+b']) expect(versionOf(tag)).toBeNull();
  });
});

describe('createHistoryReader', () => {
  function repo(head = 'h1') {
    const calls: string[] = [];
    const state = { head, tags: [] as string[] };
    const git: Git = async (args) => {
      if (args.includes('--merges')) return '';
      calls.push(args[0]!);
      if (args[0] === 'show-ref') return [`${state.head} HEAD`, ...state.tags, ''].join('\n');
      if (args[0] === 'rev-parse') return '/nowhere/repo\npkg/forge/\n';
      if (args[0] === 'log') return LOG;
      if (args[0] === 'name-rev') {
        return args
          .filter((arg) => /^c\d$/.test(arg))
          .map((hash) => ({ c1: 'v0.4.0~3', c5: 'v0.5.0~1' })[hash] ?? 'undefined')
          .join('\n');
      }
      throw new Error(`unexpected git ${args[0]}`);
    };
    return { git, calls, state };
  }

  it('keys each history by the source as the vite root names it, with the release of its first and last change', async () => {
    const { git } = repo();
    const history = await createHistoryReader('/nowhere/repo/pkg/forge', git).read(['../ui/src/Badge.tsx', '../ui/src/Chip.tsx']);
    expect(history).toEqual({
      '../ui/src/Badge.tsx': { created: '2026-06-01T10:00:00Z', modified: '2026-10-01T10:00:00Z', introduced: '0.4.0', modifiedIn: '0.5.0' },
      '../ui/src/Chip.tsx': { created: '2026-09-01T10:00:00Z', modified: '2026-09-01T10:00:00Z', introduced: null, modifiedIn: null },
    });
  });

  it('reads the log again only once HEAD has moved', async () => {
    const { git, calls, state } = repo();
    const reader = createHistoryReader('/nowhere/repo/pkg/forge', git);
    const logs = () => calls.filter((call) => call === 'log').length;
    await reader.read(['../ui/src/Badge.tsx']);
    await reader.read(['../ui/src/Badge.tsx']);
    expect(logs()).toBe(1);
    state.head = 'h2';
    await reader.read(['../ui/src/Badge.tsx']);
    expect(logs()).toBe(2);
  });

  it('reads again once a tag is added, as a release tags a commit already read', async () => {
    const { git, calls, state } = repo();
    const reader = createHistoryReader('/nowhere/repo/pkg/forge', git);
    await reader.read(['../ui/src/Badge.tsx']);
    state.tags.push('c1 refs/tags/v0.4.0');
    await reader.read(['../ui/src/Badge.tsx']);
    expect(calls.filter((call) => call === 'log')).toHaveLength(2);
  });

  it('reads again once a tag is renamed on the commit it named', async () => {
    const { git, calls, state } = repo();
    const reader = createHistoryReader('/nowhere/repo/pkg/forge', git);
    state.tags.push('c1 refs/tags/v0.4.0');
    await reader.read(['../ui/src/Badge.tsx']);
    state.tags[0] = 'c1 refs/tags/v0.4.1';
    await reader.read(['../ui/src/Badge.tsx']);
    expect(calls.filter((call) => call === 'log')).toHaveLength(2);
  });

  it('reads again for two sources after one whose name joins them with a newline', async () => {
    const { git, calls } = repo();
    const reader = createHistoryReader('/nowhere/repo/pkg/forge', git);
    await reader.read(['../ui/src/Badge.tsx\n../ui/src/Chip.tsx']);
    await reader.read(['../ui/src/Badge.tsx', '../ui/src/Chip.tsx']);
    expect(calls.filter((call) => call === 'log')).toHaveLength(2);
  });

  it('answers empty where git fails', async () => {
    const git: Git = async () => {
      throw new Error('not a git repository');
    };
    expect(await createHistoryReader('/nowhere', git).read(['A.tsx'])).toEqual({});
  });

  it('names the commits of a large package in batches, each command line short enough for Windows', async () => {
    const files = Array.from({ length: 700 }, (_, i) => `pkg/ui/src/C${i}.tsx`);
    const hash = (i: number) => i.toString(16).padStart(40, '0');
    const log = linear(...files.map((file, i) => commit(hash(i), '2026-01-01T00:00:00Z', `A\t${file}`)).reverse());
    const lengths: number[] = [];
    const git: Git = async (args) => {
      if (args[0] === 'show-ref') return 'h1 HEAD\n';
      if (args[0] === 'rev-parse') return '/nowhere/repo\n\n';
      if (args[0] === 'log') return args.includes('--merges') ? '' : log;
      lengths.push(args.join(' ').length);
      return args.filter((arg) => /^[0-9a-f]{40}$/.test(arg)).map((sha) => (sha === hash(699) ? 'v2.0.0' : 'undefined')).join('\n');
    };
    const history = await createHistoryReader('/nowhere/repo', git).read(files);
    expect(Object.keys(history)).toHaveLength(700);
    expect(history['pkg/ui/src/C699.tsx']?.introduced).toBe('2.0.0');
    expect(history['pkg/ui/src/C0.tsx']?.introduced).toBeNull();
    expect(Math.max(...lengths)).toBeLessThan(32_767);
  });

  it.skipIf(process.platform === 'win32')("takes no version from another package's tag that ends in this one's name", () =>
    withRepo(async (top, sh) => {
      mkdirSync(join(top, 'foo'));
      writeFileSync(join(top, 'foo/package.json'), '{"name":"foo"}');
      writeFileSync(join(top, 'foo/A.tsx'), '');
      sh('add', '.');
      sh('commit', '-qm', 'a');
      sh('tag', '@scope/foo@2.0.0');
      sh('tag', '@scope/3d@1.0.0');
      sh('tag', '@scope/v2-utils@4.0.0');
      expect((await createHistoryReader(top, runGit).read(['foo/A.tsx']))['foo/A.tsx']?.introduced).toBeNull();
      sh('tag', 'foo@1.0.0');
      expect((await createHistoryReader(top, runGit).read(['foo/A.tsx']))['foo/A.tsx']?.introduced).toBe('1.0.0');
    }),
  );
});

describe('createHistoryReader on a renamed package', () => {
  it.skipIf(process.platform === 'win32')("reads again once a source's package is renamed, taking the new name's tags", () =>
    withRepo(async (top, sh) => {
      mkdirSync(join(top, 'foo'));
      writeFileSync(join(top, 'foo/package.json'), '{"name":"foo"}');
      writeFileSync(join(top, 'foo/A.tsx'), '');
      sh('add', '.');
      sh('commit', '-qm', 'a');
      sh('tag', 'foo@1.0.0');
      sh('tag', 'bar@2.0.0');
      const reader = createHistoryReader(top, runGit);
      expect((await reader.read(['foo/A.tsx']))['foo/A.tsx']?.introduced).toBe('1.0.0');
      writeFileSync(join(top, 'foo/package.json'), '{"name":"bar"}');
      expect((await reader.read(['foo/A.tsx']))['foo/A.tsx']?.introduced).toBe('2.0.0');
    }),
  );
});

describe('createHistoryReader on a package renamed during a read', () => {
  it.skipIf(process.platform === 'win32')("reads again for the new name rather than keeping the old name's versions", () =>
    withRepo(async (top, sh) => {
      writeFileSync(join(top, 'package.json'), '{"name":"foo"}');
      writeFileSync(join(top, 'A.tsx'), '');
      sh('add', '.');
      sh('commit', '-qm', 'a');
      sh('tag', 'foo@1.0.0');
      sh('tag', 'bar@2.0.0');
      const renaming: Git = async (args, cwd) => {
        const out = await runGit(args, cwd);
        if (args[0] === 'name-rev') writeFileSync(join(top, 'package.json'), '{"name":"bar"}');
        return out;
      };
      const reader = createHistoryReader(top, renaming);
      expect((await reader.read(['A.tsx']))['A.tsx']?.introduced).toBe('1.0.0');
      expect((await reader.read(['A.tsx']))['A.tsx']?.introduced).toBe('2.0.0');
    }),
  );
});

describe('createHistoryReader on version-like tags', () => {
  it.skipIf(process.platform === 'win32')('passes over a tag that only looks like a version for the release past it', () =>
    withRepo(async (top, sh) => {
      writeFileSync(join(top, 'A.tsx'), 'a\n');
      sh('add', '.');
      sh('commit', '-qm', 'a');
      sh('tag', 'v2-preview');
      sh('tag', '3d-assets');
      sh('commit', '-q', '--allow-empty', '-m', 'b');
      sh('tag', 'v2.0.0');
      expect((await createHistoryReader(top, runGit).read(['A.tsx']))['A.tsx']?.introduced).toBe('2.0.0');
    }),
  );
});

describe('createHistoryReader on a merge', () => {
  it.skipIf(process.platform === 'win32')('dates a change to the merge that resolved its conflict, and not to a clean merge', () =>
    withRepo(async (top, sh) => {
      const commitAt = (day: string, message: string) => sh('commit', '-qam', message, `--date=2026-01-${day}T00:00:00Z`);
      writeFileSync(join(top, 'A.tsx'), 'a\n');
      writeFileSync(join(top, 'B.tsx'), 'a\n');
      sh('add', '.');
      commitAt('01', 'a');
      sh('checkout', '-qb', 'side');
      writeFileSync(join(top, 'A.tsx'), 'b\n');
      writeFileSync(join(top, 'B.tsx'), 'b\n');
      commitAt('02', 'b');
      sh('checkout', '-q', 'main');
      writeFileSync(join(top, 'A.tsx'), 'c\n');
      commitAt('03', 'c');
      try {
        sh('merge', '-q', 'side');
      } catch {
        // The conflict in A.tsx, resolved below to content neither side wrote.
      }
      writeFileSync(join(top, 'A.tsx'), 'd\n');
      sh('add', 'A.tsx');
      commitAt('04', 'merge');
      const history = await createHistoryReader(top, runGit).read(['A.tsx', 'B.tsx']);
      expect(history['A.tsx']?.modified).toBe('2026-01-04T00:00:00Z');
      expect(history['B.tsx']?.modified).toBe('2026-01-02T00:00:00Z');
    }),
  );

  it('takes a file a merge adds against every parent as created there', () => {
    const log = [
      commit('m', '2026-02-01T00:00:00Z', 'AA\ta.ts\ta.ts\ta.ts')('c1 c0'),
      commit('c1', '2026-01-02T00:00:00Z')('c0'),
      commit('c0', '2026-01-01T00:00:00Z', 'A\ta.ts')(''),
    ].join('\n');
    expect(fileDates(log, ['a.ts']).get('a.ts')?.createdBy).toBe('m');
  });
});

describe.skipIf(process.platform === 'win32')('createHistoryReader across the parents of a merge', () => {
  const LINES = Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n');
  /** A repository whose `main` holds `Other.tsx` from day 01, what writes a file in it, and what commits it all on a day. */
  const branching = (body: (repo: { sh: (...args: string[]) => void; write: (name: string, text: string) => void; commitAll: (day: string) => void; dates: (name: string) => Promise<(string | undefined)[]> }) => Promise<void>) =>
    withRepo(async (top, sh) => {
      const write = (name: string, text: string) => writeFileSync(join(top, name), text);
      const commitAll = (day: string) => {
        sh('add', '-A');
        sh('commit', '-qm', day, `--date=2026-01-${day}T00:00:00Z`);
      };
      const dates = async (name: string) => {
        const found = (await createHistoryReader(top, runGit).read([name]))[name];
        return [found?.created.slice(8, 10), found?.modified.slice(8, 10)];
      };
      write('Other.tsx', 'other\n');
      commitAll('01');
      await body({ sh, write, commitAll, dates });
    });
  /** Merges `side` and leaves the merge uncommitted, conflicts included. */
  const merge = (sh: (...args: string[]) => void) => {
    try {
      sh('merge', '-q', '--no-ff', '--no-commit', 'side');
    } catch {
      // A conflict, which the test resolves.
    }
  };

  it('keeps the creation of a file a branch added and its merge edited', () =>
    branching(async ({ sh, write, commitAll, dates }) => {
      sh('checkout', '-qb', 'side');
      write('Button.tsx', LINES);
      commitAll('02');
      sh('checkout', '-q', 'main');
      write('Other.tsx', 'changed\n');
      commitAll('03');
      merge(sh);
      write('Button.tsx', `${LINES}\nedited`);
      commitAll('04');
      expect(await dates('Button.tsx')).toEqual(['02', '04']);
    }));

  it('keeps the history of a file its merge kept though a branch deleted it', () =>
    branching(async ({ sh, write, commitAll, dates }) => {
      write('Button.tsx', LINES);
      commitAll('02');
      sh('checkout', '-qb', 'side');
      sh('rm', '-q', 'Button.tsx');
      commitAll('04');
      sh('checkout', '-q', 'main');
      write('Button.tsx', `${LINES}\nedited`);
      commitAll('03');
      merge(sh);
      commitAll('05');
      expect(await dates('Button.tsx')).toEqual(['02', '03']);
    }));

  it('follows a file one branch renamed and the other edited into both', () =>
    branching(async ({ sh, write, commitAll, dates }) => {
      write('Old.tsx', LINES);
      commitAll('02');
      sh('checkout', '-qb', 'side');
      sh('mv', 'Old.tsx', 'New.tsx');
      commitAll('03');
      sh('checkout', '-q', 'main');
      write('Old.tsx', `${LINES}\nedited`);
      commitAll('04');
      merge(sh);
      write('New.tsx', `${LINES}\nedited\nagain`);
      commitAll('05');
      expect(await dates('New.tsx')).toEqual(['02', '05']);
    }));

  it('gives nothing to an uncommitted file at the name of one a merged branch deleted', () =>
    branching(async ({ sh, write, commitAll, dates }) => {
      write('Button.tsx', LINES);
      commitAll('02');
      sh('checkout', '-qb', 'side');
      sh('rm', '-q', 'Button.tsx');
      commitAll('03');
      sh('checkout', '-q', 'main');
      write('Other.tsx', 'changed\n');
      commitAll('04');
      merge(sh);
      commitAll('05');
      write('Button.tsx', 'new');
      expect(await dates('Button.tsx')).toEqual([undefined, undefined]);
    }));
});

async function withRepo(body: (top: string, sh: (...args: string[]) => void) => Promise<void>): Promise<void> {
  const top = mkdtempSync(join(tmpdir(), 'forge-history-'));
  const sh = (...args: string[]) => {
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args], { cwd: top });
  };
  try {
    sh('init', '-q', '-b', 'main');
    await body(top, sh);
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
}
