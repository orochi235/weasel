import { prefIsEncoded } from '@weasel-js/prefs-schema/internal';
import { paintsEqual, type Paint } from '@weasel-js/paint';
import { getOwn } from '@weasel-js/registry';
import { prefStoredIsAtReset, prefStoredReset, type ResetWrite } from '../autoReset';
import { type PrefSection, prefValueAbsent, prefValueOrDefault, type PrefLeaf } from '@weasel-js/prefs-schema';
import { sourceResetPlan } from './policy';
import { FREE_LEAF_STATUS, resetPathOf, sharedReading, type PrefLeafStatus, type PrefResetTarget, type PrefsSource, type SourceWriteOptions } from './prefsSource';

/** Two targets' paints agree where they paint the same. */
const samePaint = (a: unknown, b: unknown) => paintsEqual(a as Paint | null | undefined, b as Paint | null | undefined);

/** What a selection source reads and writes: several targets, each holding its own value at every path. */
export interface SelectionSourceInput {
  /** Each leaf the source edits, by the path it reads. */
  leaves: Readonly<Record<string, PrefLeaf>>;
  /** Each target's value at `path` as it holds it, in selection order. */
  read: (path: string) => readonly unknown[];
  /** The value at `path` of each target an edit can reach, which is what a reset is offered over: a target no write
   *  lands in (a locked node) keeps a reset it can never take from being offered. Default: {@link read}. */
  editable?: (path: string) => readonly unknown[];
  /** What a target holding `held` at `leaf` shows. Default: {@link prefValueOrDefault}, holding nothing showing the
   *  default. A host whose targets hold nothing where they have no such property says so here. */
  shown?: (leaf: PrefLeaf, held: unknown) => unknown;
  /** Write into every target what `next` derives from the value it shows at `path` and from the object that value
   *  is a field of in that target, as one undo step; a draft is kept out of undo. */
  write: (path: string, next: (prev: unknown, siblings?: Record<string, unknown>) => unknown, options?: SourceWriteOptions) => void;
  /** Make the writes of `plan` in every target as one undo step named `label`. */
  reset: (plan: readonly ResetWrite[], label: string) => void;
  /** What the conditions over a path leave it. */
  stateAt?: (path: string) => PrefLeafStatus;
}

/** A selection's source, whose reset also takes the name of its undo step. */
export interface SelectionSource extends PrefsSource {
  /** {@link PrefsSource.reset}, as one undo step named `label`. */
  resetAs(paths: readonly PrefResetTarget[], label: string): void;
}

/**
 * A source over a selection: each selected thing is a target, so a reading's `each` holds one value per target
 * and a write lands in every one. A target keeps no auto state, so no leaf is auto here.
 */
export function createSelectionSource(input: SelectionSourceInput): SelectionSource {
  const { leaves, read, editable = read, shown = prefValueOrDefault, write, stateAt = () => FREE_LEAF_STATUS } = input;
  const schema: PrefSection = { name: '', members: leaves };
  const leafOf = (path: string, leaf?: PrefLeaf) => leaf ?? getOwn(leaves, path);
  const source: SelectionSource = {
    schema,
    valueAt: (path, asked) => {
      const leaf = leafOf(path, asked);
      const each = read(path).map((held) => (leaf ? shown(leaf, held) : held));
      // A paint may leave out its kind, its opacity, or an alpha it writes in its color, and paints the same.
      return leaf?.kind === 'paint' ? sharedReading(each, samePaint) : sharedReading(each);
    },
    write: (path, value, options) => write(path, () => value, options),
    update: (path, fn, options) => {
      const leaf = leafOf(path, options?.leaf);
      write(path, (prev, siblings) => fn(leaf ? shown(leaf, prev) : prev, siblings), options);
    },
    autoAt: () => undefined,
    isAtReset: (path, asked) => {
      const leaf = leafOf(path, asked);
      if (!leaf) return true;
      const encoded = prefIsEncoded(leaf);
      const removes = prefStoredReset(leaf) === undefined;
      return editable(path).every((held) =>
        (removes && prefValueAbsent(leaf, held)) || prefStoredIsAtReset(leaf, encoded ? held : shown(leaf, held)));
    },
    stateAt,
    reset: (targets) => {
      const only = targets.length === 1 ? targets[0] : undefined;
      const leaf = only === undefined ? undefined : leafOf(resetPathOf(only), typeof only === 'string' ? undefined : only.leaf);
      source.resetAs(targets, leaf?.name ?? '');
    },
    resetAs: (paths, label) => {
      const plan = sourceResetPlan(source, paths);
      if (plan.length > 0) input.reset(plan, label);
    },
  };
  return source;
}
