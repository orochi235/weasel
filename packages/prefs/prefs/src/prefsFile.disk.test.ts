/** What `prefsFile` asks of the disk, and what happens between its reading a file and replacing it. */
import { existsSync, linkSync, readFileSync, renameSync, rmSync, symlinkSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StorageChange } from '@weasel-js/storage';
import { replaceFile, sweepLeft } from './prefsFileDisk';
import { locked } from './prefsFileLock';
import { FILE_TEST_MS, pause, tempFile, type TempFile, until } from './prefsFile.fixture';

vi.setConfig({ testTimeout: FILE_TEST_MS });
// A watch that hears nothing, so that only the reads made unasked find a change.
vi.mock('./prefsFileWatch', () => ({ watchPaths: () => ({ follow: () => {}, stop: () => {} }) }));

const disk = vi.hoisted(() => ({
  /** How often the settings file was read. */
  reads: 0,
  /** What each new file was written with. */
  made: [] as unknown[],
  /** Called once a new file is written, before it takes the old one's place. */
  isMade: (): void => {},
  aboutToRename: (): void => {},
  afterRead: (): void => {},
  release: (_path: string, remove: () => void): void => remove(),
  synced: 0,
}));
vi.mock('node:fs', async (original) => {
  const fs = await original<typeof import('node:fs')>();
  return {
    ...fs,
    fsyncSync: (fd: number) => {
      fs.fsyncSync(fd);
      disk.synced++;
    },
    rmSync: (...args: Parameters<typeof fs.rmSync>) => disk.release(String(args[0]), () => fs.rmSync(...args)),
    readFileSync: (...args: Parameters<typeof fs.readFileSync>) => {
      if (typeof args[0] === 'number' || String(args[0]).endsWith('prefs.json')) disk.reads++;
      const text = fs.readFileSync(...args);
      if (typeof args[0] === 'number') disk.afterRead();
      return text;
    },
    renameSync: (...args: Parameters<typeof fs.renameSync>) => {
      disk.aboutToRename();
      fs.renameSync(...args);
    },
    writeFileSync: (...args: Parameters<typeof fs.writeFileSync>) => {
      fs.writeFileSync(...args);
      if (!String(args[0]).endsWith('.tmp')) return;
      disk.made.push(args[2]);
      disk.isMade();
    },
  };
});

let file: TempFile;
afterEach(() => {
  disk.isMade = () => {};
  disk.aboutToRename = () => {};
  disk.afterRead = () => {};
  disk.made = [];
  disk.synced = 0;
  disk.release = (_path, remove) => remove();
  file.clean();
});
/** Does `once` between the reading and the replacing that `run` brings about, the first time. */
const partway = async (once: () => void, run: () => Promise<void>): Promise<void> => {
  disk.isMade = () => {
    disk.isMade = () => {};
    once();
  };
  await run();
};

it('a new file is on the disk before it takes the place of the old one', async () => {
  file = tempFile('{ "a": 1 }');
  await file.open().set('a', 2);
  expect(disk.made).toEqual([expect.objectContaining({ flush: true, flag: 'wx' })]);
  if (process.platform !== 'win32') expect(disk.synced).toBe(1);
});

describe('a save made between a write\'s reading of the file and its replacing it', () => {
  it('is kept, and told of', async () => {
    file = tempFile('{ "a": 1 }');
    const adapter = file.open({ watch: false });
    const heard: StorageChange[] = [];
    adapter.subscribe!('', (changes) => heard.push(...changes));
    await partway(() => file.write('{ "a": 5, "b": 1 }'), () => adapter.set('c', 1));
    expect([file.json(), heard]).toEqual([{ a: 5, b: 1, c: 1 }, [['a', 5], ['b', 1]]]);
  });

  it('is kept where neither the time nor the size of the file shows it', async () => {
    file = tempFile('{ "a": 1 }');
    const now = Date.now() / 1000;
    utimesSync(file.path, now, now);
    await partway(() => {
      file.write('{ "a": 5 }');
      utimesSync(file.path, now, now);
    }, () => file.open().set('c', 1));
    expect(file.json()).toEqual({ a: 5, c: 1 });
  });

  it('is kept where it is made every time, and the write is refused in the end', async () => {
    file = tempFile('{ "a": 1 }');
    let saves = 0;
    disk.isMade = () => file.write(`{ "a": ${10 ** ++saves} }`);
    await expect(file.open().set('c', 1)).rejects.toThrow(/prefs\.json/);
    expect([saves > 1, file.json()]).toEqual([true, { a: 10 ** saves }]);
  });

  it('is kept where it deletes the file', async () => {
    file = tempFile('{ "a": 1 }');
    await partway(() => rmSync(file.path), () => file.open().set('c', 1));
    expect(file.json()).toEqual({ c: 1 });
  });
});

it('a write that lost its lock partway leaves the file to whoever took it, and is made once that is let go of', async () => {
  file = tempFile('{ "a": 1 }');
  const lock = `${file.path}.lock`;
  let landed = false;
  const write = partway(() => {
    rmSync(lock);
    writeFileSync(lock, String(process.ppid));
  }, () => file.open().set('b', 1)).then(() => { landed = true; });
  await pause(300);
  expect([landed, file.read(), readFileSync(lock, 'utf8')]).toEqual([false, '{ "a": 1 }', String(process.ppid)]);
  file.write('{ "a": 2 }');
  rmSync(lock);
  await write;
  expect([file.json(), existsSync(lock)]).toEqual([{ a: 2, b: 1 }, false]);
});

describe('a watched file', () => {
  it('is read again only where it is not the one last read', async () => {
    file = tempFile('{ "a": 1 }');
    const old = (Date.now() - 60_000) / 1000;
    utimesSync(file.path, old, old);
    const heard: StorageChange[] = [];
    file.open().subscribe!('', (changes) => heard.push(...changes));
    await pause(3000);
    const { reads } = disk;
    await pause(4500);
    expect(disk.reads).toBe(reads);
    file.write('{ "a": 2 }');
    await until(() => heard.length > 0, 'the edit');
    expect(heard).toEqual([['a', 2]]);
  });

  it('is read again where the one last read is put back over one written since', async () => {
    file = tempFile('{ "a": 1 }');
    const old = (Date.now() - 60_000) / 1000;
    utimesSync(file.path, old, old);
    const heard: StorageChange[] = [];
    const adapter = file.open();
    adapter.subscribe!('', (changes) => heard.push(...changes));
    await pause(2500);
    const kept = `${file.path}.kept`;
    linkSync(file.path, kept);
    await adapter.set('a', 2);
    renameSync(kept, file.path);
    await until(() => heard.length > 0, 'the old one');
    expect(heard).toEqual([['a', 1]]);
  });

  it('is read again where it was saved so shortly before that another save could bear the same time', async () => {
    file = tempFile('{ "a": 1 }');
    const heard: StorageChange[] = [];
    file.open().subscribe!('', (changes) => heard.push(...changes));
    // A clock that has yet to move on when the file is read, and saved again.
    const then = Date.now() / 1000 + 5;
    const save = (text: string): void => {
      file.write(text);
      utimesSync(file.path, then, then);
    };
    save('{ "a": 2 }');
    const { ino } = statSync(file.path);
    await until(() => heard.length === 1, 'the first save');
    save('{ "a": 3 }');
    expect(statSync(file.path).ino).toBe(ino);
    await until(() => heard.length === 2, 'the second');
    expect(heard).toEqual([['a', 2], ['a', 3]]);
  });
});

it('retries a replacement after another writer takes over at the rename', async () => {
  file = tempFile('{"a":1}');
  const lock = `${file.path}.lock`;
  disk.aboutToRename = () => {
    disk.aboutToRename = () => {};
    const then = (Date.now() - 61_000) / 1000;
    utimesSync(lock, then, then);
    expect(locked(lock, () => {
      sweepLeft(file.path);
      file.write('{"a":1,"b":2}');
      return true;
    })?.answer).toBe(true);
  };
  await file.open({ watch: false }).set('c', 3);
  expect(file.json()).toEqual({ a: 1, b: 2, c: 3 });
});

it('keeps a save that replaces the file during its final reread', async () => {
  file = tempFile('{"a":1}');
  await partway(() => {
    disk.afterRead = () => {
      disk.afterRead = () => {};
      const saved = `${file.path}.saved`;
      writeFileSync(saved, '{"a":1,"b":2}');
      renameSync(saved, file.path);
    };
  }, () => file.open({ watch: false }).set('c', 3));
  expect(file.json()).toEqual({ a: 1, b: 2, c: 3 });
});

it('retries a write when its settings link is retargeted during preparation', async () => {
  file = tempFile();
  const old = `${file.path}.old`;
  const next = `${file.path}.next`;
  writeFileSync(old, '{"old":1}');
  writeFileSync(next, '{"next":1}');
  symlinkSync(old, file.path);
  await partway(() => {
    symlinkSync(next, `${file.path}.link`);
    renameSync(`${file.path}.link`, file.path);
  }, () => file.open({ watch: false }).set('c', 3));
  expect(JSON.parse(readFileSync(old, 'utf8'))).toEqual({ old: 1 });
  expect(file.json()).toEqual({ next: 1, c: 3 });
});

it('fences a writer whose lock was removed by a stale release', async () => {
  file = tempFile('{}');
  const lock = `${file.path}.lock`;
  disk.release = (path, release) => {
    if (path !== lock) return release();
    disk.release = (_path, remove) => remove();
    const then = (Date.now() - 61_000) / 1000;
    utimesSync(lock, then, then);
    const interrupted = locked(lock, (hold) => {
      sweepLeft(file.path);
      disk.aboutToRename = () => {
        disk.aboutToRename = () => {};
        release();
        expect(locked(lock, () => {
          sweepLeft(file.path);
          file.write('{"first":1,"third":3}');
          return true;
        })?.answer).toBe(true);
      };
      return replaceFile(file.path, '{"first":1,"second":2}', hold.isHeld);
    });
    expect(interrupted?.answer).toBe(false);
  };
  const adapter = file.open({ watch: false });
  await adapter.set('first', 1);
  await adapter.set('second', 2);
  expect(file.json()).toEqual({ first: 1, second: 2, third: 3 });
});
