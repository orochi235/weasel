import { isRow, type MenuEntry } from './entries';
import type { MenuStack } from './keys';

/** `stack` moved from `before` to `after` by row key: each level stays on its row where that row still exists. A
 *  row that is gone, or a submenu that no longer opens, ends the stack at the row above it. */
export function carryStack(before: readonly MenuEntry[], after: readonly MenuEntry[], stack: MenuStack): MenuStack {
  const next: (number | null)[] = [];
  let from = before;
  let to = after;
  for (let level = 0; level < stack.length; level++) {
    const at = stack[level];
    const was = at == null ? undefined : from[at];
    const index = was === undefined ? -1 : to.findIndex((e) => e.key === was.key && isRow(e));
    if (index < 0) return next.length ? next : [null];
    next.push(index);
    const now = to[index]!;
    if (level + 1 >= stack.length) break;
    if (was?.kind !== 'submenu' || now.kind !== 'submenu' || now.disabled) break;
    from = was.entries;
    to = now.entries;
    if (stack[level + 1] === null) { next.push(null); break; }
  }
  return next;
}

/** The color row a picker edits, or `e` itself. */
const edited = (e: MenuEntry): MenuEntry => (e.kind === 'submenu' && e.edits) || e;

/** Each row of `before` paired with the row of `after` it is redrawn as: the first row of the same key at its level,
 *  whatever its kind, as {@link carryStack} matches them, inside a submenu that is itself carried. A color row and the
 *  picker that edits it are one row, paired by that color row. A row that is gone is left out. A reader that needs
 *  the row to keep its kind checks it. */
export function carriedRows(
  before: readonly MenuEntry[], after: readonly MenuEntry[], into = new Map<MenuEntry, MenuEntry>(),
): Map<MenuEntry, MenuEntry> {
  const byKey = new Map<string, MenuEntry>();
  for (const e of after) if (isRow(e) && !byKey.has(e.key)) byKey.set(e.key, e);
  for (const was of before) {
    const now = isRow(was) ? byKey.get(was.key) : undefined;
    if (!now) continue;
    const from = edited(was), to = edited(now);
    if (from.kind === 'color' && to.kind === 'color') into.set(from, to);
    into.set(was, now);
    if (was.kind === 'submenu' && now.kind === 'submenu') carriedRows(was.entries, now.entries, into);
  }
  return into;
}
