import type { SelectionApi } from '@weasel-js/routing';
import { createSelectionSource, type PrefLeafStatus, type SelectionSource } from '@weasel-js/prefs';
import { nodeLeafValue, panelLeafKey, type PanelLeaf, type PanelRecord } from './model';

/** What an edit writes into one record, from the value it shows at the leaf and the object that value is a field of. */
export type LeafNext = (prev: unknown, siblings?: Record<string, unknown>) => unknown;

/** A panel's writes into the selected records. */
export interface LeafWrites {
  /** The value an edit settles on: one undo step, from where each record was before any draft of it. `next` is
   *  handed each record's value at the leaf and the object that value is a field of there. */
  commit(selection: Pick<SelectionApi, 'current'>, leaf: PanelLeaf, next: LeafNext): void;
  /** A value on the way there, as a slider's drag passes through: written, and kept out of undo. */
  draft(selection: Pick<SelectionApi, 'current'>, leaf: PanelLeaf, next: LeafNext): void;
  /** What the drafts of `leaf`'s edit in flight wrote over, put back and kept out of undo: the edit was canceled. */
  cancel?(leaf: PanelLeaf): void;
  /** Each of `leaves` back as its schema says (`prefStoredReset`), in every selected record, as one undo step. */
  reset(selection: Pick<SelectionApi, 'current'>, leaves: readonly PanelLeaf[], label: string): void;
}

/** What a panel's source is drawn over. */
export interface PanelSourceInput {
  /** The selected records, in selection order. */
  records: readonly PanelRecord[];
  /** The selected records an edit can reach (a locked node's is not one), which decide whether a reset is offered.
   *  Default: `records`. */
  editable?: readonly PanelRecord[];
  /** The panel's leaves, each at the path it reads. */
  leaves: readonly PanelLeaf[];
  selection: Pick<SelectionApi, 'current'>;
  writes: LeafWrites;
  disabled: ReadonlySet<string>;
  hidden: ReadonlySet<string>;
  active?: ReadonlySet<string>;
}

/** The selected records as the targets of a `createSelectionSource`: a record holding nothing at a leaf has no such
 *  property, and reads as unset unless the leaf is `absentIsDefault`. A leaf is answered at its key
 *  (`panelLeafKey`), so an alias drawn from another schema than a leaf at its path reads that path and writes it
 *  through its own schema. */
export function panelSource(input: PanelSourceInput): SelectionSource {
  const { records, editable = records, selection, writes, disabled, hidden, active } = input;
  const keysAt = new Map<string, string[]>();
  const byKey = new Map<string, PanelLeaf>();
  for (const l of input.leaves) {
    keysAt.set(l.path, [...(keysAt.get(l.path) ?? []), panelLeafKey(l)]);
    if (!byKey.has(l.path) || l.own === undefined) byKey.set(l.path, l);
    if (l.own !== undefined) byKey.set(l.own, l);
  }
  // Leaves sharing a path (an alias and its target) each answer by their own key; the path is as free as the freest.
  const keysOf = (key: string): readonly string[] => keysAt.get(key) ?? [key];
  const pathOf = (key: string): string => byKey.get(key)?.path ?? key;
  return createSelectionSource({
    leaves: Object.fromEntries([...byKey].map(([key, l]) => [key, l.leaf])),
    read: (key) => records.map((r) => r.valueAt(pathOf(key))),
    editable: (key) => editable.map((r) => r.valueAt(pathOf(key))),
    shown: nodeLeafValue,
    write: (key, next, options) => {
      const at = byKey.get(key);
      if (!at) return;
      if (options?.draft === true) writes.draft(selection, at, next);
      else writes.commit(selection, at, next);
    },
    reset: (plan, label) => {
      const due = [...new Set(plan.flatMap((w) => byKey.get(w.path) ?? []))];
      if (due.length > 0) writes.reset(selection, due, label);
    },
    stateAt: (key): PrefLeafStatus => {
      const keys = keysOf(key);
      return {
        enabled: keys.some((k) => !disabled.has(k)),
        shown: keys.some((k) => !hidden.has(k)),
        active: keys.some((k) => active?.has(k) === true),
      };
    },
  });
}
