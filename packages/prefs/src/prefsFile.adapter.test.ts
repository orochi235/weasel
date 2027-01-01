import { chmodSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StorageChange } from '@weasel-js/storage';
import { describeAdapterContract } from '@weasel-js/storage/testing/adapterContract';
import { FILE_TEST_MS, pause, QUIET_MS, tempFile, type TempFile, until } from './prefsFile.fixture';
import type { PrefsFileAdapter } from './prefsFile';

vi.setConfig({ testTimeout: FILE_TEST_MS });

let files: TempFile[] = [];
afterEach(() => {
  for (const file of files) file.clean();
  files = [];
  vi.restoreAllMocks();
});
const fileOf = (text?: string, name?: string): TempFile => {
  const file = tempFile(text, name);
  files.push(file);
  return file;
};
const hearing = (adapter: PrefsFileAdapter, prefix = ''): { heard: StorageChange[]; batches: StorageChange[][]; stop: () => void } => {
  const heard: StorageChange[] = [];
  const batches: StorageChange[][] = [];
  const stop = adapter.subscribe!(prefix, (changes) => { heard.push(...changes); batches.push(changes); });
  return { heard, batches, stop };
};

describeAdapterContract('prefsFile', () => {
  const file = fileOf();
  return { adapter: file.open(), binary: false, foreign: file.open(), waitMs: 20_000 };
});

describe('what prefsFile writes', () => {
  it('writes made together, or while one is on its way, are one new file', async () => {
    const file = fileOf('{}\n');
    const adapter = file.open();
    const inodes = new Set<number>();
    const keys = Array.from({ length: 50 }, (_, i) => `k${i}`);
    await Promise.all(keys.map((key, i) => adapter.set(key, i).then(() => inodes.add(statSync(file.path).ino))));
    expect(inodes.size).toBe(1);
    expect(Object.keys(file.json())).toEqual(keys);
  });

  it('one write that JSON has no text for fails alone', async () => {
    const file = fileOf();
    const adapter = file.open();
    const cycle: unknown[] = [];
    cycle.push(cycle);
    const [bad, good] = await Promise.allSettled([adapter.set('bad', cycle), adapter.set('good', 1)]);
    expect([bad!.status, good!.status, file.json()]).toEqual(['rejected', 'fulfilled', { good: 1 }]);
  });

  it('a linked file stays a link, and what it points to is written, there or not yet', async () => {
    const file = fileOf();
    mkdirSync(join(file.directory, 'dotfiles'));
    const real = join(file.directory, 'dotfiles', 'real.json');
    symlinkSync(join('dotfiles', 'real.json'), file.path);
    const adapter = file.open();
    await adapter.set('a', 1);
    await adapter.set('b', 2);
    expect(lstatSync(file.path).isSymbolicLink()).toBe(true);
    expect(readlinkSync(file.path)).toBe(join('dotfiles', 'real.json'));
    expect(JSON.parse(readFileSync(real, 'utf8'))).toEqual({ a: 1, b: 2 });
    expect(readdirSync(join(file.directory, 'dotfiles'))).toEqual(['real.json']);
  });

  it("the new file keeps the old one's mode", async () => {
    const file = fileOf('{}');
    chmodSync(file.path, 0o640);
    await file.open().set('a', 1);
    expect(statSync(file.path).mode & 0o777).toBe(0o640);
    chmodSync(file.path, 0o606);
    await file.open().set('a', 2);
    expect(statSync(file.path).mode & 0o777).toBe(0o606);
  });

  it('a write that fails leaves nothing beside the file, and no lock', async () => {
    const file = fileOf();
    mkdirSync(file.path);
    await expect(file.open().set('a', 1)).rejects.toThrow();
    expect(readdirSync(file.directory)).toEqual([basename(file.path)]);
    rmSync(file.path, { recursive: true });
    file.write('[1]');
    await expect(file.open().set('a', 1)).rejects.toThrow(/prefs\.json/);
    expect([readdirSync(file.directory), file.read()]).toEqual([[basename(file.path)], '[1]']);
  });

  it('a write of what the file says already leaves it as it is', async () => {
    const text = '{"a":1.0}';
    const file = fileOf(text);
    const { ino } = statSync(file.path);
    await file.open().set('a', 1);
    await file.open().delete('b');
    expect([file.read(), statSync(file.path).ino]).toEqual([text, ino]);
    const missing = fileOf();
    await missing.open().delete('b');
    await missing.open({}, join(missing.directory, 'config', 'app', 'prefs.json')).delete('b');
    expect(readdirSync(missing.directory)).toEqual([]);
  });

  it('a file its owner cannot write to is left alone, and the write refused, naming it', async () => {
    const file = fileOf('{ "a": 1 }');
    const adapter = file.open();
    chmodSync(file.path, 0o444);
    const { ino } = statSync(file.path);
    await expect(adapter.set('a', 2)).rejects.toThrow(/prefs\.json.*read-only/);
    expect([file.read(), statSync(file.path).ino, statSync(file.path).mode & 0o777, readdirSync(file.directory)]).toEqual(['{ "a": 1 }', ino, 0o444, [basename(file.path)]]);
    // Nothing would change.
    await adapter.set('a', 1);
    chmodSync(file.path, 0o644);
    await adapter.set('a', 2);
    expect(file.json()).toEqual({ a: 2 });
  });
});

describe('what prefsFile reads', () => {
  it.each(['', '  \n', '[]', 'null', '3', '"text"', '{"a":1,}'])('%j is a file that does not parse', async (text) => {
    const adapter = fileOf(text).open();
    expect(() => adapter.listSync('')).toThrow(/prefs\.json/);
    await expect(adapter.list('')).rejects.toThrow();
    await expect(adapter.set('a', 1)).rejects.toThrow();
  });

  it('a byte-order mark is allowed, and kept', async () => {
    const file = fileOf('\uFEFF{ "a": 1 }');
    const adapter = file.open();
    expect(adapter.listSync('')).toEqual([['a', 1]]);
    await adapter.set('a', 2);
    expect(file.read()).toBe('\uFEFF{ "a": 2 }\n');
  });

  it("a bare value is at the file's version, and one with a stamp or a mark is as it says", async () => {
    const records = {
      bare: 1, older: { $at: 1, value: 2 }, auto: { $at: 3, $auto: true }, empty: { $at: 3, $empty: true },
      wrapped: { $at: 3, value: { $at: 1, value: 2 } },
    };
    const file = fileOf(JSON.stringify({ $version: 3, ...records }));
    expect(Object.fromEntries(file.open().listSync(''))).toEqual({ $version: 3, ...records, bare: { $at: 3, value: 1 } });
    file.write(JSON.stringify(records));
    expect(Object.fromEntries(file.open().listSync(''))).toEqual(records);
    file.write(JSON.stringify({ $version: 'three', ...records }));
    expect(Object.fromEntries(file.open().listSync(''))).toEqual({ $version: 'three', ...records });
  });

  it("a value is stored bare at the file's version, but for a mark and a value that would read as a stamp", async () => {
    const file = fileOf('{ "$version": 3 }');
    const adapter = file.open();
    const records = {
      now: { $at: 3, value: { deep: [1] } }, older: { $at: 1, value: 2 }, auto: { $at: 3, $auto: true }, empty: { $at: 3, $empty: true },
      stamp: { $at: 3, value: { $at: 1, value: 2 } }, mark: { $at: 3, value: { $at: 1, $auto: true } }, $locks: { $at: 3, value: ['now'] },
    };
    await Promise.all(Object.entries(records).map(([key, record]) => adapter.set(key, record)));
    expect(file.json()).toEqual({ $version: 3, ...records, now: { deep: [1] }, $locks: ['now'] });
    for (const [key, record] of Object.entries(records)) expect(await adapter.get(key)).toEqual(record);
  });

  it('writing another version leaves every other record reading as it did', async () => {
    const file = fileOf('{ "$version": 1, "old": 1, "ahead": { "$at": 2, "value": 5 }, "$locks": ["old"] }');
    const adapter = file.open();
    const before = new Map(adapter.listSync(''));
    await Promise.all([adapter.set('$version', 2), adapter.set('new', { $at: 2, value: 7 })]);
    expect(file.json()).toEqual({ $version: 2, old: { $at: 1, value: 1 }, ahead: 5, $locks: { $at: 1, value: ['old'] }, new: 7 });
    expect(new Map(adapter.listSync(''))).toEqual(before.set('$version', 2).set('new', { $at: 2, value: 7 }));
  });

  it('each prefix has a version of its own', async () => {
    const file = fileOf('{ "$version": 1, "a": 1, "app.$version": 4, "app.a": 1, "app.b": 2 }');
    const adapter = file.open();
    expect(adapter.listSync('app.')).toEqual([['app.$version', 4], ['app.a', { $at: 4, value: 1 }], ['app.b', { $at: 4, value: 2 }]]);
    expect(await adapter.get('a')).toEqual({ $at: 1, value: 1 });
    await adapter.set('app.b', { $at: 4, value: 3 });
    expect(file.json()['app.b']).toBe(3);
  });
});

describe('what prefsFile hears', () => {
  it('a new file renamed over it, a link pointed elsewhere, and one made where there was none', async () => {
    const file = fileOf();
    const { heard } = hearing(file.open());
    file.write('{ "a": 1 }');
    await until(() => heard.length === 1, 'a file made');
    const other = join(file.directory, 'other.json');
    writeFileSync(other, '{ "a": 2 }');
    renameSync(other, file.path);
    await until(() => heard.length === 2, 'a file renamed over it');
    mkdirSync(join(file.directory, 'elsewhere'));
    writeFileSync(join(file.directory, 'elsewhere', 'real.json'), '{ "a": 3 }');
    const link = join(file.directory, 'link');
    symlinkSync(join(file.directory, 'elsewhere', 'real.json'), link);
    renameSync(link, file.path);
    await until(() => heard.length === 3, 'a link');
    writeFileSync(join(file.directory, 'elsewhere', 'real.json'), '{ "a": 4 }');
    await until(() => heard.length === 4, 'an edit through the link');
    expect(heard).toEqual([['a', 1], ['a', 2], ['a', 3], ['a', 4]]);
  });

  it('a file whose directory is made after it is opened, and one whose directory is deleted', async () => {
    const file = fileOf();
    const path = join(file.directory, 'config', 'app', 'prefs.json');
    const { heard } = hearing(file.open({}, path));
    mkdirSync(join(file.directory, 'config', 'app'), { recursive: true });
    writeFileSync(path, '{ "a": 1 }');
    await until(() => heard.length === 1, 'the file');
    rmSync(join(file.directory, 'config'), { recursive: true });
    await until(() => heard.length === 2, 'the file to go');
    mkdirSync(join(file.directory, 'config', 'app'), { recursive: true });
    writeFileSync(path, '{ "a": 2 }');
    await until(() => heard.length === 3, 'the file to come back');
    expect(heard).toEqual([['a', 1], ['a', undefined], ['a', 2]]);
  });

  it('a file deleted and written again by an editor is not told of as gone', async () => {
    const file = fileOf('{ "a": 1, "b": 1 }');
    const adapter = file.open();
    const { heard } = hearing(adapter);
    for (let n = 2; n < 6; n++) {
      rmSync(file.path);
      const write = n === 3 ? adapter.set('c', n) : undefined;
      // Over before a wait the adapter begins now, however slow the machine.
      await pause(10);
      file.write(`{ "a": ${n}, "b": 1 }`);
      await write;
      await until(() => heard.some(([key, value]) => key === 'a' && value === n), `edit ${n}`);
    }
    expect(heard).toEqual([['a', 2], ['a', 3], ['a', 4], ['c', undefined], ['a', 5]]);
  });

  it('what a write finds changed, without watching', async () => {
    const file = fileOf('{ "a": 1, "b": 1, "c": 1 }');
    const adapter = file.open({ watch: false });
    const { heard, batches } = hearing(adapter);
    file.write('{ "a": 2, "b": 2 }');
    await pause(QUIET_MS);
    expect(heard).toEqual([]);
    await adapter.set('b', 3);
    expect(batches).toEqual([[['a', 2], ['b', 2], ['c', undefined]]]);
    expect(file.json()).toEqual({ a: 2, b: 3 });
  });

  it('what a read finds changed, so that a later look has nothing left to miss', async () => {
    const file = fileOf('{ "a": 1 }');
    const adapter = file.open({ watch: false });
    const { heard } = hearing(adapter);
    file.write('{ "a": 2 }');
    expect(await adapter.get('a')).toBe(2);
    file.write('{ "a": 1 }');
    expect(adapter.listSync('')).toEqual([['a', 1]]);
    expect(heard).toEqual([['a', 2], ['a', 1]]);
  });

  it('nothing once closed, though it still reads and writes', async () => {
    const file = fileOf('{ "a": 1 }');
    const adapter = file.open();
    const { heard } = hearing(adapter);
    adapter.close();
    file.write('{ "a": 2 }');
    await pause(QUIET_MS);
    expect(heard).toEqual([]);
    await adapter.set('b', 1);
    expect([file.json(), adapter.listSync('')]).toEqual([{ a: 2, b: 1 }, [['a', 2], ['b', 1]]]);
  });

  it('two adapters over one file lose none of each other\'s keys, and hear of them', async () => {
    const file = fileOf();
    const [one, two] = [file.open(), file.open()];
    const [first, second] = [hearing(one), hearing(two)];
    await Promise.all(Array.from({ length: 30 }, async (_, i) => {
      await pause(i % 7);
      await (i % 2 ? one : two).set(`k${i}`, i);
    }));
    expect(Object.keys(file.json())).toHaveLength(30);
    await until(() => first.heard.length === 15 && second.heard.length === 15, 'the other\'s keys');
    expect(first.heard.every(([key]) => Number(key.slice(1)) % 2 === 0)).toBe(true);
  });
});

describe('a write for a layer whose records it brings up to date', () => {
  const file = (records: object): TempFile => fileOf(JSON.stringify(records));

  it('makes the changes given for the records found, over what it writes itself, and tells of the others', async () => {
    const at = file({ $version: 1, old: 1, both: 2, mine: 3 });
    const adapter = at.open({ watch: false });
    const { batches } = hearing(adapter);
    at.write(JSON.stringify({ $version: 1, old: 5, both: 2, mine: 3 }));
    const amend = vi.fn((found: ReadonlyMap<string, unknown>, _written: ReadonlyMap<string, unknown>) => [
      ['$version', 2], ['old', undefined], ['new', { $at: 2, value: (found.get('old') as { value: number }).value * 2 }], ['both', { $at: 2, value: 7 }],
    ] as const);
    const layer = adapter.amending('', amend);
    await Promise.all([layer.set('both', { $at: 2, value: 9 }), layer.set('more', { $at: 2, value: 1 })]);
    expect(at.json()).toEqual({ $version: 2, both: 7, mine: { $at: 1, value: 3 }, new: 10, more: 1 });
    expect(batches).toEqual([[['$version', 2], ['old', undefined], ['new', { $at: 2, value: 10 }]]]);
    expect(amend).toHaveBeenCalledTimes(1);
    expect(amend.mock.calls[0]![1]).toEqual(new Map([['both', { $at: 2, value: 9 }], ['more', { $at: 2, value: 1 }]]));
  });

  it('is refused where they are, with what was found told of', async () => {
    const at = file({ a: 1 });
    const adapter = at.open({ watch: false });
    const { heard } = hearing(adapter);
    at.write('{"a":2}');
    await expect(adapter.amending('', () => { throw new Error('too new'); }).set('b', 1)).rejects.toThrow('too new');
    expect([heard, at.read()]).toEqual([[['a', 2]], '{"a":2}']);
  });

  it('is given the records under its prefix alone, by their names there, and none of a layer kept under a longer one', async () => {
    const at = file({ $version: 1, a: 1, 'app.$version': 4, 'app.b': 2 });
    const found: unknown[] = [];
    const amend = (records: ReadonlyMap<string, unknown>): [] => { found.push(Object.fromEntries(records)); return []; };
    await at.open().amending('app.', amend).set('app.c', 1);
    await at.open().amending('', amend).set('d', 1);
    expect(found).toEqual([{ $version: 4, b: { $at: 4, value: 2 } }, { $version: 1, a: { $at: 1, value: 1 } }]);
  });

  it('makes no missing file to delete from', async () => {
    const at = fileOf();
    await at.open().amending('', () => [['$version', 2]]).delete('a');
    expect(readdirSync(at.directory)).toEqual([]);
  });
});

describe('the lock beside the file', () => {
  const backdate = (path: string, ms: number): void => { const then = (Date.now() - ms) / 1000; utimesSync(path, then, then); };

  it('every acquisition removes temporary files and abandoned lock preparations', async () => {
    const file = fileOf('{}');
    const name = basename(file.path);
    const left = [`${name}.123-ab1.tmp`, `${name}.lock.45-678`, `${name}.lock.45-678.9-10`, `${name}.lock.123-ab1.new`, `${name}.lock.45-678.123-ab1.new`];
    const kept = [`${name}.bak`, `${name}.tmp`, `${name}.mine-ab1.tmp`, `x${name}.123-ab1.tmp`, `${name}.123-ab1.tmp.txt`, `${name}.lock.45`, `other.json.123-ab1.tmp`];
    const recent = [`${name}.lock.46-678`];
    left.push(`${name}.124-ab1.tmp`);
    for (const each of [...left, ...kept, ...recent]) writeFileSync(join(file.directory, each), '');
    for (const each of [...left, ...kept]) backdate(join(file.directory, each), 61_000);
    await file.open().set('a', 1);
    expect(readdirSync(file.directory).sort()).toEqual([name, ...kept, ...recent].sort());

    writeFileSync(`${file.path}.lock`, String(process.ppid));
    backdate(`${file.path}.lock`, 61_000);
    await file.open().set('a', 2);
    expect([file.json(), readdirSync(file.directory).sort()]).toEqual([{ a: 2 }, [name, ...kept, ...recent].sort()]);
  });

  it('an empty one is waited for until it is a few seconds old, as is one of a process that was given this one\'s number', async () => {
    for (const held of ['', String(process.pid)]) {
      const file = fileOf('{}');
      const lock = `${file.path}.lock`;
      writeFileSync(lock, held);
      let landed = false;
      const write = file.open().set('a', 1).then(() => { landed = true; });
      await pause(100);
      expect(landed).toBe(false);
      backdate(lock, 60_000);
      await write;
      expect([file.json(), readdirSync(file.directory)]).toEqual([{ a: 1 }, [basename(file.path)]]);
    }
  });

  it('a live one is waited for a few seconds, and then the write is refused, saying why', async () => {
    const file = fileOf('{}');
    writeFileSync(`${file.path}.lock`, String(process.ppid));
    const began = Date.now();
    await expect(file.open().set('a', 1)).rejects.toThrow(new RegExp(`prefs\\.json.*${process.ppid}`));
    expect(Date.now() - began).toBeGreaterThan(1000);
    expect(file.read()).toBe('{}');
  });
});

it('reads amended records and their ownership from the same snapshot', async () => {
  const file = fileOf('{"app.color":"blue"}');
  const adapter = file.open({ watch: false });
  const root = adapter.amending('', () => []);
  const before = root.list('');
  file.write('{"app.$version":0,"app.color":"blue"}');
  adapter.listSync('');
  expect(await before).toEqual([['app.color', 'blue']]);
  expect(await root.get('app.color')).toBeUndefined();
});

it('delivers nested file reads in the order they were observed', () => {
  const file = fileOf('{"color":"blue"}');
  const adapter = file.open({ watch: false });
  adapter.subscribe!('', (changes) => {
    if (changes[0]?.[1] !== 'green') return;
    file.write('{"color":"red"}');
    expect(adapter.listSync('')).toEqual([['color', 'red']]);
  });
  const { heard } = hearing(adapter);
  file.write('{"color":"green"}');
  adapter.listSync('');
  expect(heard).toEqual([['color', 'green'], ['color', 'red']]);
});

it('follows an intermediate symlink before walking to its parent', async () => {
  const file = fileOf();
  const deploy = join(file.directory, 'deploy');
  const current = join(file.directory, 'current');
  mkdirSync(join(deploy, 'v2'), { recursive: true });
  writeFileSync(join(deploy, basename(file.path)), '{"a":1}');
  symlinkSync(join(deploy, 'v2'), current);
  symlinkSync(`current/../${basename(file.path)}`, file.path);
  const adapter = file.open({ watch: false });
  expect(await adapter.get('a')).toBe(1);
  await adapter.set('b', 2);
  expect(file.json()).toEqual({ a: 1, b: 2 });
});

it('keeps an ordinary identifier ending in $version in its layer', () => {
  const file = fileOf('{"api$version":0,"apiKey":1}');
  const root = file.open({ watch: false }).amending('', () => []);
  expect(root.listSync('')).toEqual([['api$version', 0], ['apiKey', 1]]);
});

it('keeps amendments within their layer and behind later writes', async () => {
  const file = fileOf('{"app.$version":0,"app.color":"blue"}');
  const adapter = file.open({ watch: false });
  const amending = adapter.amending('', () => [['color', 'navy'], ['app.color', undefined]]);
  const separate = adapter.amending('', () => []);
  await Promise.all([amending.set('color', 'blue'), separate.set('color', 'green')]);
  expect(file.json()).toEqual({ 'app.$version': 0, 'app.color': 'blue', color: 'green' });
  await Promise.all([amending.set('color', 'blue'), adapter.set('color', 'red')]);
  expect(file.json()).toMatchObject({ color: 'red' });
  const refuses = adapter.amending('', () => { throw new Error('migration failed'); });
  const results = await Promise.allSettled([amending.set('color', 'blue'), refuses.set('color', 'yellow')]);
  expect(results.map(({ status }) => status)).toEqual(['fulfilled', 'rejected']);
  expect(file.json()).toMatchObject({ color: 'navy' });
});

it('tells an amended layer when a written marker moves a record', async () => {
  const file = fileOf('{"app.color":{"$at":0,"value":"blue"}}');
  const adapter = file.open({ watch: false });
  const root = adapter.amending('', () => []);
  const listener = vi.fn();
  root.subscribe!('', listener);
  await adapter.set('app.$version', 0);
  expect(listener).toHaveBeenLastCalledWith([['app.color', undefined]]);
  await adapter.delete('app.$version');
  expect(listener).toHaveBeenLastCalledWith([['app.color', { $at: 0, value: 'blue' }]]);
});
