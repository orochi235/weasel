import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { withFixes } from './changelogs';
import { foldFixes } from './fold-fixes';
import { isPlainFix, readFixesFile, readFixNotes, withFixCount, writeFixesFile } from './fixes';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A repository whose core is released at 1.0.0, and a function that commits files and answers the commit's short hash. */
function released() {
  const root = mkdtempSync(join(tmpdir(), 'weasel-fixes-'));
  dirs.push(root);
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: root, encoding: 'utf8' }).trim();
  let n = 0;
  const commit = (message: string, ...files: string[]) => {
    for (const file of files) {
      mkdirSync(join(root, dirname(file)), { recursive: true });
      writeFileSync(join(root, file), file.endsWith('package.json') ? '{\n  "version": "1.0.0"\n}\n' : `${n++}`);
    }
    git('add', '-A');
    git('commit', '-qm', message);
    return git('rev-parse', '--short', 'HEAD');
  };
  git('init', '-q');
  commit('fix a thing\n\nFix-note: Released already.', 'packages/core/src/a.ts');
  commit('version packages', 'packages/core/package.json');
  return { root, git, commit };
}

describe('readFixNotes', () => {
  it('reads the notes committed since the last release, with the packages whose shipped source each changes', () => {
    const { root, commit } = released();
    const one = commit(
      'keep the stroke\n\nWhy.\n\nFix-note: A stroke that starts over a shape\n  is drawn.\nCo-Authored-By: a <a@a>',
      'packages/draw/src/pencil.ts', 'packages/geom/src/clip.ts', 'packages/ui/src/pencil.test.ts', 'apps/site/x.ts',
    );
    commit('say what a Fix-note: is for', 'docs/a.md');
    const two = commit('two at once\n\nFix-note: First.\nFix-note: Second.', 'packages/ui/src/pencil.test.ts');
    expect(readFixNotes(root)).toEqual([
      { id: two, packages: ['ui'], text: 'First.' },
      { id: `${two}-2`, packages: ['ui'], text: 'Second.' },
      { id: one, packages: ['draw', 'geom'], text: 'A stroke that starts over a shape is drawn.' },
    ]);
  });

  it('leaves out a fix that was reverted', () => {
    const { root, git, commit } = released();
    commit('a bad fix\n\nFix-note: It works now.', 'packages/draw/src/pencil.ts');
    git('revert', '--no-edit', 'HEAD');
    expect(readFixNotes(root)).toEqual([]);
  });
});

describe('isPlainFix', () => {
  it('is a fix that does nothing else and leads no release', () => {
    expect(isPlainFix({ tags: ['fix'], rank: 10, pick: false })).toBe(true);
    expect(isPlainFix({ tags: ['fix'], rank: 0, pick: true })).toBe(false);
    expect(isPlainFix({ tags: ['visual', 'fix'], rank: 0, pick: false })).toBe(false);
  });
});

describe('foldFixes', () => {
  it("moves the plain fixes into the next release's file, and leaves every other changeset", () => {
    const root = mkdtempSync(join(tmpdir(), 'weasel-fold-'));
    dirs.push(root);
    const dir = join(root, '.changeset');
    mkdirSync(dir);
    const changeset = (name: string, marker: string) =>
      writeFileSync(join(dir, `${name}.md`), `---\n"@weasel-js/ui": patch\n"@weasel-js/core": patch\n---\n\nA thing holds.\n\n<!-- entry: ${marker} -->\n`);
    changeset('b-plain', 'rank=3 fix');
    changeset('c-moves-pixels', 'fix visual');
    changeset('d-picked', 'pick fix');
    writeFixesFile(root, 'Unreleased', [{ id: 'a-folded', packages: ['geom'], text: 'Here already.' }]);

    expect(foldFixes(dir)).toBe(1);
    expect(readdirSync(dir).sort()).toEqual(['c-moves-pixels.md', 'd-picked.md']);
    expect(readFixesFile(root, 'Unreleased')).toEqual([
      { id: 'a-folded', packages: ['geom'], text: 'Here already.' },
      { id: 'b-plain', packages: ['core', 'ui'], text: 'A thing holds.', rank: 3 },
    ]);
  });
});

describe('withFixCount', () => {
  const older = '## 1.0.0\n\nNo changes in this release.\n';

  it("counts a release's fixes under its heading, above its entries", () => {
    const counted = withFixCount(`# core\n\n## 1.1.0\n\n### Minor Changes\n\n- abc1234: A thing.\n\n${older}`, '1.1.0', 12);
    expect(counted).toContain('## 1.1.0\n\n12 fixes, listed on the [Releases page](https://orochi235.github.io/weasel/?v=1.1.0#__releases).\n\n### Minor Changes');
    expect(counted.endsWith(older)).toBe(true);
  });

  it('says nothing of no changes where there were only fixes', () => {
    const counted = withFixCount(`# core\n\n## 1.1.0\n\nNo changes in this release.\n\n${older}`, '1.1.0', 1);
    expect(counted).toMatch(/\n1 fix, listed on .*\n\n## 1\.0\.0/);
    expect(counted.endsWith(older)).toBe(true);
  });
});

describe('withFixes', () => {
  it('lists noted fixes among the entries a changelog holds, by rank', () => {
    const entries = withFixes([], [
      { id: 'a', packages: ['ui'], text: 'A `Slider` stops at its bound. It ran past.' },
      { id: 'b', packages: ['ui'], text: 'Second.', rank: 5 },
    ]);
    expect(entries.map((e) => e.id)).toEqual(['b', 'a']);
    expect(entries[1]).toMatchObject({ titleHtml: 'A <code>Slider</code> stops at its bound.', tags: ['fix'], packages: ['ui'] });
  });
});
