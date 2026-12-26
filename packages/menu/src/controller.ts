import { createEmitter } from '@weasel-js/registry';
import { createNumberValues } from './numberValues';
import { createHeldValues } from './heldValues';
import { entriesAt, isChoosable, isRow, type MenuColorEntry, type MenuEntry, type MenuNumberEntry, type MenuTextEntry } from './entries';
import { firstRow, type KeyEffect, type MenuStack } from './keys';
import { EMPTY_TYPEAHEAD, timerScheduler, type Scheduler, type TypeaheadBuffer } from '@weasel-js/ui-input';
import { planKey } from './keyPlan';
import { carriedRows, carryStack } from './carryStack';
import type { MenuDirection, Point, MenuRect } from './placement';
import { createHover, createPending } from './hover';

export { TYPEAHEAD_RESET_MS } from '@weasel-js/ui-input';
export { timerScheduler, type Scheduler };
export { SUBMENU_OPEN_MS, DIAGONAL_GRACE_MS } from './hover';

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
  /** Enter or Space on an enabled value row of `level` (a color row only with a `set`), with no typeahead search
   *  taking the key: open its field or picker. */
  onEdit?(level: number, index: number): void;
  /** The entries are being redrawn, heard before any subscriber: `carried` maps each old row still in the menu to the
   *  row drawn in its place, as {@link MenuController.setEntries} pairs them, submenus' rows included. What a host keeps
   *  about a row moves through it; a row it does not name is gone. An entry object shown in several places maps to
   *  itself while it is still shown anywhere; redrawn as different rows, to the one in the submenus that were open,
   *  and to none when that is not exactly one. */
  onCarry?(carried: ReadonlyMap<MenuEntry, MenuEntry>): void;
  /** Clock and timer, injected so tests and headless hosts control time. */
  scheduler?: Scheduler;
}

/** One open menu's behavior, independent of what draws it. */
export interface MenuController {
  stack(): MenuStack;
  entriesAt(level: number): readonly MenuEntry[];
  /** Returns whether the key was the menu's. `dir` is the inline direction the menu is laid out in. A `repeat` (a
   *  held key's auto-repeat) of Enter or Space is the menu's and does nothing, so a held Enter that opened the menu
   *  or chose a row does not go on to choose, open, or edit another; a Space in a running typeahead search is still
   *  text, and every other key repeats as pressed. */
  key(key: string, dir?: MenuDirection, repeat?: boolean): boolean;
  /** The pointer is over row `index` of `level`, or over none of its rows. */
  hover(level: number, index: number | null, point?: Point): void;
  press(level: number, index: number): void;
  /** Close every panel past `level`, keeping `level`'s highlight: what a host does when the row a submenu hangs
   *  from is scrolled out of sight. */
  collapse(level: number): void;
  /** Where `level`'s panel is, for the diagonal allowance. */
  setPanel(level: number, rect: MenuRect): void;
  /** Where a child hanging from `level`'s highlighted row is that is not a level of the menu (a color row's picker), or
   *  null once it goes: the diagonal allowance holds it open while the pointer heads into it, as it does a submenu.
   *  It stands through a redraw that keeps its row as the same kind, and goes when that row's highlight moves, a redraw
   *  removes it or draws it as another kind, or its level closes. */
  setRowChild?(level: number, rect: MenuRect | null): void;
  /** What a number row holds now: the last value set while the menu is open, else the one it opened with. */
  numberValue(e: MenuNumberEntry): number | undefined;
  /** Write a number row, held within its bounds. The menu stays open; subscribers hear it. */
  setNumber(e: MenuNumberEntry, value: number): void;
  /** Leave a number row that has a `clear` with no value. The menu stays open; subscribers hear it. False when the row
   *  takes no write, being disabled, without a `clear`, or the menu closed. */
  clearNumber(e: MenuNumberEntry): boolean;
  /** Move a number row by a spin-button key: an arrow, Page Up or Down, Home or End. False for any other key, and
   *  when the row takes no write, being disabled or the menu closed. */
  spin(e: MenuNumberEntry, key: string): boolean;
  /** What a text row holds now: the last value set while the menu is open, else the one it opened with. */
  textValue(e: MenuTextEntry): string | undefined;
  /** Write a text row, cut to its `maxLength`. The menu stays open; subscribers hear it. */
  setText(e: MenuTextEntry, value: string): void;
  /** What a color row holds now: the last value set while the menu is open, else the one it opened with. */
  colorValue(e: MenuColorEntry): string | undefined;
  /** Write a color row that has a `set`. The menu stays open; subscribers hear it. */
  setColor(e: MenuColorEntry, value: string): void;
  /** Redraw the open menu with new entries. The highlight and open submenus stay on their rows, matched by `key`;
   *  where a row is gone, the level above keeps its row and anything under it closes. A value row keeps what was set
   *  while the menu is open, unless the redrawn row brings a value other than the one it opened with. Subscribers
   *  hear it. */
  setEntries(entries: readonly MenuEntry[]): void;
  subscribe(fn: () => void): () => void;
  dispose(): void;
}

/** The first level where `a` and `b` stand on different rows, or the shorter one's length. */
function firstChange(a: MenuStack, b: MenuStack): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return n;
}

/** The row highlighted at `level` of `stack`, if any. */
function rowAt(root: readonly MenuEntry[], stack: MenuStack, level: number): MenuEntry | undefined {
  const at = stack[level];
  return at == null ? undefined : entriesAt(root, stack, level)[at];
}

/** A redraw moved `before` to `after`. A row child hangs from its level's highlighted row as that row's kind draws it
 *  (a color row's picker): it goes with a row that is gone, and with one redrawn as another kind. */
function pruneRowChildren(
  rowChildren: Map<number, MenuRect>,
  before: { root: readonly MenuEntry[]; stack: MenuStack }, after: { root: readonly MenuEntry[]; stack: MenuStack },
): void {
  for (const level of [...rowChildren.keys()]) {
    const was = rowAt(before.root, before.stack, level), now = rowAt(after.root, after.stack, level);
    if (!was || !now || was.kind !== now.kind) rowChildren.delete(level);
  }
}

/** Choosing row `index` of `level`: an enabled item runs, closing the menu first unless it keeps it open. */
function createChoose(menu: {
  stack(): MenuStack; root(): readonly MenuEntry[]; set(next: MenuStack): void; notify(): void; finish(): void;
  /** Neither closed nor closing. */
  open(): boolean;
}): (level: number, index: number) => void {
  return (level, index) => {
    const stack = menu.stack();
    let e = entriesAt(menu.root(), stack, level)[index];
    if (e?.kind !== 'item' || e.disabled) return;
    if (e.keepOpen && (stack[level] !== index || stack.length !== level + 1)) {
      // Highlighted, so a pointer press leaves the keyboard on the row it ran. A subscriber hearing that may close,
      // disable or redraw the menu: the row runs only if the menu is open and its level still highlights it, by key
      // as a redraw matches rows, as an enabled item, and it is the entry drawn now whose action runs.
      menu.set([...stack.slice(0, level), index]);
      const now = menu.open() ? rowAt(menu.root(), menu.stack(), level) : undefined;
      if (now?.kind !== 'item' || now.key !== e.key || now.disabled) return;
      e = now;
    }
    if (e.keepOpen) {
      e.run();
      menu.notify();
      return;
    }
    menu.finish();
    e.run();
  };
}

/** Carry out what a key asks beyond moving the highlight. */
function applyKeyEffect(effect: KeyEffect, opts: MenuControllerOptions, on: {
  choose(level: number, index: number): void; finish(): void;
  entryAt(level: number, index: number): MenuEntry | undefined; spin(e: MenuNumberEntry, key: string): boolean;
  clear(e: MenuNumberEntry): boolean;
}): void {
  if (effect.kind === 'choose') on.choose(effect.level, effect.index);
  else if (effect.kind === 'close') on.finish();
  else if (effect.kind === 'edge') opts.onEdge?.(effect.dir);
  else if (effect.kind === 'edit') opts.onEdit?.(effect.level, effect.index);
  else if (effect.kind === 'step') {
    const e = on.entryAt(effect.level, effect.index);
    if (e?.kind === 'number') on.spin(e, effect.dir > 0 ? 'ArrowUp' : 'ArrowDown');
  } else if (effect.kind === 'clear') {
    const e = on.entryAt(effect.level, effect.index);
    if (e?.kind === 'number') on.clear(e);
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
  /** Children hanging from a level's highlighted row that are no level of their own, by that level. */
  const rowChildren = new Map<number, MenuRect>();
  let typed: TypeaheadBuffer = EMPTY_TYPEAHEAD;
  let closed = false;
  /** In `beforeClose`: value rows still take writes, but nothing that moves, chooses or closes the menu again. */
  let closing = false;
  const notify = () => listeners.emit();
  const { carry: carryNumbers, ...numbers } = createNumberValues(notify, () => closed);
  const { carry: carryHeld, ...held } = createHeldValues(notify, () => closed);
  /** `changed` is the first level whose row changed: every panel past it hangs from a row it no longer shows, and a
   *  search typed into the old top level is not one in the new. */
  const move = (next: MenuStack, changed = firstChange(stack, next)) => {
    if (next.length !== stack.length || changed < next.length - 1) typed = EMPTY_TYPEAHEAD;
    stack = next;
    for (const level of [...panels.keys()]) if (level >= next.length || level > changed) panels.delete(level);
    for (const level of [...rowChildren.keys()]) if (level >= next.length || level >= changed) rowChildren.delete(level);
  };
  const set = (next: MenuStack) => { move(next); notify(); };
  const pending = createPending(sched, () => closed);
  const { cancel } = pending;
  const entryAt = (level: number, index: number) => entriesAt(root, stack, level)[index];
  const finish = () => {
    if (closing || closed) return;
    closing = true;
    try { opts.beforeClose?.(); } finally { closing = false; }
    closed = true; cancel(); onClose();
  };
  const choose = createChoose({
    stack: () => stack, root: () => root, set, notify, finish, open: () => !closed && !closing,
  });

  const openAt = (level: number, index: number) => {
    const e = entryAt(level, index);
    const base = [...stack.slice(0, level), index];
    set(e?.kind === 'submenu' && !e.disabled ? [...base, null] : base);
  };
  const pointer = createHover({ stack: () => stack, rows: (level) => entriesAt(root, stack, level), entryAt, set, openAt, panels, rowChildren, pending });

  return {
    stack: () => stack,
    entriesAt: (level) => entriesAt(root, stack, level),
    key(key, dir, repeat = false) {
      if (closed || closing) return false;
      const plan = planKey(root, stack, typed, key, sched.now(), dir, repeat);
      if (!plan) return false;
      // A key that moves nothing leaves a pending submenu open, and the pointer's diagonal, as they were.
      if (plan.stack !== stack || plan.effect.kind !== 'none') cancel();
      typed = plan.typed;
      if (plan.stack !== stack) {
        pointer.forgetPoint();
        set(plan.stack);
      }
      applyKeyEffect(plan.effect, opts, { choose, finish, entryAt, spin: numbers.spin, clear: numbers.clearNumber });
      return true;
    },
    hover(level, row, point) {
      if (closed || closing || level >= stack.length) return;
      pointer.hover(level, row, point);
    },
    press(level, index) {
      const e = level < stack.length ? entryAt(level, index) : undefined;
      if (closed || closing || e === undefined || !isRow(e)) return;
      // Any press ends pending pointer work, a held-back hover's switch to a sibling included.
      cancel();
      // A row a click does not act on keeps the highlight and the open child where they are.
      if (!isChoosable(e)) return;
      if (stack[level] === index && stack.length > level + 1) return;
      if (e.kind === 'item') choose(level, index);
      else openAt(level, index);
    },
    collapse(level) {
      if (closed || closing || level < 0 || level >= stack.length - 1) return;
      cancel();
      pointer.dropDeferred();
      set(stack.slice(0, level + 1));
    },
    setPanel(level, rect) { panels.set(level, rect); },
    setRowChild(level, rect) {
      if (rect && level < stack.length && stack[level] != null) rowChildren.set(level, rect);
      else rowChildren.delete(level);
    },
    setEntries(entries) {
      if (closed) return;
      const { rows: moved, values } = carriedRows(root, entries, stack);
      carryNumbers(values);
      carryHeld(values);
      const next = carryStack(root, entries, stack);
      const was = { root, stack };
      root = entries;
      // A search found the highlighted row of the top level: once that row is gone, so is the search.
      const top = stack.length - 1;
      const lost = stack[top] != null && next.length === stack.length && next[top] == null;
      // Carried rows are the rows they were, so their panels stand until the renderer places them again.
      move(next, next.length);
      if (lost) typed = EMPTY_TYPEAHEAD;
      pruneRowChildren(rowChildren, was, { root, stack: next });
      pointer.carry(moved);
      opts.onCarry?.(moved);
      notify();
    },
    ...numbers,
    ...held,
    subscribe: (fn) => listeners.subscribe(fn),
    dispose() {
      closed = true;
      cancel();
      listeners = createEmitter();
    },
  };
}
