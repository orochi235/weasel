import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { packageDir, packageDirs, packagePathsAt, workspaceNameOf, workspaceOf } from './package-dirs.mjs';

const REPO = join(import.meta.dirname, '../..');
let root: string;
const put = (path: string, text = '{}') => {
  mkdirSync(join(root, path, '..'), { recursive: true });
  writeFileSync(join(root, path), text);
};

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'package-dirs-'));
  put('packages/ui/package.json');
  put('packages/ui/examples/package.json');
  put('packages/prefs/prefs/package.json');
  put('packages/prefs/prefs-kernel/package.json');
  put('packages/gone/dist/index.js');
  put('packages/prefs/node_modules/package.json');
  put('packages/tsconfig.json');
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('packageDirs', () => {
  it('lists packages flat and inside a family, by name, and nothing inside a package', () => {
    expect(packageDirs(root).map((p) => p.path)).toEqual(['packages/prefs/prefs', 'packages/prefs/prefs-kernel', 'packages/ui']);
  });

  it('finds a package by name, and says where a missing one would be', () => {
    expect(packageDir('prefs-kernel', root)).toBe(join(root, 'packages/prefs/prefs-kernel'));
    expect(packageDir('nope', root)).toBe(join(root, 'packages/nope'));
  });

  it('answers nothing for a tree with no packages', () => {
    expect(packageDirs(join(root, 'packages/ui'))).toEqual([]);
  });

  it('agrees with the workspace globs npm installs from', () => {
    const { workspaces } = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')) as { workspaces: string[] };
    for (const { path } of packageDirs()) expect(workspaces).toContain(`${path.slice(0, path.lastIndexOf('/'))}/*`);
  });
});

describe('workspaceOf', () => {
  const nested = new Set(['packages/prefs/prefs-kernel']);
  it.each([
    ['packages/ui/src/index.ts', 'packages/ui'],
    ['packages/prefs/prefs-kernel/src/index.ts', 'packages/prefs/prefs-kernel'],
    ['packages/prefs/src/store.ts', 'packages/prefs'],
    ['apps/draw/src/main.ts', 'apps/draw'],
    ['packages/tsconfig.json', undefined],
    ['scripts/lib/help.mjs', undefined],
  ])('reads %s as in %s', (path, at) => {
    expect(workspaceOf(path, nested)).toBe(at);
    expect(workspaceNameOf(path, nested)).toBe(at?.split('/').pop());
  });
});

it('finds the same packages in a commit as on disk there', () => {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, stdio: 'pipe' });
  git('init', '-q');
  git('add', '-f', '.');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x');
  expect([...packagePathsAt('HEAD', root).values()].filter((p) => !p.includes('node_modules')).sort()).toEqual(packageDirs(root).map((p) => p.path));
});

describe('scripts', () => {
  const LISTS = /readdir(?:Sync)?\(\s*(?:packages|PACKAGES|packagesDir|PACKAGES_DIR|(?:join|resolve)\([^()]*['"](?:\.\.\/)*packages['"]\))/;
  const ONE_DEEP = /\^(?:\\\/)?\(?packages\\\/\(?\[\^\/\]\+\)?\\\//;
  // Only the files that name the directory: reading every source in the repo outlasts the timeout on a loaded machine.
  const files = execFileSync('git', ['grep', '-lIE', '(readdir.*|\\^.*)(packages|PACKAGES)', '--', 'scripts', 'typedoc', 'typedoc.config.mjs', 'apps', 'packages', 'tests/perf/*.mjs'], { cwd: REPO, encoding: 'utf8' })
    .split('\n').filter((f) => /\.(mjs|tsx?)$/.test(f) && !f.startsWith('scripts/lib/package-dirs.'));

  it('ask package-dirs where the packages are, rather than listing packages/ one level deep', () => {
    const own = files.filter((f) => {
      const text = readFileSync(join(REPO, f), 'utf8');
      return LISTS.test(text) || ONE_DEEP.test(text);
    });
    expect(own, 'these skip every package inside a family: use scripts/lib/package-dirs.mjs').toEqual([]);
  });

  it('would be caught listing it themselves', () => {
    for (const bad of ["readdirSync(join(ROOT, 'packages'))", 'readdirSync(packagesDir)', "readdir(resolve(__dirname, '../packages'))"]) expect(bad).toMatch(LISTS);
    expect(String.raw`/^packages\/([^/]+)\//`).toMatch(ONE_DEEP);
  });
});
