// A lock file, which processes writing one settings file take turns by. Its
// holder never waits for anything while it has it, so one is held for a moment
// only.

import { closeSync, openSync, readFileSync, rmSync, statSync, writeSync } from 'node:fs';

/** The age past which a lock that names no process, or this one, was left behind: far longer than one is held. */
const LEFT_MS = 3000;

const codeOf = (error: unknown): string | undefined => (error as NodeJS.ErrnoException).code;

/** Makes the file `lock`, holding this process's number. False where there is one. */
function take(lock: string): boolean {
  let file: number;
  try {
    file = openSync(lock, 'wx');
  } catch (error) {
    if (codeOf(error) === 'EEXIST') return false;
    throw error;
  }
  try {
    writeSync(file, String(process.pid));
  } catch (error) {
    rmSync(lock, { force: true });
    throw error;
  } finally {
    closeSync(file);
  }
  return true;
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
  let made: { ino: bigint; mtimeNs: bigint; mtimeMs: bigint };
  try {
    made = statSync(lock, { bigint: true });
  } catch {
    return undefined;
  }
  const pid = lockHolder(lock);
  // This process's own number may be another thread's, or that of a process which had it before: neither can be asked.
  const isLeft = pid === undefined || pid === process.pid ? Date.now() - Number(made.mtimeMs) > LEFT_MS : !isAlive(pid);
  return isLeft ? `${made.ino}-${made.mtimeNs}` : undefined;
}

/** Deletes `lock` if it still is the file `stale` names. Deleting it by its path alone could take the lock another waiter
 *  made on finding the same one. So whoever deletes it holds a lock named for that file, and only then looks again. */
export function breakStaleLock(lock: string, stale: string): void {
  const claim = `${lock}.${stale}`;
  if (!take(claim)) {
    const left = staleLock(claim);
    if (left !== undefined) breakStaleLock(claim, left);
    return;
  }
  try {
    if (staleLock(lock) === stale) rmSync(lock);
  } finally {
    rmSync(claim, { force: true });
  }
}

/** Runs `run` holding `lock`, and gives what it answers; `undefined`, without running it, where another holds it. */
export function locked<T>(lock: string, run: () => T): { answer: T } | undefined {
  if (!take(lock)) {
    const stale = staleLock(lock);
    if (stale === undefined) return undefined;
    breakStaleLock(lock, stale);
    if (!take(lock)) return undefined;
  }
  try {
    return { answer: run() };
  } finally {
    rmSync(lock, { force: true });
  }
}
