// A settings file on the disk: finding it, reading it, and putting a new one in
// its place.

import {
  accessSync, chmodSync, closeSync, constants, fstatSync, fsyncSync, lstatSync, openSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync,
  statSync, writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { ABANDONED_MS, ownSuffix } from './prefsFileLock';
import { type FileText, parseFileText } from './prefsFileText';

/** The longest step any file system's clock takes. Two saves within one may bear the same time. */
const CLOCK_STEP_MS = 2000;

/** Runs `read`; `undefined` where what it reads does not exist. */
function ifThere<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

/** `path`, and what it links to if it is a link, and so on: the last is the file, or where it would be. */
export function linkedFrom(path: string): string[] {
  const paths = [path];
  // As many as a system follows before it gives up.
  while (paths.length <= 32) {
    const at = paths.at(-1)!;
    let to: string;
    try {
      to = readlinkSync(at);
    } catch {
      return paths;
    }
    const parent = realpathSync(dirname(at));
    let target = isAbsolute(to) ? to : parent + sep + to;
    const traversal = sep === '/' ? /\/\.\.(?=\/|$)/ : /[\\/]\.\.(?=[\\/]|$)/;
    for (let match = traversal.exec(target); match; match = traversal.exec(target)) {
      const prefix = target.slice(0, match.index + 1);
      const physical = ifThere(() => realpathSync.native(prefix)) ?? prefix;
      target = dirname(physical) + target.slice(match.index + match[0].length);
    }
    paths.push(resolve(target));
  }
  throw new Error(`[prefs] ${path} is a link that leads nowhere`);
}

/** A file as it was when it was read. */
export interface FileRead {
  path: string;
  /** `undefined` where there was none. */
  text: string | undefined;
  /** What a file put in its place, or saved since, has otherwise; but for one saved in the same step of the clock. */
  mark: string | undefined;
  /** It was saved long enough before it was read for the mark to tell of any save since. */
  isSettled: boolean;
}

const MISSING = { text: undefined, mark: undefined, isSettled: true };
const markOf = (at: { dev: bigint; ino: bigint; size: bigint; mtimeNs: bigint }): string => [at.dev, at.ino, at.size, at.mtimeNs].join();

/** Reads the file `path` leads to. */
export function readFile(path: string): FileRead {
  const file = ifThere(() => openSync(path, 'r'));
  if (file === undefined) return { path, ...MISSING };
  try {
    // Before the text: a save between the two leaves a mark that is not the file's, so it is read again.
    const at = fstatSync(file, { bigint: true });
    const isSettled = Date.now() - Number(at.mtimeMs) > CLOCK_STEP_MS;
    return { path, text: readFileSync(file, 'utf8'), mark: markOf(at), isSettled };
  } finally {
    closeSync(file);
  }
}

/** Whether the mark of the file `read` was read from shows that it is still as it was read. It never throws: a file whose mark
 *  can't be had is taken to differ, and reading it again says why. */
export function isMarkedSame({ path, mark, isSettled }: FileRead): boolean {
  try {
    const at = statSync(path, { bigint: true, throwIfNoEntry: false });
    return isSettled && mark === (at && markOf(at));
  } catch {
    return false;
  }
}

/** Whether that file is still as it was read, by reading it again where its mark can't tell. */
export function isUnchanged(read: FileRead): boolean {
  if (read.isSettled) return isMarkedSame(read);
  const now = readFile(read.path);
  return now.mark === read.mark && now.text === read.text && isMarkedSame({ ...now, isSettled: true });
}

/** What `read` holds, `undefined` where there was no file. Throws where that is not a JSON object. */
export function parsed({ path, text }: FileRead): FileText | undefined {
  if (text === undefined) return undefined;
  try {
    return parseFileText(text);
  } catch (error) {
    throw new Error(`[prefs] ${path} does not parse as JSON: ${(error as Error).message}`, { cause: error });
  }
}

/** Throws where the file at `path` is one its owner, or this process, may not write to. */
export function refuseReadOnly(path: string): void {
  const at = statSync(path, { throwIfNoEntry: false });
  if (!at) return;
  let cause: unknown;
  try {
    accessSync(path, constants.W_OK);
    // The system lets some write to any file.
    if (at.mode & 0o200) return;
  } catch (error) {
    cause = error;
  }
  throw new Error(`[prefs] ${path} was not written: it is read-only`, { cause });
}

/** Flushes the replacement and any directories created to reach it. */
export function syncDirectory(path: string, firstCreated?: string): void {
  if (process.platform === 'win32') return;
  const last = firstCreated === undefined ? path : dirname(firstCreated);
  for (let directory = path; ; directory = dirname(directory)) {
    const fd = openSync(directory, 'r');
    try {
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    if (directory === last) return;
  }
}

/** Puts a file holding `text` in place of the one at `path`, at once: whoever reads it reads the old or the new, whole, though
 *  the power fail after the directory is flushed where supported. Once that is ready `isStill` is asked whether to, and nothing changes where it says not. Answers whether
 *  it was put there. */
export function replaceFile(path: string, text: string, isStill: () => boolean): boolean {
  const temporary = `${path}.${ownSuffix()}.tmp`;
  const mode = ifThere(() => statSync(path).mode & 0o7777);
  let isPlaced = false;
  try {
    // Never open to more than the old one is, not even while it is written.
    writeFileSync(temporary, text, { flag: 'wx', mode, flush: true });
    if (mode !== undefined) chmodSync(temporary, mode);
    if (isStill()) {
      isPlaced = ifThere(() => { renameSync(temporary, path); return true; }) ?? false;
    }
    return isPlaced;
  } finally {
    if (!isPlaced) rmSync(temporary, { force: true });
  }
}

/** What a writer that died leaves beside a settings file, after its name: the new one, a lock it was making, and a claim to break a
 *  stale lock, or to break such a claim. */
const LEFT = /^(?:\.\d+-[0-9a-z]+\.tmp|\.lock(?:\.\d+-\d+)*\.\d+-[0-9a-z]+\.new|\.lock(?:\.\d+-\d+)+)$/;

/** Deletes what writers of the file at `path` left beside it when they died, long enough ago that none is still at it. */
export function sweepLeft(path: string): void {
  const [directory, name] = [dirname(path), basename(path)];
  for (const each of readdirSync(directory)) {
    if (!each.startsWith(name) || !LEFT.test(each.slice(name.length))) continue;
    const left = join(directory, each);
    if (each.endsWith('.tmp')) {
      rmSync(left, { force: true });
    } else {
      try {
        if (Date.now() - lstatSync(left).mtimeMs > ABANDONED_MS) rmSync(left);
      } catch { /* A claim or lock preparation may have been removed by its owner. */ }
    }
  }
}
