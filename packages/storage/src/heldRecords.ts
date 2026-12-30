// The records a cache holds in memory, and what reads and seeds them.

import type { OwnedRecordCache, RecordChange } from './records';

let revisions = 0;

/** A cache's records, whose `revision` moves with every write to them, whoever makes it. */
export class HeldRecords extends Map<string, unknown> {
  revision = 0;

  override set(name: string, value: unknown): this {
    this.revision = ++revisions;
    return super.set(name, value);
  }

  override delete(name: string): boolean {
    this.revision = ++revisions;
    return super.delete(name);
  }
}

/** The members of a cache that read and seed the values it holds in memory. `emit` tells its listeners. */
export function heldValues(
  values: Map<string, unknown>,
  emit: (changes: RecordChange[]) => void,
): Pick<OwnedRecordCache, 'has' | 'get' | 'entries' | 'seed'> {
  return {
    has: (name) => values.has(name),
    get: (name) => values.get(name),
    entries: (namePrefix = '') => [...values].filter(([name]) => name.startsWith(namePrefix)),
    seed: (entries, origin) => {
      const changes: RecordChange[] = [];
      for (const [name, value] of entries) {
        if (value === undefined) values.delete(name);
        else values.set(name, value);
        if (origin) changes.push({ name, value, origin });
      }
      if (origin) emit(changes);
    },
  };
}
