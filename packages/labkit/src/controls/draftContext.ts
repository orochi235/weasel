import {
  AUTO,
  type LeafReading,
  type PrefLeaf,
  type PrefResetTarget,
  type PrefsSource,
  prefDecodedValue,
  readingIsAtReset,
  resetPathOf,
  sourceResetPlan,
} from '@weasel-js/prefs';
import { type LeafContext, sourceLeafContext } from '@weasel-js/ui/components/PrefsSource';
import { configValueAt, isConfigPathUnder, withConfigValueAt } from '../config/path';
import { isEncodedLeaf } from '../config/storedDefault';
import { siblingsAt } from './fields';

/** What a draft dialog holds of its leaf while open: the value as its row hands it (an encoded leaf's in stored
 *  form), and whether the leaf is unpinned, each as the body has drafted it. */
export interface DialogDraft {
  value: unknown;
  setValue: (value: unknown) => void;
  update: (fn: (value: unknown) => unknown) => void;
  auto: boolean;
  /** Absent for a leaf that cannot be auto. */
  setAuto: ((next: boolean) => void) | undefined;
}

/**
 * The context a dialog body is handed: `ctx`, with every read and write at or under the leaf's path going to the
 * draft rather than the live setting, through its `source` too. Every other path passes through to `ctx.source`.
 * A write past the draft would land at once and survive Cancel; Done alone writes the draft.
 */
export function draftLeafContext(ctx: LeafContext, draft: DialogDraft): LeafContext {
  const { path, pref, source: live } = ctx;
  const siblings = ctx.siblings ?? siblingsAt(ctx.values, path);
  const mine = (p: string): boolean => isConfigPathUnder(p, path);
  const below = (p: string): string => p.slice(path.length + 1);
  const canAuto = draft.setAuto !== undefined && live.autoAt(path) !== undefined;
  const shown = (): unknown =>
    isEncodedLeaf(pref) ? prefDecodedValue(pref, draft.value, siblings) : draft.value;
  const valueAt = (p: string, leaf?: PrefLeaf): LeafReading => {
    if (!mine(p)) return live.valueAt(p, leaf);
    const value = p === path ? shown() : configValueAt(draft.value, below(p));
    return {
      value,
      mixed: false,
      each: [value],
      ...(canAuto && p === path ? { auto: draft.auto } : {}),
    };
  };
  const write = (p: string, value: unknown): void => {
    if (p !== path) draft.update((prev) => withConfigValueAt(prev, below(p), value));
    else if (value === AUTO) draft.setAuto?.(true);
    else draft.setValue(value);
  };
  const resetDrafted = (p: PrefResetTarget): void => {
    for (const w of sourceResetPlan(source, [p])) {
      if (w.value === AUTO && w.path === path) draft.setAuto?.(true);
      else {
        write(w.path, w.value);
        if (w.path === path && canAuto && draft.auto) draft.setAuto?.(false);
      }
    }
  };
  const source: PrefsSource = {
    // Named, not spread: a source may keep its methods on a prototype.
    schema: live.schema,
    ...(live.over ? { over: live.over } : {}),
    stateAt: (p) => live.stateAt(p),
    valueAt,
    write: (p, value, options) => (mine(p) ? write(p, value) : live.write(p, value, options)),
    update: (p, fn, options) => {
      if (!mine(p)) live.update(p, fn, options);
      else if (p === path) draft.update((prev) => fn(prev, siblings));
      else
        draft.update((prev) =>
          withConfigValueAt(
            prev,
            below(p),
            fn(configValueAt(prev, below(p)), siblingsAt(prev, below(p))),
          ),
        );
    },
    autoAt: (p) => (p === path ? (canAuto ? draft.auto : undefined) : live.autoAt(p)),
    setAuto: (p, next) => {
      if (p === path) {
        if (canAuto) draft.setAuto?.(next);
      } else live.setAuto?.(p, next);
    },
    ...(live.isAtReset
      ? {
          isAtReset: (p: string, leaf?: PrefLeaf) =>
            p === path ? readingIsAtReset(pref, valueAt(p)) : live.isAtReset?.(p, leaf) === true,
        }
      : {}),
    reset: (paths) => {
      const passed = paths.filter((p) => !mine(resetPathOf(p)));
      for (const p of paths) if (mine(resetPathOf(p))) resetDrafted(p);
      if (passed.length > 0) live.reset(passed);
    },
  };
  const read = sourceLeafContext(source, path, pref);
  const { reset } = read;
  return {
    ...ctx,
    source,
    value: draft.value,
    each: [draft.value],
    unset: read.unset,
    setValue: draft.setValue,
    ...(ctx.setValueAt ? { setValueAt: (p: string, v: unknown) => source.write(p, v) } : {}),
    update: (fn) => source.update(path, fn, { leaf: pref }),
    drafts: { setValue: draft.setValue, update: (fn) => source.update(path, fn, { leaf: pref }) },
    auto: draft.auto,
    setAuto: (next) => source.setAuto?.(path, next),
    reset,
  };
}
