import { ownMatches } from '@weasel-js/gestures';
import { gridColumn, gridLayout, rovingGridTarget, rovingKey, wholeColumns, type ColumnSpan, type LastRow } from '@weasel-js/ui-input';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from 'react';
import { activeNear } from './focusNear';
import { isRendered } from './isRendered';

/** Which arrow keys walk the items. `'both'` answers to all four, the way a
 *  radio group does; a one-axis toolbar leaves the cross-axis arrows to the
 *  page. Matches `aria-orientation` for the one-axis values. */
export type RovingOrientation = 'horizontal' | 'vertical' | 'both';

/** The inline direction the items are laid out in. Under `'rtl'` Left and Right swap. */
export type RovingDirection = 'ltr' | 'rtl';

/** What arrow keys do at an item held `aria-disabled`: land on it, so focus shows its reason, or pass over it. A
 *  natively `disabled` item takes no focus either way. */
export type RovingDisabled = 'skip' | 'stop';

/** Options for {@link useRovingTabIndex}. */
export type UseRovingTabIndexOptions = {
  /** Selects the items inside the container, in DOM order. Items belonging to
   *  a nested roving container are its own, not this one's. Defaults to
   *  `'button, [role="button"]'`. */
  itemSelector?: string;
  /** Defaults to `'both'`. Ignored when `columns` is set. */
  orientation?: RovingOrientation;
  /** Lays the items out as a grid this many across: Left and Right step through them in reading
   *  order, and Up and Down move a row, keeping the column, by ui-input's `rovingGridTarget`. */
  columns?: number;
  /** With `columns`, where a last row shorter than `columns` sits, so Up and Down land on the item
   *  drawn under this one. Default `'start'`. See {@link tiling}. */
  lastRow?: LastRow;
  /** With `columns`, the elements whose items each start on a row of their own — a toolbar whose
   *  groups are each a grid. Items under none of them count as one group. */
  groupSelector?: string;
  /** Overrides the direction read from the container's computed `direction` at each keypress. */
  dir?: RovingDirection;
  /** Whether focus lands on an `aria-disabled` item or passes over it. Default `'stop'`, since the kit holds a control
   *  that way only to keep it reachable for its reason. */
  disabled?: RovingDisabled;
  /** The item that holds the tab stop while focus is outside the container —
   *  a radiogroup-style bar passes its selected index so Tab lands on the
   *  current value. Omitted, the stop stays on whichever item last had focus,
   *  starting at the first enabled one. */
  tabStopIndex?: number;
  /** Called with the destination index as arrow/Home/End navigation moves,
   *  before focus does. This is where a selection-follows-focus bar commits
   *  the value. */
  onNavigate?: (index: number) => void;
  /** Space/Enter on the item at `index`, with the keypress for its modifiers. When omitted the keypress is left
   *  alone, which on a native `<button>` produces an ordinary click. */
  onAction?: (index: number, event: ReactKeyboardEvent) => void;
};

/** What {@link useRovingTabIndex} returns. Attach both to the container. */
export type RovingTabIndex<T extends HTMLElement = HTMLDivElement> = {
  rootRef: RefObject<T | null>;
  /** `dir`, given, is the way the items run across the screen, ahead of the `dir` option and the computed direction:
   *  a row laid along a curve passes its run's. */
  onKeyDown: (e: ReactKeyboardEvent<T>, dir?: RovingDirection) => void;
};

const DEFAULT_ITEMS = 'button, [role="button"]';
const ROOT_ATTR = 'data-wzl-roving';

function isEnabled(el: HTMLElement): boolean {
  return !el.matches(':disabled') && el.getAttribute('aria-disabled') !== 'true';
}

/** Whether focus can land on `el`, an item of `root`, under `disabled`: never on one hidden, inert, or not drawn. */
function canStop(el: HTMLElement, disabled: RovingDisabled, root: HTMLElement | null): boolean {
  const allowed = disabled === 'stop' ? !el.matches(':disabled') : isEnabled(el);
  // An undrawn container takes no Tab whichever item holds its stop, so whether it is drawn is left unread.
  return allowed && el.closest('[hidden], [inert]') === null && isRendered(el, root);
}

/** The inline direction `el` lays its children out in, from its computed `direction`. */
export function inlineDirection(el: Element): RovingDirection {
  return getComputedStyle(el).direction === 'rtl' ? 'rtl' : 'ltr';
}

const isStop = (enabled: boolean) => enabled;

/** Where `key` takes focus from `current`, or null if it does not move it.
 *  Arrows skip disabled items and wrap; Home and End go to the first and last
 *  enabled item. Under `'rtl'` Left steps forward and Right back. */
export function rovingTarget(
  current: number,
  pressed: string,
  enabled: readonly boolean[],
  orientation: RovingOrientation = 'both',
  dir: RovingDirection = 'ltr',
): number | null {
  const step = rovingKey(enabled, current, pressed, { canStop: isStop, orientation, dir });
  return step.handled ? step.at : null;
}

/** The children of `group` that take a cell of its grid: not hidden, and not taken out of its flow. */
function gridCells(group: Element): Element[] {
  const view = group.ownerDocument.defaultView;
  return Array.from(group.children).filter((c) => {
    if ((c as HTMLElement).hidden) return false;
    const style = view?.getComputedStyle(c);
    return !style || (style.display !== 'none' && style.position !== 'absolute' && style.position !== 'fixed');
  });
}

/** `items` split into rows `across` long, as a grid lays them out, a new row starting wherever the group changes.
 *  In a group, each item sits in the cell of the group's child holding it, so a child holding no item (a slot) keeps
 *  its cell, as `-1`. */
function gridRows(items: readonly HTMLElement[], across: number, groupSelector?: string): number[][] {
  const columns = wholeColumns(across);
  const rows: number[][] = [];
  let group: Element | null | undefined;
  let cells: Element[] = [];
  let next = 0;
  const put = (entry: number, fresh: boolean) => {
    const row = rows[rows.length - 1];
    if (!row || fresh || row.length >= columns) rows.push([entry]);
    else row.push(entry);
  };
  for (const [i, el] of items.entries()) {
    const g = groupSelector ? el.closest(groupSelector) : null;
    let fresh = g !== group;
    if (fresh) {
      group = g;
      cells = g ? gridCells(g) : [];
      next = 0;
    }
    const cell = cells.findIndex((c) => c.contains(el));
    for (; next < cell; next++, fresh = false) put(-1, fresh);
    put(i, fresh);
    next = Math.max(next, cell) + 1;
  }
  return rows;
}

/** The column a run of Up and Down presses in a grid started from, and what it holds for: the item the last of them
 *  landed on, and the items and layout it was read in. */
interface HeldColumn {
  span: ColumnSpan;
  at: HTMLElement;
  items: readonly HTMLElement[];
  columns: number;
  lastRow: LastRow | undefined;
  groupSelector: string | undefined;
}

/** Whether `held` still answers for a press on `at` among `items`, laid out as given. */
function holds(held: HeldColumn | null, at: HTMLElement, items: readonly HTMLElement[], columns: number, lastRow: LastRow | undefined, groupSelector: string | undefined): held is HeldColumn {
  return held !== null && held.at === at && held.columns === columns && held.lastRow === lastRow && held.groupSelector === groupSelector
    && held.items.length === items.length && held.items.every((el, i) => el === items[i]);
}

/** Keeps `root`'s tab stop on the focused item, and placed again as its children change; returns the teardown.
 *  `arrived` hears each item focus lands on, and null as it leaves the container. */
function listen(
  root: HTMLElement,
  items: () => HTMLElement[],
  place: (focused: HTMLElement | null) => void,
  focusedItem: () => HTMLElement | null,
  last: { current: HTMLElement | null },
  arrived: (item: HTMLElement | null) => void,
): () => void {
  // Children can change without this component rendering — arbitrary
  // children re-render on their own, and `disabled` moves an item out of the
  // navigable set without touching the child list. `class` and `style` can hide an item, which `canStop` reads.
  const mo = new MutationObserver(() => place(focusedItem()));
  mo.observe(root, {
    childList: true,
    subtree: true,
    attributeFilter: ['disabled', 'aria-disabled', 'hidden', 'inert', 'class', 'style'],
  });
  const onFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLElement;
    if (!items().includes(target)) return;
    last.current = target;
    arrived(target);
    place(target);
  };
  const onFocusOut = (e: FocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && root.contains(next)) return;
    arrived(null);
    place(null);
  };
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);
  return () => {
    mo.disconnect();
    root.removeEventListener('focusin', onFocusIn);
    root.removeEventListener('focusout', onFocusOut);
  };
}

/**
 * The APG roving-tabindex contract for a container of items: exactly one item
 * is in the tab order, and the arrow keys move focus among the rest, skipping
 * disabled ones (`disabled`, and `aria-disabled="true"` where the `disabled`
 * option is `'skip'`) and wrapping at both ends. Home and End go to the first
 * and last of the items they can land on. Space and Enter pass over an
 * `aria-disabled` item's `onAction`. Under a
 * right-to-left layout — the container's computed `direction`, or the `dir`
 * option — Left and Right swap. An arrow, Home, or End held with a modifier is left to
 * the browser and the item. While focus is
 * inside, the focused item holds the tab stop, so Tab and Shift+Tab both leave
 * the container.
 *
 * The items are found in the DOM and their `tabIndex` is written there, so the
 * container can hold arbitrary children; callers must not render `tabIndex` on
 * the items themselves. Adding, removing, disabling or enabling an item moves
 * the stop without the container re-rendering.
 *
 * An item that is `hidden`, inert, or not drawn is passed over as a disabled one is, under either `disabled`.
 *
 * With every item disabled there is no tab stop and the container drops out of
 * the tab order entirely.
 *
 * **When a bar should not use this.** A container of compound controls — a
 * number field, a select, a color field — must leave the arrow keys alone,
 * because those controls edit their own value with them.
 */
export function useRovingTabIndex<T extends HTMLElement = HTMLDivElement>(
  options: UseRovingTabIndexOptions = {},
): RovingTabIndex<T> {
  const { itemSelector = DEFAULT_ITEMS, orientation = 'both', columns, groupSelector } = options;
  const rootRef = useRef<T | null>(null);
  const last = useRef<HTMLElement | null>(null);
  const latest = useRef(options);
  // Kept across consecutive Up and Down presses, so Down then Up comes back to the item it left; let go as focus
  // arrives any other way.
  const column = useRef<HeldColumn | null>(null);
  const arrived = useCallback((item: HTMLElement | null) => {
    if (column.current && column.current.at !== item) column.current = null;
  }, []);

  const itemsOf = useCallback((root: HTMLElement | null): HTMLElement[] => {
    if (!root) return [];
    return ownMatches(root, itemSelector, `[${ROOT_ATTR}]`);
  }, [itemSelector]);
  const items = useCallback((): HTMLElement[] => itemsOf(rootRef.current), [itemsOf]);
  // The container last placed in, so letting go of the ref gives its items their own tab order back.
  const placedIn = useRef<HTMLElement | null>(null);
  // The container the listeners below are on, so a ref attached after mount, or moved, gets them too.
  const [listened, setListened] = useState<T | null>(null);

  // `focused` is the item focus sits on, or null when it is outside.
  const place = useCallback(
    (focused: HTMLElement | null) => {
      const found = items();
      const { tabStopIndex: controlled, disabled = 'stop' } = latest.current;
      // Asked lazily: whether an item is drawn reads its computed style, and the first candidate usually answers.
      const can = (i: number) => i >= 0 && i < found.length && canStop(found[i]!, disabled, rootRef.current);
      let stop = focused ? found.indexOf(focused) : -1;
      if (stop < 0 && controlled !== undefined && can(controlled)) stop = controlled;
      if (stop < 0 && controlled === undefined && last.current) {
        const i = found.indexOf(last.current);
        if (can(i)) stop = i;
      }
      if (stop < 0) stop = found.findIndex((_, i) => can(i));
      for (const [i, el] of found.entries()) el.tabIndex = i === stop ? 0 : -1;
    },
    [items],
  );

  const focusedItem = useCallback((): HTMLElement | null => {
    const active = activeNear(rootRef.current) as HTMLElement | null;
    return active && items().includes(active) ? active : null;
  }, [items]);

  // Every render, so a controlled stop or a re-rendered item set lands before paint.
  useLayoutEffect(() => {
    latest.current = options;
    const root = rootRef.current;
    const was = placedIn.current;
    if (was && was !== root) {
      for (const el of itemsOf(was)) el.removeAttribute('tabindex');
      was.removeAttribute(ROOT_ATTR);
    }
    placedIn.current = root;
    root?.setAttribute(ROOT_ATTR, '');
    place(focusedItem());
  });
  // Every render, since a ref changes without one; it sets state only when the container did.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (rootRef.current !== listened) setListened(rootRef.current);
  });

  useEffect(
    () => (listened ? listen(listened, items, place, focusedItem, last, arrived) : undefined),
    [listened, items, place, focusedItem, arrived],
  );

  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent<T>, across?: RovingDirection) => {
      const found = items();
      const current = found.indexOf(e.target as HTMLElement);
      if (current < 0) return;
      const { onAction, onNavigate, disabled = 'stop' } = latest.current;
      if (e.key === ' ' || e.key === 'Enter') {
        if (!onAction) return;
        e.preventDefault();
        if (isEnabled(found[current]!)) onAction(current, e);
        return;
      }
      // A modified arrow, Home, or End is a chord for the browser or the item (Alt+Left is Back), not a step.
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const enabled = found.map((el) => canStop(el, disabled, rootRef.current));
      const dir = across ?? latest.current.dir ?? inlineDirection(e.currentTarget);
      const { lastRow } = latest.current;
      let next: number | null;
      let held: HeldColumn | null = null;
      if (columns) {
        const rows = gridRows(found, columns, groupSelector);
        // A row short of `columns` is the last of its group, and sits where `lastRow` puts it.
        const layout = { dir, ...gridLayout(rows, columns, lastRow) };
        const vertical = e.key === 'ArrowUp' || e.key === 'ArrowDown';
        const kept = column.current;
        const span = !vertical ? undefined
          : holds(kept, found[current], found, columns, lastRow, groupSelector) ? kept.span : gridColumn(current, rows, layout) ?? undefined;
        next = rovingGridTarget(current, e.key, enabled, rows, layout, span);
        if (span && next !== null) held = { span, at: found[next], items: found, columns, lastRow, groupSelector };
      } else next = rovingTarget(current, e.key, enabled, orientation, dir);
      if (next === null || next === current) return;
      e.preventDefault();
      // Any other move lets go of the column: Left, Right, Home, and End start the next run of Up and Down afresh.
      column.current = held;
      onNavigate?.(next);
      const el = found[next];
      last.current = el;
      el.focus();
      place(el);
    },
    [items, orientation, columns, groupSelector, place],
  );

  return { rootRef, onKeyDown };
}
