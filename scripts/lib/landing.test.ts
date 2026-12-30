import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { holdAt, pushTested, unnameableShell } from './landing.mjs';

describe('the unnameable half of a landing', () => {
  it('names each changed workspace once, and nothing outside one', () => {
    const shell = unnameableShell(['packages/ui/src/a.ts', 'packages/ui/src/b.ts', 'apps/draw/x.ts', 'packages/tsconfig.json', 'docs/fleet.md']);
    expect(shell).toContain("--build 'apps/draw' 'packages/ui' ||");
  });

  it('has nothing to run where no workspace changed', () => {
    expect(unnameableShell(['docs/fleet.md', 'packages/tsconfig.json'])).toBeUndefined();
  });
});

describe('pushing what passed', () => {
  let dir: string;
  const gitAt = (cwd: string) => (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  let git: ReturnType<typeof gitAt>;
  const commit = (on: typeof git, message: string) => {
    on('commit', '--quiet', '--allow-empty', '-m', message);
    return on('rev-parse', 'HEAD');
  };
  const pushed = () => gitAt(join(dir, 'origin'))('rev-parse', 'main');

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'push-stable-'));
    gitAt(dir)('init', '--quiet', '--bare', '-b', 'main', 'origin');
    gitAt(dir)('init', '--quiet', '-b', 'main', 'work');
    git = gitAt(join(dir, 'work'));
    git('remote', 'add', 'origin', join(dir, 'origin'));
    commit(git, 'first');
    git('push', '--quiet', 'origin', 'main');
    git('branch', 'stable');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("sends stable, and not main's untested tip", () => {
    const tested = commit(git, 'tested');
    git('branch', '-f', 'stable');
    commit(git, 'untested');
    expect(pushTested(git)).toContain('pushed stable');
    expect(pushed()).toBe(tested);
    expect(pushTested(git)).toContain('already has');
  });

  it('leaves origin alone where it is ahead of stable', () => {
    const tip = commit(git, 'pushed by hand');
    git('push', '--quiet', 'origin', 'main');
    expect(pushTested(git)).toContain('already has');
    expect(pushed()).toBe(tip);
  });

  it('refuses where origin has a commit stable lacks', () => {
    gitAt(dir)('clone', '--quiet', 'origin', 'other');
    const other = gitAt(join(dir, 'other'));
    const bump = commit(other, 'version bump');
    other('push', '--quiet', 'origin', 'main');
    commit(git, 'tested');
    git('branch', '-f', 'stable');
    expect(() => pushTested(git)).toThrow('has 1 commit(s) stable lacks');
    expect(pushed()).toBe(bump);
  });

  it('keeps a worktree at stable, made the first time, as stable moves', () => {
    const at = join(dir, 'work', '.worktrees', 'stable');
    git('branch', '-f', 'stable');
    expect(holdAt(git, at)).toContain('moved');
    expect(holdAt(git, at)).toContain('is at');
    const tested = commit(git, 'tested');
    git('branch', '-f', 'stable');
    commit(git, 'untested');
    expect(holdAt(git, at)).toContain('moved');
    expect(gitAt(at)('rev-parse', 'HEAD')).toBe(tested);
    expect(gitAt(at)('branch', '--show-current')).toBe('');
  });
});
