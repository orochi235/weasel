import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { cssPx, useCommittedElement, useLatest, watchResize } from '@weasel-js/react';
import { compositeKey } from '@weasel-js/registry';
import { hasLayoutBox } from '../Slider/useBoxes';
import { contentLength, gapPx, laidOut, layoutLength } from '../Along/layoutWidth';
import { watchStyled } from '../../watchStyled';
import type { LineItem } from './barItems';
import { BAR_ITEM, BAR_LANE, BAR_LEAD, BAR_MORE, BAR_SPACER } from './barMarks';
import { useBarFold, type BarFold, type BarLengths } from './useBarFold';

/** A straight bar's lengths as last measured, along the axis it was measured on. */
interface Measured extends BarLengths {
  vertical: boolean;
  /** The lead's, with the gap after it; 0 with none. */
  lead: number;
  /** The bar's padding and border. */
  frame: number;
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
}

/**
 * Folds the items a straight bar's line has no room for, by {@link useBarFold}. Measured before the first paint, and
 * again when the bar or an item changes size, those drawn in its lane included, and when an attribute on the bar or an
 * ancestor changes, as a theme or density switch that moves the gap does. Lengths are layout lengths, which no transform
 * on the bar or an ancestor touches. An item in the open menu keeps the size it last had, until the menu closes, the
 * item leaves, or the bar turns; a bar with no layout box (hidden by `display: none`) keeps everything it last measured.
 *
 * `lead` says whether the bar draws a lead, so that one appearing or leaving measures the line again.
 */
export function useBarOverflow(on: boolean, items: readonly LineItem[], vertical: boolean, lead = false): BarOverflowFit {
  const bar = useRef<HTMLDivElement | null>(null);
  const [last, setLast] = useState<Measured | null>(null);
  // A length measured across the line is no length along it.
  const measured = last?.vertical === vertical ? last : null;
  const fold = useBarFold(items, on, measured ?? NOTHING);
  const keys = useLatest(items.map((item) => item.key));
  const drawn = compositeKey([...items, ...fold.line, ...fold.lane].map((item) => item.key));
  // The host may swap its root element (a status bar's footer), which the ref object alone would not tell the effect.
  const el = useCommittedElement(bar);

  // `settled` too: the bar takes its natural length once every item is measured, which gives its line that room.
  useLayoutEffect(() => {
    if (!on || el === null) return;
    const measure = (): void => {
      // Hidden, every length reads 0, which would fold every cell and remount it; shown again, it resizes and reads.
      if (!laidOut(el)) return;
      const read = readLine(el, vertical);
      setLast((prev) => merged(prev?.vertical === vertical ? prev : null, read, keys.current));
    };
    measure();
    const unresized = watchResize([el, ...el.children, ...el.querySelectorAll(`:scope > [${BAR_LANE}] > *`)], measure);
    const unstyled = watchStyled(el, measure);
    return () => {
      unresized();
      unstyled();
    };
  }, [on, el, drawn, fold.settled, vertical, keys, lead]);

  if (!on || measured === null) return { ...fold, bar, natural: undefined, least: undefined };
  const { sizes, more, room, lead: ahead, frame } = measured;
  const line = items.reduce((sum, { key }, i) => sum + (sizes.get(key) ?? 0) + (i > 0 ? room.gap : 0), 0);
  // Until the button has been drawn, the first cell stands in for it. A spacer has no length of its own to keep.
  const first = items.find((item) => !item.spacer);
  const end = items.length > 1 && more > 0 ? more : first ? sizes.get(first.key) : 0;
  return {
    ...fold,
    bar,
    natural: fold.settled ? Math.ceil(line + ahead + frame) : undefined,
    least: end === undefined ? undefined : Math.ceil(end + ahead + frame),
  };
}

/** What is drawn of the bar at `el` now, on its line and in its lane; `more` undefined while the button is not. */
type Read = Omit<Measured, 'more'> & { more: number | undefined };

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

/** `read` over what `prev` held of the items in `keys` not drawn now; `prev` itself where nothing changed. */
function merged(prev: Measured | null, read: Read, keys: readonly string[]): Measured {
  const sizes = new Map<string, number>();
  for (const key of keys) {
    const size = read.sizes.get(key) ?? prev?.sizes.get(key);
    if (size !== undefined) sizes.set(key, size);
  }
  const next: Measured = { ...read, sizes, more: read.more ?? prev?.more ?? 0 };
  const same = prev !== null && prev.more === next.more && prev.lead === next.lead && prev.frame === next.frame
    && prev.room.size === next.room.size && prev.room.gap === next.room.gap
    && prev.sizes.size === sizes.size && [...sizes].every(([key, size]) => prev.sizes.get(key) === size);
  return same ? prev : next;
}

/** A bar's padding and border along its line. */
function frameOf(el: HTMLElement, vertical: boolean): number {
  const style = getComputedStyle(el);
  return vertical
    ? cssPx(style.paddingTop) + cssPx(style.paddingBottom) + cssPx(style.borderTopWidth) + cssPx(style.borderBottomWidth)
    : cssPx(style.paddingLeft) + cssPx(style.paddingRight) + cssPx(style.borderLeftWidth) + cssPx(style.borderRightWidth);
}
