import { useCallback, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { isPrefLeaf, type PrefGroup } from '@weasel-js/prefs';
import { isContextPress, modHeld, onPointerEnd, ownClosest, ownMatches } from '@weasel-js/gestures';
import { prefersReducedMotion } from '@weasel-js/react';
import { dropSlot, isDropPath } from '../drag/drop';
import { hiddenAttrs, marksHidden, type DataAttrs } from './hidden';
import './selection.css';
import { getOwn } from '@weasel-js/registry';
import { prefRootPage } from './schema';

/** On the element a form draws for a leaf or a group, its dotted path. */
export const PATH_ATTR = 'data-pref-path';

/** On a rail entry, the dotted path of the group it opens; empty on the entry for the root's own leaves. */
export const RAIL_ATTR = 'data-pref-rail';

/** On the heading a rail form draws for the root's own page, which has no {@link PATH_ATTR}: every press in the form
 *  lies in the root, and only its rail entry picks it. */
const ROOT_ATTR = 'data-pref-root';

/** On a form's root element. */
export const FORM_ATTR = 'data-pref-form';

/** What a form reports a press or focus in: a row or group, or a rail entry, which stands for its group. */
const PICKABLE = `[${PATH_ATTR}], [${RAIL_ATTR}]`;

/** The elements under `root` matching `selector` that `root`'s own form draws, not a form nested in one of its rows. */
export const drawnBy = (root: Element, selector: string): Element[] => ownMatches<Element>(root, selector, `[${FORM_ATTR}]`);

/** On a fragment whose rows carry the mark: it is selected, or lies directly in one that is. */
const FRAGMENT_MARK_ATTR = 'data-pref-marks';

/** What `selection.css` draws the selection mark on. An open react-aria tab carries `data-selected` of its own, so a tab is marked by {@link tabAttrs}. */
export const MARKED =
  "[data-pref-path][data-selected]:not([role='tab'], [data-pref-fragment]), [data-pref-marks] > [data-pref-path]:not([data-pref-fragment]), [data-pref-path][data-pref-picked], [data-pref-root][data-selected]";

/** The attribute a fragment draws when its rows carry the mark, as `marks` says they do. */
export function fragmentMarkAttrs(marks: boolean): DataAttrs {
  return { [FRAGMENT_MARK_ATTR]: marks ? '' : undefined };
}

/** What a form marks while it draws: the selection, and the nodes a `showIf` hides where it draws those. */
export interface PrefMarks {
  selected?: readonly string[];
  hidden?: ReadonlySet<string>;
}

/** How a row was picked. */
export interface PrefSelectHow {
  /** Cmd (Ctrl off Apple platforms) was held: the row joins or leaves the selection. */
  toggle: boolean;
  /** Shift was held, alone: the rows drawn from the first selected to the one picked, in that order, the two
   *  included. Absent where the first selected is not drawn, as on another page, and the pick is a plain one. */
  range?: readonly string[];
}

/** The attributes of the element a form draws for the leaf (`leaf`) or the group at `path`. */
export function selectionAttrs(path: string, marks: PrefMarks, leaf = false): DataAttrs & { inert?: boolean } {
  // A placeholder is not in the schema, so there is nothing to select or to drop beside.
  if (isDropPath(path)) return { 'data-drop-placeholder': dropSlot(path), inert: true };
  return {
    [PATH_ATTR]: path === '' ? undefined : path,
    [ROOT_ATTR]: path === '' ? '' : undefined,
    'data-pref-leaf': leaf ? '' : undefined,
    'data-selected': marks.selected?.includes(path) ? '' : undefined,
    ...hiddenAttrs(marksHidden(marks.hidden, path)),
  };
}

/** The attributes of the tab a form draws for the group at `path`. The open tab's mark is its panel's, so a selection is drawn once. */
export function tabAttrs(path: string, marks: PrefMarks, open: boolean): DataAttrs & { inert?: boolean } {
  const { 'data-selected': picked, ...rest } = selectionAttrs(path, marks);
  return { ...rest, 'data-pref-picked': open ? undefined : picked };
}

/**
 * The path a form draws something for when asked for `path`: the path itself, or the leaf it lies inside,
 * since an object leaf's fields share its row. Null when `root` holds neither. The empty path is the root's own
 * page, which only a form in a `rail` draws, and only where the root has one.
 */
export function shownPath(root: PrefGroup | null, path: string | undefined, rail = false): string | null {
  if (root === null || path === undefined) return null;
  if (path === '') return rail && prefRootPage(root).length > 0 ? '' : null;
  const keys = path.split('.');
  let cursor = root;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    const next = getOwn(cursor.children, key);
    if (next === undefined) return null;
    if (isPrefLeaf(next)) return keys.slice(0, i + 1).join('.');
    cursor = next;
  }
  return path;
}

/** Whether `selected` is `path` or lies beneath it. */
export const pathWithin = (path: string, selected: string | null | undefined): boolean =>
  selected != null && (selected === path || selected.startsWith(`${path}.`));

/**
 * The open one of a run of tabs, and its setter. `holder` is the tab `lead` lies in, if any: a selection inside
 * another tab opens that tab once, when it arrives or its tab does, and the reader may then leave it.
 */
export function useHeldTab(
  ids: readonly string[],
  holder: string | undefined,
  lead: string | null | undefined,
): [open: string, pick: (id: string) => void] {
  const [picked, setPicked] = useState(holder ?? ids[0]!);
  // The holder as well as the lead: a selection whose tab is drawn only later opens it when it is.
  const [seen, setSeen] = useState({ holder, lead });
  const arrived = seen.lead !== lead || seen.holder !== holder;
  if (arrived) setSeen({ holder, lead });
  const asked = arrived && holder !== undefined ? holder : picked;
  const open = ids.find((id) => id === asked) ?? ids[0]!;
  // A fallback for a tab that is gone becomes the pick, so the tab coming back does not take the reader off it.
  if (open !== picked) setPicked(open);
  return [open, setPicked];
}

/** The paths `root` draws from `anchor` to `path`, in that order: the two, and each leaf's row between them. Null
 *  where it draws either one nowhere. */
function drawnRange(root: Element | null, anchor: string | undefined, path: string): string[] | null {
  if (root === null || anchor === undefined) return null;
  const els = drawnBy(root, `[${PATH_ATTR}], [${ROOT_ATTR}]`);
  const from = els.findIndex((el) => (el.getAttribute(PATH_ATTR) ?? el.getAttribute(ROOT_ATTR)) === anchor);
  const to = els.findIndex((el) => (el.getAttribute(PATH_ATTR) ?? el.getAttribute(ROOT_ATTR)) === path);
  if (from < 0 || to < 0) return null;
  const between = els.slice(Math.min(from, to), Math.max(from, to) + 1)
    .filter((el) => el.hasAttribute('data-pref-leaf'))
    .map((el) => el.getAttribute(PATH_ATTR)!);
  if (from > to) between.reverse();
  return [...new Set([anchor, ...between, path])];
}

/** Whether going from `before` to `after` is what reporting `path` asks for: `path` became the last selected, or joined
 *  or left the selection. A report the owner ignored answers no later change. */
function answersReport(path: string | null, before: readonly string[], after: readonly string[]): boolean {
  return path !== null && (after.at(-1) === path || before.includes(path) !== after.includes(path));
}

/** `el`, or where it has no box of its own, as a fragment has none, the first element with one that it opens with. */
function boxedFirst(el: Element): Element {
  let at = el;
  while (getComputedStyle(at).display === 'contents' && at.firstElementChild !== null) at = at.firstElementChild;
  return at;
}

/** The element `root` draws for `path` that carries its selection mark, as an open tab's panel does and not its tab,
 *  else the first drawn for it, as for a fragment, whose rows carry the mark. */
function markedOrFirst(root: Element, path: string): Element | undefined {
  const drawn = drawnBy(root, `[${PATH_ATTR}]`).filter((x) => x.getAttribute(PATH_ATTR) === path);
  return drawn.find((x) => x.matches(MARKED)) ?? drawn[0];
}

/** The ref and handlers `useSelectedRow` gives a form's root element. */
export interface SelectionRoot {
  ref: RefObject<HTMLDivElement | null>;
  onPointerDownCapture?: (e: PointerEvent) => void;
  onPointerDown?: (e: PointerEvent) => void;
  onFocus?: (e: FocusEvent) => void;
  onClick?: (e: MouseEvent) => void;
  /** Set where the form takes the focus of a row that leaves it. */
  tabIndex?: number;
  onKeyDown?: (e: KeyboardEvent) => void;
  onBlur?: (e: FocusEvent) => void;
}

/**
 * Props for a form's root element: they scroll `shown` into view each time the last of `selected` changes, and
 * report the row or group the reader presses or focuses into, a group's rail entry included. `selected` names
 * each mark by the path its row carries (a pair's row by its first leaf), as a press reports it.
 */
export function useSelectedRow(
  selected: readonly string[],
  shown: string | null,
  onSelect: ((path: string, how: PrefSelectHow) => void) | undefined,
): SelectionRoot {
  const ref = useRef<HTMLDivElement | null>(null);
  const pending = useRef(false);
  // A report answers a change that arrives before the reader's next input: it expires at the next press or keystroke
  // anywhere in the document, so an owner that ignores a pick leaves nothing to stop a later selection scrolling.
  const reported = useRef<string | null>(null);
  const expire = useRef<(() => void) | null>(null);
  const forget = useCallback((): void => {
    expire.current?.();
    expire.current = null;
    reported.current = null;
  }, []);
  const lead = selected.at(-1);
  // `null` until the first selection is seen, so one given at mount scrolls into view.
  const shownLead = useRef<string | undefined | null>(null);
  const before = useRef<readonly string[]>([]);
  useEffect(() => {
    // A selection the reader made here, a toggle that leaves an earlier row last included, is under their pointer;
    // scrolling would move it mid-click.
    const ours = answersReport(reported.current, before.current, selected);
    if (lead !== shownLead.current) pending.current = lead !== undefined && !ours;
    shownLead.current = lead;
    before.current = selected;
    forget();
  }, [selected, lead, forget]);
  // A press on one of several selected rows waits for the click: it may be the start of a drag of them all.
  const held = useRef<string | null>(null);
  // The focus that follows a press is the same pick, not a second one.
  const pressed = useRef<string | null>(null);
  const captured = useRef(false);
  // A press whose release never reaches the document, as when the window loses it, is let go by the next press or
  // when the form unmounts.
  const letGo = useRef<(() => void) | null>(null);
  useEffect(() => () => {
    letGo.current?.();
    forget();
  }, [forget]);
  // Every render, because the element may arrive a render late: a rail opens the group that holds it first.
  useEffect(() => {
    if (!pending.current || shown === null || ref.current === null) return;
    const found = shown === '' ? drawnBy(ref.current, `[${ROOT_ATTR}]`)[0] : markedOrFirst(ref.current, shown);
    if (found === undefined) return;
    const el = boxedFirst(found);
    pending.current = false;
    // Optional-called: jsdom's elements have no `scrollIntoView`.
    el.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  });
  if (onSelect === undefined) return { ref };
  const pathAt = (e: { target: EventTarget | null }): string | null => {
    // A rail entry stands for its group as much as the group's heading in the pane does. A form nested in a row draws
    // rows of its own, whose paths are its schema's: a press there is a press on the row of this form holding it.
    const el = ref.current && ownClosest(ref.current, e.target, PICKABLE, `[${FORM_ATTR}]`);
    return el?.getAttribute(PATH_ATTR) ?? el?.getAttribute(RAIL_ATTR) ?? null;
  };
  /** Reports `path`, picked by the input `made`. */
  const report = (made: Event, path: string, toggle: boolean, range?: readonly string[] | null): void => {
    forget();
    reported.current = path;
    const doc = ref.current?.ownerDocument;
    if (doc) {
      const input = (e: Event): void => {
        if (e !== made) forget();
      };
      doc.addEventListener('pointerdown', input, true);
      doc.addEventListener('keydown', input, true);
      expire.current = () => {
        doc.removeEventListener('pointerdown', input, true);
        doc.removeEventListener('keydown', input, true);
      };
    }
    onSelect(path, range ? { toggle, range } : { toggle });
  };
  const press = (e: PointerEvent): void => {
    const path = pathAt(e);
    letGo.current?.();
    held.current = null;
    pressed.current = path;
    // A press that becomes a drag ends with no click, and its pointer may come up outside the form.
    const released = (end?: globalThis.PointerEvent): void => {
      if (end?.type !== 'pointerup' || pathAt(end) !== path) held.current = null;
      pressed.current = null;
      letGo.current = null;
    };
    const stop = onPointerEnd(e.nativeEvent, released);
    letGo.current = () => { stop(); released(); };
    // Only the primary button picks: a secondary press opens a context menu on the selection as it stands.
    if (path === null || e.button !== 0 || isContextPress(e)) return;
    // With Alt as well the press is the start of an alias drag, not a toggle.
    if (modHeld(e) && !e.altKey) report(e.nativeEvent, path, true);
    else if (e.shiftKey && !e.altKey) report(e.nativeEvent, path, false, drawnRange(ref.current, selected[0], path));
    else if (!selected.includes(path)) report(e.nativeEvent, path, false);
    else if (selected.length > 1) held.current = path;
  };
  return {
    ref,
    // A react-aria tab keeps its pointer events, so its press is read on the way down or not at all.
    onPointerDownCapture: (e) => {
      captured.current = (e.target as Element).closest?.('[role="tab"]') != null;
      if (captured.current) press(e);
    },
    onPointerDown: (e) => {
      if (!captured.current) press(e);
    },
    onClick: (e) => {
      const path = held.current;
      held.current = null;
      pressed.current = null;
      if (e.detail > 0 && path !== null && pathAt(e) === path) report(e.nativeEvent, path, false);
    },
    onFocus: (e) => {
      const path = pathAt(e);
      if (path === null || path === pressed.current || selected.includes(path)) return;
      report(e.nativeEvent, path, false);
    },
  };
}
