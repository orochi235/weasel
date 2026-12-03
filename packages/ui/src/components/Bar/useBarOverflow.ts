import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useLatest, watchResize } from '@weasel-js/react';
import { cssPx } from '../../cssPx';
import { compositeKey } from '@weasel-js/registry';

/** Marks a bar's child as one of its items, by key, for {@link useBarOverflow} to measure. */
export const BAR_ITEM = 'data-bar-item';
/** Marks an item that only takes up slack, which has no length of its own. */
export const BAR_SPACER = 'data-bar-spacer';
/** Marks the bar's child that opens what did not fit. */
export const BAR_MORE = 'data-bar-more';
/** Marks the bar's name at the start of its line, which takes room from its items. */
export const BAR_LEAD = 'data-bar-lead';

// A bar's room is a whole number of pixels and its cells are not.
const SLACK = 0.5;

/**
 * How many of a bar's items, from the first, fit along its line beside the
 * button that opens the rest: all of them where the line holds every one.
 * Measured before the first paint, and again when the bar or an item on it
 * changes size. An item off the line keeps the size it last had on it, until it leaves the bar or the bar turns.
 *
 * `natural` is the length the bar takes with every item on its line, frame
 * included: what it asks its host for, so that a host sized to its content
 * offers it that much and it opens the menu only once squeezed below it.
 * Undefined until every item has been measured.
 *
 * `least` is the shortest the bar can be and still draw something past its
 * lead: its only item, or the button that opens the rest. A host squeezing
 * several bars into one line leaves each this much. Undefined until the first
 * item has been measured.
 *
 * `holdMore` says the bar keeps its More button while it draws every item to measure one it has never seen, so a
 * menu open from it stays open.
 *
 * `lead` says whether the bar draws a lead, so that one appearing or leaving measures the line again. `first`
 * is the key of the first item that is a cell, which stands in for the button until it is drawn: a spacer has no
 * length of its own to keep.
 */
export function useBarOverflow(
  on: boolean,
  keys: readonly string[],
  vertical: boolean,
  lead = false,
  first: string | undefined = keys[0],
): { bar: RefObject<HTMLDivElement | null>; kept: number; holdMore: boolean; natural: number | undefined; least: number | undefined } {
  const bar = useRef<HTMLDivElement | null>(null);
  const sizes = useRef(new Map<string, number>());
  const more = useRef(0);
  const axis = useRef(vertical);
  const [kept, setKept] = useState(Number.POSITIVE_INFINITY);
  const [holdMore, setHoldMore] = useState(false);
  const [natural, setNatural] = useState<number | undefined>(undefined);
  const [least, setLeast] = useState<number | undefined>(undefined);
  const signature = compositeKey(keys);
  const keysRef = useLatest(keys);
  // The host may swap its root element (a status bar's footer), which the ref object alone would not tell the effect.
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- no dep says the element changed; the setter keeps an unchanged one.
  useLayoutEffect(() => {
    if (bar.current !== el) setEl(bar.current);
  });

  useLayoutEffect(() => {
    // A length measured across the line is no length along it.
    if (axis.current !== vertical) {
      axis.current = vertical;
      sizes.current.clear();
      more.current = 0;
    }
    if (!on || el === null) return;
    // Screen lengths over the bar's untransformed one, so a scaled ancestor leaves items in the frame its room is in.
    let scale = 1;
    const along = (node: Element): number => {
      const box = node.getBoundingClientRect();
      return (vertical ? box.height : box.width) / scale;
    };
    const measure = (): void => {
      const own = el.getBoundingClientRect();
      const layout = vertical ? el.offsetHeight : el.offsetWidth;
      const shown = vertical ? own.height : own.width;
      scale = layout > 0 && shown > 0 ? shown / layout : 1;
      const held = new Set(keysRef.current);
      for (const key of sizes.current.keys()) if (!held.has(key)) sizes.current.delete(key);
      for (const child of el.querySelectorAll(`:scope > [${BAR_ITEM}]`)) sizes.current.set(child.getAttribute(BAR_ITEM)!, child.hasAttribute(BAR_SPACER) ? 0 : along(child));
      const button = el.querySelector(`:scope > [${BAR_MORE}]`);
      if (button !== null) more.current = along(button);
      const room = roomOf(el, vertical);
      const lead = el.querySelector(`:scope > [${BAR_LEAD}]`);
      if (lead !== null) room.size -= along(lead) + room.gap;
      const all = keysRef.current;
      const fit = fitting(all, sizes.current, more.current, room);
      setHoldMore(fit === Number.POSITIVE_INFINITY && kept < all.length && all.some((key) => !sizes.current.has(key)));
      setKept(fit);
      const line = lineLength(all, sizes.current, room.gap);
      const lead0 = lead === null ? 0 : along(lead) + (all.length > 0 ? room.gap : 0);
      const frame = frameOf(el, vertical);
      setNatural(line === undefined ? undefined : Math.ceil(line + lead0 + frame));
      const cell = first === undefined ? 0 : sizes.current.get(first);
      // Until the button has been drawn, the first cell stands in for it.
      const end = all.length > 1 && more.current > 0 ? more.current : cell;
      setLeast(end === undefined ? undefined : Math.ceil(end + lead0 + frame));
    };
    measure();
    return watchResize([el, ...el.children], measure);
  }, [on, el, signature, kept, vertical, keysRef, lead, first]);

  return { bar, kept: on ? Math.min(kept, keys.length) : keys.length, holdMore: on && holdMore, natural: on ? natural : undefined, least: on ? least : undefined };
}

/** The length of `keys` laid end to end `gap` apart, or undefined while one has never been measured. */
function lineLength(keys: readonly string[], sizes: ReadonlyMap<string, number>, gap: number): number | undefined {
  if (keys.some((key) => !sizes.has(key))) return undefined;
  return keys.reduce((sum, key, i) => sum + sizes.get(key)! + (i > 0 ? gap : 0), 0);
}

/** A bar's padding and border along its line. */
function frameOf(el: HTMLElement, vertical: boolean): number {
  const style = getComputedStyle(el);
  return vertical
    ? cssPx(style.paddingTop) + cssPx(style.paddingBottom) + cssPx(style.borderTopWidth) + cssPx(style.borderBottomWidth)
    : cssPx(style.paddingLeft) + cssPx(style.paddingRight) + cssPx(style.borderLeftWidth) + cssPx(style.borderRightWidth);
}

/** The length of a bar's line inside its padding, and the gap between two items on it. */
export interface BarRoom {
  size: number;
  gap: number;
}

function roomOf(el: HTMLElement, vertical: boolean): BarRoom {
  const style = getComputedStyle(el);
  return vertical
    ? { size: el.clientHeight - cssPx(style.paddingTop) - cssPx(style.paddingBottom), gap: cssPx(style.rowGap) }
    : { size: el.clientWidth - cssPx(style.paddingLeft) - cssPx(style.paddingRight), gap: cssPx(style.columnGap) };
}

/** The count of `keys` that fit in `room`: infinite for all of them, and while one has never been measured. */
export function fitting(keys: readonly string[], sizes: ReadonlyMap<string, number>, more: number, room: BarRoom): number {
  if (keys.some((key) => !sizes.has(key))) return Number.POSITIVE_INFINITY;
  const all = keys.reduce((sum, key, i) => sum + sizes.get(key)! + (i > 0 ? room.gap : 0), 0);
  if (all <= room.size + SLACK) return Number.POSITIVE_INFINITY;
  let used = more;
  let count = 0;
  for (const key of keys) {
    used += sizes.get(key)! + room.gap;
    if (used > room.size + SLACK) break;
    count++;
  }
  return count;
}
