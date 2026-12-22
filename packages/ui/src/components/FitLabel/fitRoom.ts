import { layoutBoxOf } from '@weasel-js/routing';

/** What a fit scope remembers of its element's room, as the element's inline size. */
export interface FitRoom {
  /** The inline size when the last step was taken: growing past it retries the full forms. */
  steppedAt: number | null;
  /** The inline size once marked spent, the room that marking gave it included. */
  spentAt: number | null;
  /** Whether `--fit-natural` holds the inline size at the current labels' full forms. */
  measured: boolean;
}

const NATURAL = '--fit-natural';
const ROOM = 'data-fit-room';
const SPENT = 'data-fit-spent';

function hasVerticalInlineAxis(style: CSSStyleDeclaration): boolean {
  return /^(vertical|sideways)/.test(style.writingMode);
}

export function inlineClientSize(el: HTMLElement): number {
  return hasVerticalInlineAxis(getComputedStyle(el)) ? el.clientHeight : el.clientWidth;
}

export function overflowsInline(el: HTMLElement): boolean {
  return hasVerticalInlineAxis(getComputedStyle(el)) ? el.scrollHeight > el.clientHeight : el.scrollWidth > el.clientWidth;
}

const px = (v: string): number => Number.parseFloat(v) || 0;

/**
 * `el`'s inline size at the content it holds now, in the terms its own `box-sizing` sizes it in, never short of it:
 * a floor a fraction of a pixel short lets the full forms widen the box from inside the observer that restored them.
 */
function naturalInlineSize(el: HTMLElement): number {
  const style = getComputedStyle(el);
  const vertical = hasVerticalInlineAxis(style);
  const border = vertical
    ? px(style.borderTopWidth) + px(style.borderBottomWidth)
    : px(style.borderLeftWidth) + px(style.borderRightWidth);
  const client = vertical ? el.clientHeight : el.clientWidth;
  const scroll = vertical ? el.scrollHeight : el.scrollWidth;
  // The scroll size is rounded to a whole pixel; the layout size is exact once nothing overflows.
  // Both in layout px, which an ancestor transform, one flattening the box included, does not change.
  const outer = scroll > client ? scroll + 1 + border : (vertical ? layoutBoxOf(el).height : layoutBoxOf(el).width);
  if (style.boxSizing === 'border-box') return outer;
  const padding = vertical
    ? px(style.paddingTop) + px(style.paddingBottom)
    : px(style.paddingLeft) + px(style.paddingRight);
  return outer - border - padding;
}

/** Marks `el` a fit room while it holds labels, and publishes its inline size at the full forms while it shows them. */
export function prepareRoom(el: HTMLElement, room: FitRoom, depth: number, atFullForms: boolean): void {
  if (depth < 1) {
    releaseRoom(el, room);
    return;
  }
  el.setAttribute(ROOM, '');
  if (room.measured || !atFullForms) return;
  // Measured without the floor the last labels left, which a shorter set would otherwise fill out to.
  el.style.removeProperty(NATURAL);
  el.style.setProperty(NATURAL, `${naturalInlineSize(el)}px`);
  room.measured = true;
}

/** Takes every mark a fit scope put on `el` off it, and forgets what its room learned, for a scope letting go of it. */
export function releaseRoom(el: HTMLElement, room: FitRoom): void {
  el.removeAttribute(ROOM);
  el.removeAttribute(SPENT);
  el.style.removeProperty(NATURAL);
  room.steppedAt = null;
  room.spentAt = null;
  room.measured = false;
}

/** Forgets what `el`'s room learned of the old labels, so labels that may now fit are tried at their full forms. */
export function forgetRoom(el: HTMLElement | null, room: FitRoom): void {
  room.steppedAt = null;
  room.spentAt = null;
  room.measured = false;
  el?.removeAttribute(SPENT);
  el?.style.removeProperty(NATURAL);
}

/**
 * Clears a spent mark `el` has grown out of, then marks it spent where it overflows at its labels' last forms. The
 * mark otherwise stays: taking it off to measure again takes back the room it gave, which the element's resize
 * observer answers by marking it once more, without end.
 */
export function settleSpent(el: HTMLElement, room: FitRoom, atLastForms: boolean, overflows: (el: HTMLElement) => boolean): void {
  if (room.spentAt !== null && inlineClientSize(el) > room.spentAt + 0.5) {
    room.spentAt = null;
    el.removeAttribute(SPENT);
  }
  if (room.spentAt !== null || !atLastForms || !overflows(el)) return;
  el.setAttribute(SPENT, '');
  room.spentAt = inlineClientSize(el);
}
