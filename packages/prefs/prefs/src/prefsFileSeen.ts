// What a settings file last held, as far as this adapter has seen, and who
// hears what others change in it since.

import { createEmitter, inOrder } from '@weasel-js/registry';
import { sameStored, type StorageChange } from '@weasel-js/storage';
import { isVersionKey, recordsIn } from './prefsFileRecords';
import { type FileText, NEW_TEXT } from './prefsFileText';

export const valuesOf = ({ entries }: FileText): Map<string, unknown> => new Map([...entries].map(([key, { value }]) => [key, value]));

/** The file as last read or written here. */
export interface LastSeen {
  readonly isThere: boolean;
  readonly records: ReadonlyMap<string, unknown>;
  /** Whether anyone subscribes. */
  readonly isHeard: boolean;
  /** `before` and `now` are the records on either side of the changes. */
  subscribe(listener: (changes: StorageChange[], before: ReadonlyMap<string, unknown>, now: ReadonlyMap<string, unknown>) => void): () => void;
  /** Takes the file to have been found as `found`; and, by a write, `left` as it is now, `written` being the keys it was made for.
   *  Answers what tells of the changes: of a key written, what others had made of it, and of any other, what it is now. */
  now(found: FileText | undefined, by?: { left: FileText; written: ReadonlySet<string> }): () => void;
}

export function createLastSeen(prefixes: ReadonlySet<string> = new Set()): LastSeen {
  const recordsOf = (file: FileText | undefined): Map<string, unknown> => recordsIn(valuesOf(file ?? NEW_TEXT), prefixes);
  const told = createEmitter<[StorageChange[], ReadonlyMap<string, unknown>, ReadonlyMap<string, unknown>]>();
  const { emit } = inOrder(told.emit);
  let records = new Map<string, unknown>();
  let isThere = false;
  return {
    get isThere() {
      return isThere;
    },
    get records() {
      return records;
    },
    get isHeard() {
      return told.size > 0;
    },
    subscribe: told.subscribe,
    now(found, by) {
      const theirs = recordsOf(found);
      const next = by ? recordsOf(by.left) : theirs;
      const changes = [...new Set([...theirs.keys(), ...next.keys(), ...records.keys()])]
        .map((key): StorageChange => [key, (by?.written.has(key) ? theirs : next).get(key)])
        .filter(([key, record]) => !sameStored(records.get(key), record));
      const before = records;
      const ownershipChanged = by && [...by.written].some((key) => isVersionKey(key, prefixes) && before.has(key) !== next.has(key));
      records = next;
      isThere = found !== undefined || by !== undefined;
      return () => {
        if (changes.length > 0 || ownershipChanged) emit(changes, before, next);
      };
    },
  };
}
