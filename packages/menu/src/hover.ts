import type { Scheduler } from '@weasel-js/ui-input';
import { carryStack } from './carryStack';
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

/** A hover the diagonal allowance holds back: the row the pointer is over, or none. */
type Deferred = { level: number; index: number | null };

/** Heading from `from`, the point the deferral began, toward the near edge of the child of `level`'s panel. */
function headingIntoChild(
  panels: ReadonlyMap<number, MenuRect>, stack: MenuStack, from: Point | null, level: number, p: Point,
): boolean {
  const child = panels.get(level + 1);
  const parent = panels.get(level);
  if (!child || !parent || !from || stack.length <= level + 1) return false;
  const edge = child.x >= parent.x ? child.x : child.x + child.width;
  return inTriangle(p, from, { x: edge, y: child.y }, { x: edge, y: child.y + child.height });
}

/** `d` carried from `before`'s rows to `after`'s by key, as the stack is; null once its row or one above it is gone. */
function carryDeferred(
  before: readonly MenuEntry[], after: readonly MenuEntry[], stack: MenuStack, d: Deferred | null,
): Deferred | null {
  if (!d) return null;
  const at = carryStack(before, after, [...stack.slice(0, d.level), d.index]);
  return at.length === d.level + 1 ? { level: d.level, index: at[d.level] ?? null } : null;
}

/** What the pointer's side of a menu reads and moves. */
export interface HoverHost {
  stack(): MenuStack;
  entryAt(level: number, index: number): MenuEntry | undefined;
  set(next: MenuStack): void;
  openAt(level: number, index: number): void;
  readonly panels: ReadonlyMap<number, MenuRect>;
  readonly pending: ReturnType<typeof createPending>;
}

/** The pointer's side of one open menu: hovering a row, opening a submenu after a rest, and the diagonal allowance
 *  that holds a submenu open while the pointer heads into it. */
export function createHover(host: HoverHost) {
  const { cancel, later, kind: pendingKind } = host.pending;
  let lastPoint: Point | null = null;
  let deferred: Deferred | null = null;

  const openHovered = (level: number) => () => {
    const stack = host.stack();
    const index = stack[level];
    if (index != null && stack.length === level + 1) host.openAt(level, index);
  };

  const hoverNow = (level: number, index: number | null) => {
    cancel();
    const stack = host.stack();
    if (index === null && stack.length !== level + 1) return;
    const next = [...stack.slice(0, level), index];
    if (next.length !== stack.length || next[level] !== stack[level]) host.set(next);
    if (index === null) return;
    const e = host.entryAt(level, index);
    // Read when it fires, so a redraw that moved the row keeps it pending.
    if (e?.kind === 'submenu' && !e.disabled) later('open', openHovered(level), SUBMENU_OPEN_MS);
  };

  const hover = (level: number, row: number | null, point?: Point) => {
    const stack = host.stack();
    // A separator is over no row, as the panel's padding is.
    const e = row === null ? undefined : host.entryAt(level, row);
    const index = e !== undefined && isRow(e) ? row : null;
    const sameRow = index === stack[level];
    if (point && !sameRow && headingIntoChild(host.panels, stack, lastPoint, level, point)) {
      deferred = { level, index };
      if (pendingKind() !== 'diagonal') {
        later('diagonal', () => { if (deferred) hoverNow(deferred.level, deferred.index); }, DIAGONAL_GRACE_MS);
      }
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
    /** The entries are redrawn from `before` to `after`: a held-back hover stays on its row. */
    carry(before: readonly MenuEntry[], after: readonly MenuEntry[]) {
      deferred = carryDeferred(before, after, host.stack(), deferred);
    },
  };
}
