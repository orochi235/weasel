// A lock file, which processes writing one settings file take turns by. Its
// holder never waits for anything while it has it, so one is held for a moment
// only. A process may all the same be stopped for as long as you like at any
// point, and find its lock taken over: it asks before each step that matters.

import { existsSync, linkSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';

/** The age past which a lock that names no process, or this one, was left behind: far longer than one is held. */
const LEFT_MS = 3000;
/** The age past which one was left behind whatever process it names, as another may have been given the number since. A file
 *  a writer made for itself was left behind at that age too. */
export const ABANDONED_MS = 60_000;
/** What linking a file fails with where the file system has no hard links. */
const LINKLESS = new Set(['ENOTSUP', 'EOPNOTSUPP', 'EPERM', 'ENOSYS', 'EMLINK']);

const codeOf = (error: unknown): string | undefined => (error as NodeJS.ErrnoException).code;

/** The end of a name no other writer gives a file: this process's number, and one of its own. */
export const ownSuffix = (): string => `${process.pid}-${Math.random().toString(36).slice(2) || '0'}`;

/** The very file at `path`: a name that one put in its place has not, and how old it is. `undefined` where there is none. */
function fileAt(path: string): { name: string; ageMs: number } | undefined {
  const at = statSync(path, { bigint: true, throwIfNoEntry: false });
  // One from the future was made before the clock was put back.
  return at && { name: `${at.ino}-${at.mtimeNs}`, ageMs: Math.abs(Date.now() - Number(at.mtimeMs)) };
}
const nameOf = (path: string): string | undefined => fileAt(path)?.name;

/** Makes the file `lock`, holding this process's number from the first, and answers its name; `undefined` where there is one. */
function take(lock: string): string | undefined {
  if (existsSync(lock)) return undefined;
  const own = `${lock}.${ownSuffix()}.new`;
  try {
    writeFileSync(own, String(process.pid), { flag: 'wx' });
    const name = nameOf(own);
    linkSync(own, lock);
    return name;
  } catch (error) {
    if (codeOf(error) === 'EEXIST') return undefined;
    if (!LINKLESS.has(codeOf(error) ?? '')) throw error;
  } finally {
    rmSync(own, { force: true });
  }
  try {
    // Empty for a moment. A process stopped just then may lose it, and finds out by the name.
    writeFileSync(lock, String(process.pid), { flag: 'wx' });
  } catch (error) {
    if (codeOf(error) === 'EEXIST') return undefined;
    throw error;
  }
  return lockHolder(lock) === process.pid ? nameOf(lock) : undefined;
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return codeOf(error) !== 'ESRCH';
  }
}

/** The process `lock` names, `undefined` where it names none or is gone. */
export function lockHolder(lock: string): number | undefined {
  try {
    const pid = Number(readFileSync(lock, 'utf8'));
    return Number.isInteger(pid) && pid > 0 ? pid : undefined;
  } catch {
    return undefined;
  }
}

/** A name for the very file at `lock`, where whoever made it is no longer there to let go of it. */
export function staleLock(lock: string): string | undefined {
  const file = fileAt(lock);
  if (!file) return undefined;
  const { name, ageMs } = file;
  const pid = lockHolder(lock);
  // This process's own number may be another thread's, or that of a process which had it before: neither can be asked.
  const isLeft = ageMs > ABANDONED_MS || (pid === undefined || pid === process.pid ? ageMs > LEFT_MS : !isAlive(pid));
  return isLeft ? name : undefined;
}

/** Deletes `lock` if it still is the file `stale` names. Deleting it by its path alone could take the lock another waiter
 *  made on finding the same one. So whoever deletes it holds a lock named for that file, and only then looks again. */
export function breakStaleLock(lock: string, stale: string): void {
  const claim = `${lock}.${stale}`;
  const name = take(claim);
  if (name === undefined) {
    const left = staleLock(claim);
    if (left !== undefined) breakStaleLock(claim, left);
    return;
  }
  try {
    if (staleLock(lock) === stale) rmSync(lock, { force: true });
  } finally {
    if (nameOf(claim) === name) rmSync(claim, { force: true });
  }
}

/** What whoever holds a lock can ask of it. */
export interface LockHold {
  /** Whether it is held still: one held too long is taken over by another. */
  isHeld(): boolean;
  /** Whether it was taken over from one left behind. */
  isTakenOver: boolean;
}

/** Runs `run` holding `lock`, and gives what it answers; `undefined`, without running it, where another holds it. */
export function locked<T>(lock: string, run: (hold: LockHold) => T): { answer: T } | undefined {
  let name = take(lock);
  const isTakenOver = name === undefined;
  if (name === undefined) {
    const stale = staleLock(lock);
    if (stale === undefined) return undefined;
    breakStaleLock(lock, stale);
    name = take(lock);
    if (name === undefined) return undefined;
  }
  const isHeld = (): boolean => nameOf(lock) === name;
  try {
    return { answer: run({ isHeld, isTakenOver }) };
  } finally {
    // Another's is left to it.
    if (isHeld()) rmSync(lock, { force: true });
  }
}
