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
