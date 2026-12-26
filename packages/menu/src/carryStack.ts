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

/** The color row a picker edits, or `e` itself: the row that holds the value `e` shows. */
const edited = (e: MenuEntry): MenuEntry => (e.kind === 'submenu' && e.edits) || e;

/** One occurrence of an old row redrawn as a new one; `open` when the old one was on a panel the stack had open. */
interface Pair { from: MenuEntry; to: MenuEntry; open: boolean }

/** What one redraw did to the rows of a menu: see {@link carriedRows}. */
export interface CarriedRows {
  /** Each old row still in the menu to the row drawn in its place, for what a host or the pointer keeps about a drawn
   *  row. A color row drawn as the picker that edits it pairs with that picker. */
  rows: Map<MenuEntry, MenuEntry>;
  /** The same pairing between the rows that hold values, for the held stores: a picker stands for the color row it
   *  edits, so a color row and its picker are one row. */
  values: HeldCarry;
}

/** A redraw as the stores of held values take it. */
export interface HeldCarry {
  /** Every occurrence of an old value row paired with the row it is redrawn as, an object shown twice once per place. */
  pairs: readonly (readonly [MenuEntry, MenuEntry])[];
  /** The row each old row means now, by {@link resolveRows}' rule: the row a captured entry acts on. */
  resolved: ReadonlyMap<MenuEntry, MenuEntry>;
  /** Every value row the new entries show, in every submenu, open or not. */
  shown: ReadonlySet<MenuEntry>;
}

/** The row each old row means after a redraw. One still shown anywhere is itself. One whose every occurrence was
 *  redrawn as the same row is that row. Redrawn as different rows, it is the one on a panel the stack had open, since
 *  only those were drawn; with not exactly one such, or no occurrence carried at all, it is gone and left out. */
function resolveRows(pairs: readonly Pair[], shown: ReadonlySet<MenuEntry>): Map<MenuEntry, MenuEntry> {
  const byFrom = new Map<MenuEntry, Pair[]>();
  for (const p of pairs) {
    const list = byFrom.get(p.from);
    if (list) list.push(p);
    else byFrom.set(p.from, [p]);
  }
  const out = new Map<MenuEntry, MenuEntry>();
  for (const [from, list] of byFrom) {
    if (shown.has(from)) { out.set(from, from); continue; }
    const one = (ps: readonly Pair[]) => {
      const tos = new Set(ps.map((p) => p.to));
      return tos.size === 1 ? ps[0]!.to : undefined;
    };
    const to = one(list) ?? one(list.filter((p) => p.open));
    if (to) out.set(from, to);
  }
  return out;
}

/** Each row of `before` paired with the row of `after` it is redrawn as: the first row of the same key at its level,
 *  whatever its kind, as {@link carryStack} matches them, inside a submenu that is itself carried. A row that is gone
 *  is left out. A reader that needs the row to keep its kind checks it. `stack` is the stack over `before`, which says
 *  which occurrence of a row shown in several submenus was drawn. */
export function carriedRows(before: readonly MenuEntry[], after: readonly MenuEntry[], stack: MenuStack): CarriedRows {
  const rowPairs: Pair[] = [];
  const valuePairs: Pair[] = [];
  const walk = (from: readonly MenuEntry[], to: readonly MenuEntry[], open: boolean, depth: number): void => {
    const byKey = new Map<string, MenuEntry>();
    for (const e of to) if (isRow(e) && !byKey.has(e.key)) byKey.set(e.key, e);
    from.forEach((was, i) => {
      const now = isRow(was) ? byKey.get(was.key) : undefined;
      if (!now) return;
      rowPairs.push({ from: was, to: now, open });
      valuePairs.push({ from: edited(was), to: edited(now), open });
      if (was.kind === 'submenu' && now.kind === 'submenu') {
        walk(was.entries, now.entries, open && stack[depth] === i && stack.length > depth + 1, depth + 1);
      }
    });
  };
  walk(before, after, true, 0);
  const shownRows = new Set<MenuEntry>();
  const shownValues = new Set<MenuEntry>();
  const show = (es: readonly MenuEntry[]): void => {
    for (const e of es) {
      shownRows.add(e);
      shownValues.add(edited(e));
      if (e.kind === 'submenu') show(e.entries);
    }
  };
  show(after);
  return {
    rows: resolveRows(rowPairs, shownRows),
    values: {
      pairs: valuePairs.map((p) => [p.from, p.to] as const),
      resolved: resolveRows(valuePairs, shownValues),
      shown: shownValues,
    },
  };
}
