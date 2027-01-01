import { sourceLeafIsAtReset, createRecordSource, prefValueAt, nestPrefValues, prefIsCompound, type PrefLeaf, type PrefsSource } from '@weasel-js/prefs';
import type { LeafContext } from './types';

/**
 * The part of a {@link LeafContext} the source answers: the reading, the conditions, the writes, the auto toggle
 * and the reset. A surface spreads its own extras over it.
 */
export function sourceLeafContext(source: PrefsSource, path: string, pref: PrefLeaf): LeafContext {
  const reading = source.valueAt(path, pref);
  const state = source.stateAt(path);
  const atReset = sourceLeafIsAtReset(source, path, pref);
  return {
    ...reading,
    unset: !reading.mixed && reading.value === undefined,
    path,
    pref,
    source,
    disabled: !state.enabled,
    hidden: !state.shown,
    active: state.active,
    setValue: (value) => source.write(path, value),
    update: (fn) => source.update(path, fn, { leaf: pref }),
    setAuto: (next) => {
      if (reading.auto !== undefined) source.setAuto?.(path, next);
    },
    ...(atReset ? {} : { reset: () => source.reset([{ path, leaf: pref }]) }),
  };
}

/** The context of one leaf drawn on its own, holding `value` and writing through `setValue`. */
export function loneLeafContext(path: string, pref: PrefLeaf, value: unknown, setValue: (value: unknown) => void, options?: {
  values?: unknown;
  onChangeAt?: (path: string, value: unknown) => void;
}): LeafContext {
  const inside = (at: string): string | undefined =>
    path === '' ? prefIsCompound(pref) ? at : undefined : at.startsWith(`${path}.`) ? at.slice(path.length + 1) : undefined;
  const write = (at: string, next: unknown): void => {
    if (at === path) return setValue(next);
    const child = inside(at);
    if (child !== undefined) return setValue(prefValueAt(nestPrefValues({ value, [`value.${child}`]: next }), 'value'));
    options?.onChangeAt?.(at, next);
  };
  const source = createRecordSource({ [path]: pref }, { [path]: value }, write);
  const ownReading = source.valueAt;
  source.valueAt = (at) => {
    if (at === path) return ownReading(at);
    const child = inside(at);
    const held = child === undefined ? prefValueAt(options?.values, at) : prefValueAt(value, child);
    return { value: held, mixed: false, each: [held] };
  };
  const ownUpdate = source.update;
  source.update = (at, change) => at === path ? ownUpdate(at, change) : write(at, change(source.valueAt(at).value, undefined));
  return sourceLeafContext(source, path, pref);
}
