// @vitest-environment node
import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, type WatchListener, type WatchOptionsWithStringEncoding, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchGitRefs } from './gitRefs';

// macOS's FSEvents reports writes late under load, and sometimes never; `silenced` stands in for the never. It opens no
// OS watcher, since closing one can block for seconds on a busy machine.
const watch = vi.hoisted(() => ({ silenced: false }));
vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>();
  // The one form gitRefs calls.
  const quiet = (path: string, options: WatchOptionsWithStringEncoding, listener: WatchListener<string>) =>
    watch.silenced ? Object.assign(new EventEmitter(), { close() {} }) : fs.watch(path, options, listener);
  return { ...fs, watch: quiet };
});

const dirs: string[] = [];
const stops: (() => void)[] = [];

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  watch.silenced = false;
  vi.useRealTimers();
});

/** A git dir holding `HEAD` and `refs/tags`, watched through a git that names it, `own` the checkout's own inside it. */
async function watched(own = '.') {
  const dir = mkdtempSync(join(tmpdir(), 'forge-refs-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'refs', 'tags'), { recursive: true });
  mkdirSync(join(dir, own), { recursive: true });
  writeFileSync(join(dir, own, 'HEAD'), 'ref: refs/heads/main\n');
  const onMove = vi.fn();
  const named = Promise.resolve(`${join(dir, own)}\n${dir}\n`);
  stops.push(watchGitRefs('/repo', onMove, (err) => { throw err; }, () => named));
  await named;
  return { dir, onMove };
}

describe('watchGitRefs', () => {
  it('reports a new tag and a moved HEAD, a burst of writes once', async () => {
    const { dir, onMove } = await watched();
    writeFileSync(join(dir, 'refs', 'tags', 'v1'), 'abc\n');
    writeFileSync(join(dir, 'HEAD'), 'def\n');
    await vi.waitFor(() => expect(onMove).toHaveBeenCalledTimes(1), { timeout: 10_000 });
  });

  it('finds a move the watch never reports', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    watch.silenced = true;
    const { dir, onMove } = await watched();
    writeFileSync(join(dir, 'refs', 'tags', 'v1'), 'abc\n');
    await vi.advanceTimersByTimeAsync(2000);
    expect(onMove).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2000);
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('finds a commit or a tag in a reftable, whose HEAD and refs files never change', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    watch.silenced = true;
    const { dir, onMove } = await watched('worktree');
    for (const at of [dir, join(dir, 'worktree')]) {
      onMove.mockClear();
      mkdirSync(join(at, 'reftable'), { recursive: true });
      writeFileSync(join(at, 'reftable', 'tables.list'), '0x1-0x2-ab.ref\n');
      await vi.advanceTimersByTimeAsync(2000);
      expect(onMove).toHaveBeenCalledTimes(1);
    }
  });

  it('ignores writes that move nothing, such as the index or an unchanged HEAD', async () => {
    const { dir, onMove } = await watched();
    writeFileSync(join(dir, 'index'), 'x');
    writeFileSync(join(dir, 'HEAD'), 'ref: refs/heads/main\n');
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
