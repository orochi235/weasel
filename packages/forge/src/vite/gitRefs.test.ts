// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchGitRefs } from './gitRefs';

const dirs: string[] = [];
const stops: (() => void)[] = [];

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A git dir holding `HEAD` and `refs/tags`, watched through a git that names it. */
async function watched() {
  const dir = mkdtempSync(join(tmpdir(), 'forge-refs-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'refs', 'tags'), { recursive: true });
  writeFileSync(join(dir, 'HEAD'), 'ref: refs/heads/main\n');
  const onMove = vi.fn();
  const named = Promise.resolve(`${dir}\n${dir}\n`);
  stops.push(watchGitRefs('/repo', onMove, (err) => { throw err; }, () => named));
  await named;
  // macOS can report the setup's own writes after the watch starts, and miss a write made the moment it does.
  await new Promise((done) => setTimeout(done, 400));
  onMove.mockClear();
  return { dir, onMove };
}

describe('watchGitRefs', () => {
  it('reports a new tag and a moved HEAD, a burst of writes once', async () => {
    const { dir, onMove } = await watched();
    writeFileSync(join(dir, 'refs', 'tags', 'v1'), 'abc\n');
    writeFileSync(join(dir, 'HEAD'), 'def\n');
    await vi.waitFor(() => expect(onMove).toHaveBeenCalledTimes(1));
  });

  it('ignores the git dir’s other writes, such as the index', async () => {
    const { dir, onMove } = await watched();
    writeFileSync(join(dir, 'index'), 'x');
    await new Promise((done) => setTimeout(done, 300));
    expect(onMove).not.toHaveBeenCalled();
  });

  it('watches nothing outside a repository', async () => {
    const onMove = vi.fn();
    stops.push(watchGitRefs('/nowhere', onMove, (err) => { throw err; }, () => Promise.reject(new Error('not a git repository'))));
    await new Promise((done) => setTimeout(done, 10));
    expect(onMove).not.toHaveBeenCalled();
  });
});
