import type { MenuEntry, MenuItemEntry } from '@weasel-js/menu';
import { commandIdPart, labItemCommandId } from './labTypes';
import type { ToolbarMenuItem } from './types';

/** The id of the lab command that runs one row of a header menu contribution, by the keys leading to it. Each key
 *  is escaped, so a row keyed `export/png` and a row `png` in a submenu `export` get ids of their own. */
export const labMenuEntryCommandId = (contributionId: string, keys: readonly string[]): string =>
  `${labItemCommandId(contributionId)}/${keys.map(commandIdPart).join('/')}`;

/** A header menu's entries, read with the lab's chrome context when they are a function of it. */
export function headerMenuEntries<TCtx>(
  item: ToolbarMenuItem<TCtx>,
  ctx: TCtx,
): readonly MenuEntry[] {
  return typeof item.entries === 'function' ? item.entries(ctx) : item.entries;
}

/** Whether something can be chosen, and if not, why. */
interface Availability {
  disabled: boolean;
  /** Absent while it can be, and for a disabled one that gives no reason. */
  disabledReason?: string;
}

/** A row of a header menu that runs something, with the keys leading to it through its submenus. */
export interface HeaderMenuRow {
  keys: readonly string[];
  entry: MenuItemEntry;
  /** Whether the row can be run from the header: false when the row, a submenu holding it, or the menu itself is
   *  disabled. */
  disabled: boolean;
  /** Why it cannot be, from the outermost of those that is disabled, since that is what stops the user first.
   *  Absent when that one gives no reason. */
  disabledReason?: string;
}

const ENABLED: Availability = { disabled: false };

/** What `inherited` leaves of `own`: an ancestor that is disabled holds, reason and all, over whatever is below it. */
const within = (inherited: Availability, own: Partial<Availability>): Availability => {
  if (inherited.disabled || !own.disabled) return inherited;
  return own.disabledReason === undefined
    ? { disabled: true }
    : { disabled: true, disabledReason: own.disabledReason };
};

/** Every row of the header menu `item` that runs something, its submenus' included, each with whether it can run
 *  as the header offers it: a row in a disabled menu or submenu is listed, and disabled. A row editing a value in
 *  place has no command to run, so it is not among them. */
export function headerMenuRows<TCtx>(item: ToolbarMenuItem<TCtx>, ctx: TCtx): HeaderMenuRow[] {
  return rowsOf(headerMenuEntries(item, ctx), [], within(ENABLED, item));
}

function rowsOf(
  entries: readonly MenuEntry[],
  keys: readonly string[],
  inherited: Availability,
): HeaderMenuRow[] {
  return entries.flatMap((e): HeaderMenuRow[] => {
    if (e.kind === 'item') return [{ keys: [...keys, e.key], entry: e, ...within(inherited, e) }];
    if (e.kind === 'submenu') return rowsOf(e.entries, [...keys, e.key], within(inherited, e));
    return [];
  });
}
