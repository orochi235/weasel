import { type FSWatcher, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FILE_TEST_MS, until } from './prefsFile.fixture';
import { type PathsWatch, watchPaths } from './prefsFileWatch';

vi.setConfig({ testTimeout: FILE_TEST_MS });
const opened = vi.hoisted(() => [] as FSWatcher[]);
vi.mock('node:fs', async (load) => {
  const fs = await load<typeof import('node:fs')>();
  const watch = (...given: Parameters<typeof fs.watch>): FSWatcher => {
    const watcher = fs.watch(...given);
    opened.push(watcher);
    return watcher;
  };
  return { ...fs, watch, default: { ...fs, watch } };
});

let directory: string;
let path: string;
let watched: PathsWatch;
const changed = vi.fn();
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'prefs-watch-'));
  path = join(directory, 'settings.json');
  watched = watchPaths(() => [path], changed);
});
afterEach(() => {
  watched.stop();
  rmSync(directory, { recursive: true });
  opened.length = 0;
  changed.mockReset();
});

it('a watcher that failed is told of, and another takes its place at the next follow', async () => {
  watched.follow();
  expect(opened).toHaveLength(1);
  opened[0]!.emit('error', new Error('EPERM'));
  expect(changed).toHaveBeenCalledTimes(1);
  watched.follow();
  expect(opened).toHaveLength(2);
  changed.mockClear();
  await until(() => {
    writeFileSync(path, String(Math.random()));
    return changed.mock.calls.length > 0;
  }, 'the save');
});

it('one that fails after the watch stopped is not told of', () => {
  watched.stop();
  opened[0]!.emit('error', new Error('EPERM'));
  expect(changed).not.toHaveBeenCalled();
});

it('forgets former filenames while keeping the directory watcher', () => {
  const old = path;
  path = join(directory, 'active.json');
  watched.follow();
  expect(opened).toHaveLength(1);
  opened[0]!.emit('change', 'change', old.slice(directory.length + 1));
  expect(changed).not.toHaveBeenCalled();
  opened[0]!.emit('change', 'change', 'active.json');
  expect(changed).toHaveBeenCalledOnce();
});
