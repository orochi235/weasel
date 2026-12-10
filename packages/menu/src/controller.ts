import { createEmitter } from '@weasel-js/registry';
import { createNumberValues } from './numberValues';
import { createHeldValues } from './heldValues';
import { entriesAt, isRow, type MenuColorEntry, type MenuEntry, type MenuNumberEntry, type MenuTextEntry } from './entries';
import { firstRow, type KeyEffect, type MenuStack } from './keys';
import { EMPTY_TYPEAHEAD, timerScheduler, type Scheduler, type TypeaheadBuffer } from '@weasel-js/ui-input';
import { planKey } from './keyPlan';
import { carryStack } from './carryStack';
import type { MenuDirection, Point, MenuRect } from './placement';
import { inTriangle } from './triangle';

export { TYPEAHEAD_RESET_MS } from '@weasel-js/ui-input';
export { timerScheduler, type Scheduler };
/** How long the pointer rests on a submenu row before its panel opens, in milliseconds. */
export const SUBMENU_OPEN_MS = 200;
/** How long a move toward an open submenu keeps it open while the pointer crosses other rows, in milliseconds. */
export const DIAGONAL_GRACE_MS = 300;

/** What {@link createMenuController} needs: the entries, how to close, and optionally a clock. */
export interface MenuControllerOptions {
  entries: readonly MenuEntry[];
  /** Highlight the first row at open, as a keyboard open does. */
  highlightFirst?: boolean;
  /** The menu is done: an item was chosen, or it was dismissed. */
  onClose(): void;
  /** The menu is about to close, before the chosen item runs, while value rows still take a write: where a host
   *  commits what is typed into its fields. */
  beforeClose?(): void;
  /** An arrow key ran off the menu: back from the first level (-1), or forward from a row with no submenu (1). */
  onEdge?(dir: -1 | 1): void;
  /** Enter or Space on an enabled value row of `level`, with no typeahead search taking the key: open its field or
   *  picker. */
  onEdit?(level: number, index: number): void;
  /** Clock and timer, injected so tests and headless hosts control time. */
  scheduler?: Scheduler;
}

/** One open menu's behavior, independent of what draws it. */
export interface MenuController {
  stack(): MenuStack;
  entriesAt(level: number): readonly MenuEntry[];
  /** Returns whether the key was the menu's. `dir` is the inline direction the menu is laid out in. */
  key(key: string, dir?: MenuDirection): boolean;
  /** The pointer is over row `index` of `level`, or over none of its rows. */
  hover(level: number, index: number | null, point?: Point): void;
  press(level: number, index: number): void;
  /** Close every panel past `level`, keeping `level`'s highlight: what a host does when the row a submenu hangs
   *  from is scrolled out of sight. */
  collapse(level: number): void;
  /** Where `level`'s panel is, for the diagonal allowance. */
  setPanel(level: number, rect: MenuRect): void;
  /** What a number row holds now: the last value set while the menu is open, else the one it opened with. */
  numberValue(e: MenuNumberEntry): number | undefined;
  /** Write a number row, held within its bounds. The menu stays open; subscribers hear it. */
  setNumber(e: MenuNumberEntry, value: number): void;
  /** Move a number row by a spin-button key: an arrow, Page Up or Down, Home or End. False for any other key. */
  spin(e: MenuNumberEntry, key: string): boolean;
  /** What a text row holds now: the last value set while the menu is open, else the one it opened with. */
  textValue(e: MenuTextEntry): string | undefined;
  /** Write a text row. The menu stays open; subscribers hear it. */
  setText(e: MenuTextEntry, value: string): void;
  /** What a color row holds now: the last value set while the menu is open, else the one it opened with. */
  colorValue(e: MenuColorEntry): string | undefined;
  /** Write a color row that has a `set`. The menu stays open; subscribers hear it. */
  setColor(e: MenuColorEntry, value: string): void;
  /** Redraw the open menu with new entries. The highlight and open submenus stay on their rows, matched by `key`;
   *  where a row is gone, the level above keeps its row and anything under it closes. Subscribers hear it. */
  setEntries(entries: readonly MenuEntry[]): void;
  subscribe(fn: () => void): () => void;
  dispose(): void;
}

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

/** The first level where `a` and `b` stand on different rows, or the shorter one's length. */
function firstChange(a: MenuStack, b: MenuStack): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return n;
}

/** At most one pending timer, tagged with its kind: setting one cancels the last, and none fires once `closed`. */
function createPending(sched: Scheduler, closed: () => boolean) {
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

/** Carry out what a key asks beyond moving the highlight. */
function applyKeyEffect(effect: KeyEffect, opts: MenuControllerOptions, on: {
  choose(level: number, index: number): void; finish(): void;
  entryAt(level: number, index: number): MenuEntry | undefined; spin(e: MenuNumberEntry, key: string): boolean;
}): void {
  if (effect.kind === 'choose') on.choose(effect.level, effect.index);
  else if (effect.kind === 'close') on.finish();
  else if (effect.kind === 'edge') opts.onEdge?.(effect.dir);
  else if (effect.kind === 'edit') opts.onEdit?.(effect.level, effect.index);
  else if (effect.kind === 'step') {
    const e = on.entryAt(effect.level, effect.index);
    if (e?.kind === 'number') on.spin(e, effect.dir > 0 ? 'ArrowUp' : 'ArrowDown');
  }
}

/** Creates the controller that runs one open menu: highlight, keys, submenus and typeahead. */
export function createMenuController(opts: MenuControllerOptions): MenuController {
  const { onClose } = opts;
  let root = opts.entries;
  const sched = opts.scheduler ?? timerScheduler;
  let stack: MenuStack = [opts.highlightFirst ? firstRow(root) : null];
  let listeners = createEmitter();
  const panels = new Map<number, MenuRect>();
  let lastPoint: Point | null = null;
  let deferred: { level: number; index: number | null } | null = null;
  let typed: TypeaheadBuffer = EMPTY_TYPEAHEAD;
  let closed = false;
  const notify = () => listeners.emit();
  const numbers = createNumberValues(notify, () => closed);
  /** `changed` is the first level whose row changed: every panel past it hangs from a row it no longer shows, and a
   *  search typed into the old top level is not one in the new. */
  const set = (next: MenuStack, changed = firstChange(stack, next)) => {
    if (next.length !== stack.length || changed < next.length - 1) typed = EMPTY_TYPEAHEAD;
    stack = next;
    for (const level of [...panels.keys()]) if (level >= next.length || level > changed) panels.delete(level);
    notify();
  };
  const { cancel, later, kind: pendingKind } = createPending(sched, () => closed);
  const entryAt = (level: number, index: number) => entriesAt(root, stack, level)[index];
  const isRowAt = (level: number, index: number) => {
    const e = entryAt(level, index);
    return e !== undefined && isRow(e);
  };
  const finish = () => { opts.beforeClose?.(); closed = true; cancel(); onClose(); };
  const choose = (level: number, index: number) => {
    const e = entryAt(level, index);
    if (e?.kind !== 'item' || e.disabled) return;
    if (e.keepOpen) {
      // Highlighted, so a pointer press leaves the keyboard on the row it ran.
      if (stack[level] !== index || stack.length !== level + 1) set([...stack.slice(0, level), index]);
      e.run();
      notify();
      return;
    }
    finish();
    e.run();
  };

  const openAt = (level: number, index: number) => {
    const e = entryAt(level, index);
    const base = [...stack.slice(0, level), index];
    set(e?.kind === 'submenu' && !e.disabled ? [...base, null] : base);
  };

  const hoverNow = (level: number, index: number | null) => {
    cancel();
    if (index === null && stack.length !== level + 1) return;
    const next = [...stack.slice(0, level), index];
    if (next.length !== stack.length || next[level] !== stack[level]) set(next);
    if (index === null) return;
    const e = entryAt(level, index);
    if (e?.kind === 'submenu' && !e.disabled) later('open', () => openAt(level, index), SUBMENU_OPEN_MS);
  };

  return {
    stack: () => stack,
    entriesAt: (level) => entriesAt(root, stack, level),
    key(key, dir) {
      if (closed) return false;
      const plan = planKey(root, stack, typed, key, sched.now(), dir);
      if (!plan) return false;
      // A key that moves nothing leaves a pending submenu open, and the pointer's diagonal, as they were.
      if (plan.stack !== stack || plan.effect.kind !== 'none') cancel();
      typed = plan.typed;
      if (plan.stack !== stack) {
        // The pointer's last point says nothing about where it heads next once the keyboard has moved the menu.
        lastPoint = null;
        set(plan.stack);
      }
      applyKeyEffect(plan.effect, opts, { choose, finish, entryAt, spin: numbers.spin });
      return true;
    },
    hover(level, row, point) {
      if (closed || level >= stack.length) return;
      // A separator is over no row, as the panel's padding is.
      const index = row !== null && isRowAt(level, row) ? row : null;
      const sameRow = index === stack[level];
      if (point && !sameRow && headingIntoChild(panels, stack, lastPoint, level, point)) {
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
    },
    press(level, index) {
      if (closed || level >= stack.length || !isRowAt(level, index)) return;
      if (stack[level] === index && stack.length > level + 1) return;
      cancel();
      if (entryAt(level, index)?.kind === 'item') choose(level, index);
      else openAt(level, index);
    },
    collapse(level) {
      if (closed || level < 0 || level >= stack.length - 1) return;
      cancel();
      deferred = null;
      set(stack.slice(0, level + 1));
    },
    setPanel(level, rect) { panels.set(level, rect); },
    setEntries(entries) {
      if (closed) return;
      cancel();
      deferred = null;
      const next = carryStack(root, entries, stack);
      root = entries;
      // Carried rows are the rows they were, so their panels stand until the renderer places them again.
      set(next, next.length);
    },
    ...numbers,
    ...createHeldValues(notify, () => closed),
    subscribe: (fn) => listeners.subscribe(fn),
    dispose() {
      closed = true;
      cancel();
      listeners = createEmitter();
    },
  };
}
