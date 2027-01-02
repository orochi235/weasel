// What an app locked and unlocked in a layer a person edits, until it lands.
// The list is one record, so a write of all of it would undo what the person
// made of it since it was last read.

import { LOCKS_RECORD } from '@weasel-js/prefs-schema';
import { locksIn } from './layers';
import { unlockedIn } from './lateLocks';
import { stampRecord } from './stamp';

/** The cache capability for recording lock intent against a file at write time. */
export const EDIT_FILE_LOCKS = Symbol('edit file locks');
export type FileLockEdits = { [EDIT_FILE_LOCKS]?(paths: readonly string[], isLocked: boolean): void };

type Records = Pick<ReadonlyMap<string, unknown>, 'get'>;
/** By path, whether it was locked or unlocked: an object of its own for each time it was. */
type Changes = ReadonlyMap<string, { readonly isLocked: boolean }>;

function applied(changes: Changes, records: Records, version: number): unknown {
  const locks = new Set(locksIn({ get: (name) => records.get(name) }));
  for (const [path, { isLocked }] of changes) {
    if (isLocked) locks.add(path);
    else locks.delete(path);
  }
  return locks.size > 0 ? stampRecord([...locks], version) : undefined;
}

/** The lock changes made to a layer which have not landed, for a build at `version`. */
export function createLockChanges(version: number) {
  const waiting = new Map<string, { readonly isLocked: boolean }>();
  let sent: { changes: Changes; record: unknown } | undefined;
  return {
    request(paths: readonly string[], isLocked: boolean): void {
      for (const path of paths) waiting.set(path, { isLocked });
    },
    /** Take note that the app replaces the locks in `held` with `record`, `undefined` for none. */
    made(held: Records, record: unknown): void {
      const [before, after] = [held, new Map([[LOCKS_RECORD, record]])].map((records) => locksIn({ get: (name) => records.get(name) }));
      for (const path of [...before!, ...unlockedIn(record)]) if (!after!.includes(path)) waiting.set(path, { isLocked: false });
      for (const path of after!) if (!before!.includes(path)) waiting.set(path, { isLocked: true });
    },
    /** The lock record `records` hold with the changes made, `undefined` where that locks nothing. */
    over: (records: Records): unknown => applied(waiting, records, version),
    /** A write of the locks begins. Where storage holds nothing to delete from, it lands with no `sending`. */
    begin(): void {
      sent = { changes: new Map(waiting), record: undefined };
    },
    /** The same as `over`, for a write being made over `records`. */
    sending(records: Records): unknown {
      sent = { changes: new Map(waiting), record: applied(waiting, records, version) };
      return sent.record;
    },
    /** Forget the changes last sent, which landed. Answers the lock record storage was left with. */
    landed(): { record: unknown } | undefined {
      if (!sent) return undefined;
      const { changes, record } = sent;
      sent = undefined;
      // One changed again meanwhile still waits.
      for (const [path, change] of changes) if (waiting.get(path) === change) waiting.delete(path);
      return { record };
    },
  };
}
export type LockChanges = ReturnType<typeof createLockChanges>;
