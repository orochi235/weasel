import type { MenuEntry, MenuItemEntry } from '@weasel-js/menu';
import { labItemCommandId } from './labTypes';
import type { ToolbarMenuItem } from './types';

/** The id of the lab command that runs one row of a header menu contribution, by the keys leading to it. */
export const labMenuEntryCommandId = (contributionId: string, keys: readonly string[]): string =>
  `${labItemCommandId(contributionId)}/${keys.join('/')}`;

/** A header menu's entries, read with the lab's chrome context when they are a function of it. */
export function headerMenuEntries<TCtx>(
  item: ToolbarMenuItem<TCtx>,
  ctx: TCtx,
): readonly MenuEntry[] {
  return typeof item.entries === 'function' ? item.entries(ctx) : item.entries;
}

/** A row of a header menu that runs something, with the keys leading to it through its submenus. */
export interface HeaderMenuRow {
  keys: readonly string[];
  entry: MenuItemEntry;
}

/** Every row of `entries` that runs something, its submenus' included. A row editing a value in place has no
 *  command to run, so it is not among them. */
export function headerMenuRows(
  entries: readonly MenuEntry[],
  keys: readonly string[] = [],
): HeaderMenuRow[] {
  return entries.flatMap((e): HeaderMenuRow[] => {
    if (e.kind === 'item') return [{ keys: [...keys, e.key], entry: e }];
    if (e.kind === 'submenu') return headerMenuRows(e.entries, [...keys, e.key]);
    return [];
  });
}
