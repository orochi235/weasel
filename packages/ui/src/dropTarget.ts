import { dropBand } from '@weasel-js/ui-input';

/** Where a drop lands: among `parentId`'s children (`null` is the top level), at `index` counted before the drag
 *  removes anything. */
export interface TreeDropTarget {
  parentId: string | null;
  index: number;
}

/** One visible row, in display order, as {@link resolveDrop} reads it. */
export interface DropRow {
  id: string;
  parentId: string | null;
  /** 1 at the top level. */
  level: number;
  /** Position among its parent's children. */
  index: number;
  /** Can hold children, so a drop into it is possible. */
  branch: boolean;
  /** Its children are the rows that follow it. */
  expanded: boolean;
  childCount: number;
  top: number;
  height: number;
}

/** Which row draws the drop indicator, and where on it. */
export interface DropMark {
  id: string;
  where: 'before' | 'after' | 'into';
}

/** Whether two marks draw the same. */
export const sameMark = (a: DropMark | null, b: DropMark | null): boolean => a?.id === b?.id && a?.where === b?.where;

export interface ResolvedDrop {
  target: TreeDropTarget;
  mark: DropMark | null;
}

/** Client x of level 1, and the width of one level, for reading depth off the pointer. */
export interface DropIndent {
  originX: number;
  indent: number;
}

/**
 * Where a pointer over `rows` would drop. A leaf splits at its midpoint; a branch keeps its middle half for a drop
 * into it. Below the last row of a subtree, an `indent` of positive width lets the pointer's x choose how many
 * levels to climb out; without one the drop stays at the row's own level, which is all a flat list needs.
 */
export function resolveDrop(
  rows: readonly DropRow[],
  p: { x: number; y: number },
  indent?: DropIndent,
): ResolvedDrop {
  if (rows.length === 0) return { target: { parentId: null, index: 0 }, mark: null };
  const i = rows.findIndex((r) => p.y < r.top + r.height);
  if (i === -1) return gapAfter(rows, rows.length - 1, p.x, indent);
  const r = rows[i]!;
  // A gap below a subtree's last row reads as that row's lower half, so the pointer's x still picks the depth.
  if (p.y < r.top) return i > 0 && rows[i - 1]!.level > r.level ? gapAfter(rows, i - 1, p.x, indent) : before(r);
  const where = dropBand((p.y - r.top) / r.height, r.branch ? 0.25 : 0.5);
  if (where === 'before') return before(r);
  if (where === 'after') return gapAfter(rows, i, p.x, indent);
  return { target: { parentId: r.id, index: r.childCount }, mark: { id: r.id, where: 'into' } };
}

function before(r: DropRow): ResolvedDrop {
  return { target: { parentId: r.parentId, index: r.index }, mark: { id: r.id, where: 'before' } };
}

function gapAfter(rows: readonly DropRow[], i: number, x: number, indent: DropIndent | undefined): ResolvedDrop {
  const r = rows[i]!;
  const next = rows[i + 1];
  if (r.expanded && r.childCount > 0 && next) return before(next);
  const floor = next ? next.level : 1;
  let level = r.level;
  if (indent && indent.indent > 0 && floor < r.level) {
    const want = Math.floor((x - indent.originX) / indent.indent) + 1;
    level = Math.max(floor, Math.min(r.level, want));
  }
  const byId = new Map(rows.map((row) => [row.id, row]));
  let at = r;
  while (at.level > level && at.parentId !== null) {
    const up = byId.get(at.parentId);
    if (!up) break;
    at = up;
  }
  return { target: { parentId: at.parentId, index: at.index + 1 }, mark: { id: at.id, where: 'after' } };
}
