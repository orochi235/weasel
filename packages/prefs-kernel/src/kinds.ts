// The kinds a layer above adds to the plain ones, and what every reader of a schema has to know about each.

import { createReflectable } from '@weasel-js/registry';
import type { PrefConditionValue } from './condition';
import type { PrefHostKinds } from './index';
import { isPrefCoreLeaf, PREF_CORE_KINDS, type PrefCustom, type PrefLeaf } from './schema';

/** The leaf a kind is declared with: its interface in {@link PrefHostKinds}, else any leaf. */
export type PrefLeafOfKind<K extends string> = K extends keyof PrefHostKinds ? PrefHostKinds[K] : PrefCustom;

/** What a kind says about itself. Every field is optional; a kind that registers none takes any stored value and has nothing a
 *  condition may compare it against. */
export interface PrefKindDef<L = PrefCustom> {
  /** What a stored value reads as: the value to read, or `undefined` for one that is not the kind's, which reads as the
   *  default. Unset, every stored value is taken. */
  check?: (stored: unknown, leaf: L) => unknown;
  /** The fields a leaf of the kind cannot be read or drawn without, and what tells each is there. */
  needs?: Readonly<Record<string, (held: unknown) => boolean>>;
  /** `null` is a value of the kind rather than nothing held, as a paint's is "no paint". */
  nullable?: boolean;
  /** The value has parts no leaf describes, so a path into one is taken as it is and never reported as missing. */
  opaque?: boolean;
  /** The type of value a condition may compare the kind against. Unset: none, only whether it is set. */
  compares?: 'string' | 'number' | 'boolean';
  /** What a condition compares for a held value, where the kind stores something else. */
  scalar?: (held: unknown, leaf: L) => PrefConditionValue | undefined;
  /** The value is made of other leaves' values: too much for one control on a line. */
  compound?: boolean;
  /** The control is several controls, so its row is not one `<label>`. */
  several?: boolean;
}

const KINDS = createReflectable<PrefKindDef<never>>({ name: 'pref kinds' });

interface LiveKind {
  def: PrefKindDef<PrefLeaf>;
  /** The kind's `needs`, listed once. */
  needs: readonly PrefKindNeed[];
}

/** One field a kind's leaf needs, and what tells it is there. */
export type PrefKindNeed = readonly [field: string, holds: (held: unknown) => boolean];

// What KINDS holds for each kind now, in a plain map: every read of a pref looks here.
const LIVE = new Map<string, LiveKind>();

function relist(kind: string): void {
  const def = KINDS.get(kind) as PrefKindDef<PrefLeaf> | undefined;
  if (def === undefined) LIVE.delete(kind);
  else LIVE.set(kind, { def, needs: Object.entries(def.needs ?? {}) });
}

/**
 * Adds a kind of leaf, or replaces one added before. Returns a function that removes it again, restoring what it
 * replaced. A plain kind (`number`, `enum`, `list`) cannot be replaced: its meaning is this package's.
 */
export function registerPrefKind<K extends string>(kind: K, def: PrefKindDef<PrefLeafOfKind<K>>): () => void {
  if (Object.hasOwn(PREF_CORE_KINDS, kind)) throw new Error(`[prefs] "${kind}" is a plain kind, which cannot be replaced`);
  const release = KINDS.push(kind, def as PrefKindDef<never>);
  relist(kind);
  return () => {
    release();
    relist(kind);
  };
}

/** What was registered for `kind`; `undefined` for a plain kind and for one nothing registered. */
export function prefKindOf(kind: string): PrefKindDef<PrefLeaf> | undefined {
  return LIVE.get(kind)?.def;
}

/** What a registered kind's leaf cannot do without; `undefined` for a kind nothing registered. */
export function prefKindNeeds(kind: string): readonly PrefKindNeed[] | undefined {
  return LIVE.get(kind)?.needs;
}

/** Whether `leaf` is of a plain kind or a registered one, rather than one only an app's own renderer knows. */
export function isPrefKindKnown(leaf: PrefLeaf): boolean {
  return isPrefCoreLeaf(leaf) || prefKindOf(leaf.kind) !== undefined;
}
