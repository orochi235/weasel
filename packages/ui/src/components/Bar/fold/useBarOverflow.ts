import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { cssPx, useCommittedElement, useLatest } from '@weasel-js/react';
import { hasLayoutBox } from '../../Slider/useBoxes';
import { contentLength, gapPx, laidOut, layoutLength } from '../../Along/layoutWidth';
import { rewatch, type Watch } from '../../Along/useItemLengths';
import { watchStyled } from '../../../watchStyled';
import type { LineItem } from '../line/barItems';
import { BAR_ITEM, BAR_LANE, BAR_LEAD, BAR_MORE, BAR_SPACER } from '../reorder/barMarks';
import { useBarFold, type BarFold, type BarLengths, type BarMenuState } from './useBarFold';

/** A straight bar's lengths as last measured, along the axis it was measured on. */
interface Measured extends BarLengths {
  vertical: boolean;
  /** The lead's, with the gap after it; 0 with none. */
  lead: number;
  /** The bar's padding and border. */
  frame: number;
  /** Each item's at the full forms of the labels in it, by key: measured while a fit scope on the bar steps none. */
  full: ReadonlyMap<string, number>;
}

const NOTHING: BarLengths = { sizes: new Map(), more: 0, room: { size: 0, gap: 0 } };

/** What {@link useBarOverflow} answers. */
export interface BarOverflowFit extends BarFold {
  bar: RefObject<HTMLDivElement | null>;
  /** The length the bar takes with every item on its line, frame included: what it asks its host for, so that a host
   *  sized to its content offers it that much and it opens the menu only once squeezed below it. Undefined until every
   *  item has been measured. */
  natural: number | undefined;
  /** The shortest the bar can be and still draw something past its lead: its only item, or the button that opens the
   *  rest. A host squeezing several bars into one line leaves each this much. Undefined until the first item has been
   *  measured. */
  least: number | undefined;
  /** Each item's length as last measured, by key, at the forms its labels show; undefined until the bar is measured. */
  sizes: ReadonlyMap<string, number> | undefined;
}

/** How {@link useBarOverflow} works beside a fit scope on the bar. */
export interface BarOverflowOptions {
  /** The bar's element, where the caller holds the ref; else the hook makes its own. */
  bar?: RefObject<HTMLDivElement | null>;
  /** Folds nothing more while true: a fit scope still has shorter forms to step the labels to. */
  hold?: boolean;
  /** The step the bar's fit scope is at; 0, the full forms, without one. Each step measures the line again, and the
   *  natural length stays the one at step 0. */
  step?: number;
  /** Whether the More menu is open, where the caller holds that; else the hook does. */
  menu?: BarMenuState;
}

/**
 * Folds the items a straight bar's line has no room for, by {@link useBarFold}. Measured before the first paint, and
 * again when the bar or an item changes size, those drawn in its lane included, and when an attribute on the bar or an
 * ancestor changes, as a theme or density switch that moves the gap does. Lengths are layout lengths, which no transform
 * on the bar or an ancestor touches. An item in the open menu keeps the size it last had, until the menu closes, the
 * item leaves, or the bar turns; a bar with no layout box (hidden by `display: none`) keeps everything it last measured.
 *
 * `lead` says whether the bar draws a lead, so that one appearing or leaving measures the line again. Beside a fit
 * scope, `options` hold the fold until the labels are at their last forms, and keep the natural length at their full
 * ones, so a host keeps offering the bar the room that holds them.
 */
export function useBarOverflow(on: boolean, items: readonly LineItem[], vertical: boolean, lead = false, options: BarOverflowOptions = {}): BarOverflowFit {
  const own = useRef<HTMLDivElement | null>(null);
  const bar = options.bar ?? own;
  const step = options.step ?? 0;
  const [last, setLast] = useState<Measured | null>(null);
  // A length measured across the line is no length along it.
  const measured = last?.vertical === vertical ? last : null;
  const ownMenu = useState(false);
  const fold = useBarFold(items, { on, step, hold: options.hold, menu: options.menu ?? ownMenu }, measured ?? NOTHING);
  const keys = useLatest(items.map((item) => item.key));
  // The host may swap its root element (a status bar's footer), which the ref object alone would not tell the effect.
  const el = useCommittedElement(bar);

  const atFull = useLatest(step === 0);
  // One observer for the bar's life, pointed at what is drawn after each change: a new observer made while a fit scope
  // steps inside a resize notice would report the bar itself again in the same frame, a ResizeObserver loop.
  const watching = useRef<{
    watch: Watch | null;
    measure: () => void;
    drawn: Set<Element>;
    layout?: { settled: boolean; lead: boolean; step: number };
  } | null>(null);
  useLayoutEffect(() => {
    if (!on || el === null) return;
    const measure = (): void => {
      // Hidden, every length reads 0, which would fold every cell and remount it; shown again, it resizes and reads.
      if (!laidOut(el)) return;
      const read = readLine(el, vertical);
      setLast((prev) => merged(prev?.vertical === vertical ? prev : null, read, keys.current, atFull.current));
    };
    const watch = typeof ResizeObserver === 'undefined' ? null : { observer: new ResizeObserver(measure), watched: new Set<Element>() };
    watching.current = { watch, measure, drawn: new Set() };
    const unstyled = watchStyled(el, measure);
    return () => {
      watch?.observer.disconnect();
      unstyled();
      watching.current = null;
    };
  }, [on, el, vertical, keys, atFull]);
  // `settled` too: the bar takes its natural length once every item is measured, which gives its line that room. Each
  // step of a fit scope reads the line again at the forms it shows.
  useLayoutEffect(() => {
    const now = watching.current;
    if (now === null || el === null) return;
    const drawn = [el, ...el.children, ...el.querySelectorAll(`:scope > [${BAR_LANE}] > *`)];
    const changed = now.watch
      ? rewatch(now.watch, drawn)
      : drawn.length !== now.drawn.size || drawn.some((child) => !now.drawn.has(child));
    if (!now.watch && changed) now.drawn = new Set(drawn);
    const before = now.layout;
    if (changed || before?.settled !== fold.settled || before.lead !== lead || before.step !== step) {
      now.layout = { settled: fold.settled, lead, step };
      now.measure();
    }
  });

  if (!on || measured === null) return { ...fold, bar, natural: undefined, least: undefined, sizes: undefined };
  const { sizes, full, more, room, lead: ahead, frame } = measured;
  const line = items.reduce((sum, { key }, i) => sum + (full.get(key) ?? sizes.get(key) ?? 0) + (i > 0 ? room.gap : 0), 0);
  // Until the button has been drawn, the first cell stands in for it. A spacer has no length of its own to keep.
  const first = items.find((item) => !item.spacer);
  const end = items.length > 1 && more > 0 ? more : first ? sizes.get(first.key) : 0;
  return {
    ...fold,
    bar,
    natural: items.every(({ key }) => sizes.has(key)) ? Math.ceil(line + ahead + frame) : undefined,
    least: end === undefined ? undefined : Math.ceil(end + ahead + frame),
    sizes,
  };
}

/** What is drawn of the bar at `el` now, on its line and in its lane; `more` undefined while the button is not. */
type Read = Omit<Measured, 'more' | 'full'> & { more: number | undefined };

/**
 * Whether every item of the straight bar at `el`, those in its lane included, would overflow its line laid end to end:
 * what a fit scope on a bar that folds steps on, since folding takes the overflow off the line itself. An item drawn
 * nowhere, as one in the open menu, counts at `known`'s length for it.
 */
export function lineOverflows(el: HTMLElement, vertical: boolean, keys: readonly string[], known: ReadonlyMap<string, number> | undefined): boolean {
  const { sizes, room } = readLine(el, vertical);
  const lengths = keys.map((key) => sizes.get(key) ?? known?.get(key) ?? 0);
  return lengths.reduce((sum, length) => sum + length, 0) + room.gap * Math.max(0, lengths.length - 1) > room.size + 0.5;
}

function readLine(el: HTMLElement, vertical: boolean): Read {
  const along = (node: Element): number => (hasLayoutBox(node) ? layoutLength(node, vertical ? 'height' : 'width') : 0);
  const sizes = new Map<string, number>();
  for (const item of el.querySelectorAll(`:scope > [${BAR_ITEM}], :scope > [${BAR_LANE}] > [${BAR_ITEM}]`)) {
    sizes.set(item.getAttribute(BAR_ITEM)!, item.hasAttribute(BAR_SPACER) ? 0 : along(item));
  }
  const button = el.querySelector(`:scope > [${BAR_MORE}]`);
  const leading = el.querySelector(`:scope > [${BAR_LEAD}]`);
  const gap = gapPx(el, vertical);
  const lead = leading === null ? 0 : along(leading) + (sizes.size > 0 || button !== null ? gap : 0);
  return { vertical, sizes, more: button === null ? undefined : along(button), room: { size: contentLength(el, vertical) - lead, gap }, lead, frame: frameOf(el, vertical) };
}

/** `read` over what `prev` held of the items in `keys` not drawn now; `prev` itself where nothing changed. `atFull`
 *  says the labels show their full forms, so the lengths read are also those at the full forms. */
function merged(prev: Measured | null, read: Read, keys: readonly string[], atFull: boolean): Measured {
  const sizes = new Map<string, number>();
  const full = new Map<string, number>();
  for (const key of keys) {
    const size = read.sizes.get(key) ?? prev?.sizes.get(key);
    if (size !== undefined) sizes.set(key, size);
    const whole = (atFull ? read.sizes.get(key) : undefined) ?? prev?.full.get(key);
    if (whole !== undefined) full.set(key, whole);
  }
  const next: Measured = { ...read, sizes, full, more: read.more ?? prev?.more ?? 0 };
  const sameMap = (a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean =>
    a.size === b.size && [...b].every(([key, size]) => a.get(key) === size);
  const same = prev !== null && prev.more === next.more && prev.lead === next.lead && prev.frame === next.frame
    && prev.room.size === next.room.size && prev.room.gap === next.room.gap && sameMap(prev.sizes, sizes) && sameMap(prev.full, full);
  return same ? prev : next;
}

/** A bar's padding and border along its line. */
function frameOf(el: HTMLElement, vertical: boolean): number {
  const style = getComputedStyle(el);
  return vertical
    ? cssPx(style.paddingTop) + cssPx(style.paddingBottom) + cssPx(style.borderTopWidth) + cssPx(style.borderBottomWidth)
    : cssPx(style.paddingLeft) + cssPx(style.paddingRight) + cssPx(style.borderLeftWidth) + cssPx(style.borderRightWidth);
}
