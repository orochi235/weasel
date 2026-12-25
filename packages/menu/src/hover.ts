import type { Scheduler } from '@weasel-js/ui-input';
import { isRow, type MenuEntry } from './entries';
import type { MenuStack } from './keys';
import type { MenuRect, Point } from './placement';
import { inTriangle } from './triangle';

/** How long the pointer rests on a submenu row before its panel opens, in milliseconds. */
export const SUBMENU_OPEN_MS = 200;
/** How long a move toward an open submenu keeps it open while the pointer crosses other rows, in milliseconds. */
export const DIAGONAL_GRACE_MS = 300;

/** At most one pending timer, tagged with its kind: setting one cancels the last, and none fires once `closed`. */
export function createPending(sched: Scheduler, closed: () => boolean) {
  let stop: (() => void) | null = null;
  let kind: 'open' | 'diagonal' | null = null;
  const cancel = () => { stop?.(); stop = null; kind = null; };
  const later = (k: 'open' | 'diagonal', fn: () => void, ms: number) => {
    cancel();
    kind = k;
    stop = sched.set(() => { stop = null; kind = null; if (!closed()) fn(); }, ms);
  };
  return { cancel, later, kind: () => kind };
}

/** A hover the diagonal allowance holds back: the row the pointer is over, or none (null), at `level`. */
type Deferred = { level: number; entry: MenuEntry | null };
/** A submenu row a rest is opening, at `level`. */
type Opening = { level: number; entry: MenuEntry };

/** Heading from `from`, the point the deferral began, toward the near edge of the child of `level`'s panel: its open
 *  submenu, else a child its highlighted row hangs that is no level (a color row's picker). */
function headingIntoChild(
  panels: ReadonlyMap<number, MenuRect>, rowChildren: ReadonlyMap<number, MenuRect>, stack: MenuStack, from: Point | null,
  level: number, p: Point,
): boolean {
  const child = stack.length > level + 1 ? panels.get(level + 1) : rowChildren.get(level);
  const parent = panels.get(level);
  if (!child || !parent || !from) return false;
  const edge = child.x >= parent.x ? child.x : child.x + child.width;
  return inTriangle(p, from, { x: edge, y: child.y }, { x: edge, y: child.y + child.height });
}

const NONE: ReadonlyMap<number, MenuRect> = new Map();

const opens = (e: MenuEntry | undefined): boolean => e?.kind === 'submenu' && !e.disabled;

/** What the pointer's side of a menu reads and moves. */
export interface HoverHost {
  stack(): MenuStack;
  /** The rows shown at `level`. */
  rows(level: number): readonly MenuEntry[];
  entryAt(level: number, index: number): MenuEntry | undefined;
  set(next: MenuStack): void;
  openAt(level: number, index: number): void;
  readonly panels: ReadonlyMap<number, MenuRect>;
  /** Children hanging from a level's highlighted row that are no level of their own, by that level. */
  readonly rowChildren?: ReadonlyMap<number, MenuRect>;
  readonly pending: ReturnType<typeof createPending>;
}

/** The pointer's side of one open menu: hovering a row, opening a submenu after a rest, and the diagonal allowance
 *  that holds a submenu open while the pointer heads into it. */
export function createHover(host: HoverHost) {
  const { cancel, later, kind: pendingKind } = host.pending;
  let lastPoint: Point | null = null;
  let deferred: Deferred | null = null;
  let opening: Opening | null = null;

  /** Where `entry` is at `level` now, or -1 once it is not shown there. */
  const indexOf = (level: number, entry: MenuEntry) => (level < host.stack().length ? host.rows(level).indexOf(entry) : -1);

  /** A rest ran out: open the submenu it was for, if that row is still highlighted, at the end of the stack, and
   *  still opens. */
  const openRested = () => {
    const o = opening;
    opening = null;
    if (!o || !opens(o.entry)) return;
    const stack = host.stack();
    const index = indexOf(o.level, o.entry);
    if (index >= 0 && stack[o.level] === index && stack.length === o.level + 1) host.openAt(o.level, index);
  };

  const hoverNow = (level: number, index: number | null) => {
    cancel();
    opening = null;
    const stack = host.stack();
    if (index === null && stack.length !== level + 1) return;
    const e = index === null ? undefined : host.entryAt(level, index);
    // Armed before the highlight is published, naming its row, so a subscriber that redraws carries it as any redraw
    // does, and one that closes the menu cancels it.
    if (e && opens(e)) {
      later('open', openRested, SUBMENU_OPEN_MS);
      opening = { level, entry: e };
    }
    const next = [...stack.slice(0, level), index];
    if (next.length !== stack.length || next[level] !== stack[level]) host.set(next);
  };

  /** The held-back hover lands, on its row wherever a redraw has moved it. */
  const landDeferred = () => {
    const d = deferred;
    deferred = null;
    if (!d) return;
    if (d.entry === null) { hoverNow(d.level, null); return; }
    const index = indexOf(d.level, d.entry);
    if (index >= 0) hoverNow(d.level, index);
  };

  const hover = (level: number, row: number | null, point?: Point) => {
    const stack = host.stack();
    // A separator is over no row, as the panel's padding is.
    const e = row === null ? undefined : host.entryAt(level, row);
    const index = e !== undefined && isRow(e) ? row : null;
    const sameRow = index === stack[level];
    if (point && !sameRow && headingIntoChild(host.panels, host.rowChildren ?? NONE, stack, lastPoint, level, point)) {
      deferred = { level, entry: index === null ? null : e! };
      if (pendingKind() !== 'diagonal') later('diagonal', landDeferred, DIAGONAL_GRACE_MS);
      return;
    }
    if (point) lastPoint = point;
    if (sameRow && stack.length > level + 1) { cancel(); return; }
    if (sameRow && pendingKind() === 'open') return;
    hoverNow(level, index);
  };

  return {
    hover,
    /** The keyboard moved the menu, so where the pointer last was says nothing about where it heads. */
    forgetPoint() { lastPoint = null; },
    dropDeferred() { deferred = null; },
    /** The entries were redrawn, `carried` pairing each old row with the one it is now, and the stack already carried:
     *  a pending open and a held-back hover stay on their rows. A pending open whose row is gone, disabled or no longer
     *  a submenu is canceled, and a held-back hover whose row is gone is dropped with its timer; one over no row stays
     *  over none while its level is still open. */
    carry(carried: ReadonlyMap<MenuEntry, MenuEntry>) {
      if (opening) {
        const to = carried.get(opening.entry);
        if (to && opens(to)) opening = { level: opening.level, entry: to };
        else {
          opening = null;
          if (pendingKind() === 'open') cancel();
        }
      }
      if (deferred) {
        const to = deferred.entry === null ? null : carried.get(deferred.entry);
        const stays = to === undefined ? false : deferred.level < host.stack().length;
        if (stays) deferred = { level: deferred.level, entry: to! };
        else {
          deferred = null;
          if (pendingKind() === 'diagonal') cancel();
        }
      }
    },
  };
}
