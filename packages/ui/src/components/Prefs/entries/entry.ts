import {
  applyPrefEntryConditions,
  PREF_ENTRY,
  type PrefConditionJudge,
  type PrefConditionsOptions,
  type PrefEntry,
  type PrefEntryApplied,
  type PrefLeaf,
} from '@weasel-js/prefs';

/**
 * One entry of a list or a map as the conditions that read it (`from: 'item'`) leave it: `item` without the
 * fields they hide, and the paths under `path`, the entry's own, that they disable. A surface makes one with
 * {@link entryApplier} and hands it down with `disabledAt`.
 */
export type EntryAt = (item: PrefLeaf, path: string, value: unknown) => PrefEntryApplied;

/** An {@link EntryAt} over a surface's values: `judge` answers for one entry, as `prefJudge` given it does. An alias in
 *  an entry is narrowed by the leaf it shows in `aliasOver`, asked of `aliasHolds`, as the surface's own pass narrows one. */
export function entryApplier(
  judge: (entry: PrefEntry) => PrefConditionJudge, keepHidden = false, alias: Pick<PrefConditionsOptions, 'aliasOver' | 'aliasHolds'> = {},
): EntryAt {
  return (item, path, value) => applyPrefEntryConditions(item, path, judge({ item, value }), { keepHidden, ...alias });
}

/** What a leaf's control is told about the conditions over it: the part of a renderer's context the questions about a list's or a map's entries read. */
export interface EntryConditions {
  disabled?: boolean;
  disabledAt?: (path: string) => boolean;
  active?: boolean;
  activeAt?: (path: string) => boolean;
  hidden?: boolean;
  hiddenAt?: (path: string) => boolean;
  entryAt?: EntryAt;
}

/**
 * What the entry of the list or map at `ctx.path` holding `value` is told, drawn at `entryPath`, and the `item`
 * it is drawn as. A condition that comes to the same for every entry is kept once, with `*` for the entry's
 * step, so a question about this entry is asked there; one that reads the entry is answered for it here.
 */
export function entryConditions(
  ctx: EntryConditions & { path: string }, entryPath: string, item: PrefLeaf, value: unknown,
): EntryConditions & { item: PrefLeaf } {
  const { disabledAt, activeAt, hiddenAt, entryAt } = ctx;
  const every = `${ctx.path}.${PREF_ENTRY}`;
  const asked = (at: string): string => (at === entryPath || at.startsWith(`${entryPath}.`) ? every + at.slice(entryPath.length) : at);
  const own = entryAt?.(item, entryPath, value);
  const disabled = ctx.disabled === true || disabledAt?.(every) === true || own?.disabled.has(entryPath) === true;
  return {
    item: own ? own.item : item,
    disabled,
    // A field answers by `disabledAt` alone, so a disabled entry has to answer every path disabled.
    ...(disabledAt || own ? { disabledAt: (at: string) => disabled || own?.disabled.has(at) === true || disabledAt?.(asked(at)) === true } : {}),
    active: own?.active.has(entryPath) === true || activeAt?.(every) === true,
    ...(activeAt || own ? { activeAt: (at: string) => own?.active.has(at) === true || activeAt?.(asked(at)) === true } : {}),
    hidden: ctx.hidden === true || hiddenAt?.(every) === true || own?.hidden.has(entryPath) === true,
    ...(hiddenAt || own ? { hiddenAt: (at: string) => own?.hidden.has(at) === true || hiddenAt?.(asked(at)) === true } : {}),
    ...(entryAt ? { entryAt } : {}),
  };
}

/** Whether every entry of the list or map at `ctx.path` is disabled: the leaf is, or its item. */
export function entriesDisabled(ctx: EntryConditions & { path: string }): boolean {
  return ctx.disabled === true || ctx.disabledAt?.(`${ctx.path}.${PREF_ENTRY}`) === true;
}

/** Whether the entry at `index` of the list at `ctx.path` is disabled: the list is, or the item's conditions over that entry. */
export function entryDisabledAt(
  ctx: EntryConditions & { path: string }, item: PrefLeaf, entries: readonly unknown[],
): (index: number) => boolean {
  return (index) => entryConditions(ctx, `${ctx.path}.${index}`, item, entries[index]).disabled === true;
}
