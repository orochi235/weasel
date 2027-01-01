/** Where tool options' values are kept: the store a host hands in, and the one a canvas keeps in memory. */
import { createChangeBatch, createEmitter, deepEqual } from '@weasel-js/registry';
import { entryAt, withValueAt } from './optionPaths';

/** Where a host keeps tool options' values: the `toolOptionValues` dep. Values
 *  are kept by owner, a tool's id or `SHARED_TOOL_OPTIONS`. */
export interface ToolOptionValues {
  /** `owner`'s values, sparse: an option missing from it reads its default.
   *  The same object until one of them changes. */
  get(owner: string): Readonly<Record<string, unknown>>;
  set(owner: string, key: string, value: unknown): void;
  /** Runs `write`, telling subscribers once, when it ends, of every `set` it made; nests. Write through
   *  {@link batchToolOptions}, which runs `write` alone where a store has none and each `set` is told of. */
  batch?(write: () => void): void;
  /** The current backing store for an owner, and the persistent store a temporary layer covers. */
  backingFor?(owner: string): { current: ToolOptionValues; base: ToolOptionValues };
  subscribe(listener: () => void): () => void;
}

/** Runs `write`, several `set`s on `values`, as one change to its subscribers where the store can. */
export function batchToolOptions(values: ToolOptionValues, write: () => void): void {
  if (values.batch) values.batch(write);
  else write();
}

const NONE: Readonly<Record<string, unknown>> = Object.freeze({});

/** A {@link ToolOptionValues} held in memory, for a host that keeps no prefs. A dotted key is kept nested, as a prefs
 *  store keeps it. */
export function createToolOptionValues(): ToolOptionValues {
  const values = new Map<string, Record<string, unknown>>();
  const told = createEmitter();
  const changes = createChangeBatch(told.emit);
  return {
    get: (owner) => values.get(owner) ?? NONE,
    set(owner, key, value) {
      const held = values.get(owner);
      const at = held && entryAt(held, key);
      if (at && deepEqual(at.value, value)) return;
      values.set(owner, withValueAt(held, key, value));
      changes.changed();
    },
    batch: changes.batch,
    subscribe: told.subscribe,
  };
}
