import { clientScaleOf } from '@weasel-js/gestures';

/** What a fit scope remembers of its element's room, as the element's own width. */
export interface FitRoom {
  /** The width when the last step was taken: growing past it retries the full forms. */
  steppedAt: number | null;
  /** The width once marked spent, the room that marking gave it included. */
  spentAt: number | null;
  /** Whether `--fit-natural` holds the width at the current labels' full forms. */
  measured: boolean;
}

const NATURAL = '--fit-natural';
const ROOM = 'data-fit-room';
const SPENT = 'data-fit-spent';

const px = (v: string): number => Number.parseFloat(v) || 0;

/**
 * `el`'s inline size at the content it holds now, in the terms its own `box-sizing` sizes it in, never short of it:
 * a floor a fraction of a pixel short lets the full forms widen the box from inside the observer that restored them.
 */
function naturalWidth(el: HTMLElement): number {
  const style = getComputedStyle(el);
  const border = px(style.borderLeftWidth) + px(style.borderRightWidth);
  // scrollWidth is rounded to a whole pixel; the box's own width is exact once nothing overflows it.
  // Both in layout px: the client rect is divided by the scale ancestor transforms give it.
  const rect = el.getBoundingClientRect();
  const outer = el.scrollWidth > el.clientWidth ? el.scrollWidth + 1 + border : rect.width / clientScaleOf(el, rect).x;
  if (style.boxSizing === 'border-box') return outer;
  return outer - border - px(style.paddingLeft) - px(style.paddingRight);
}

/** Marks `el` a fit room while it holds labels, and publishes its width at the full forms while it shows them. */
export function prepareRoom(el: HTMLElement, room: FitRoom, depth: number, atFullForms: boolean): void {
  if (depth < 1) {
    releaseRoom(el, room);
    return;
  }
  el.setAttribute(ROOM, '');
  if (room.measured || !atFullForms) return;
  // Measured without the floor the last labels left, which a shorter set would otherwise fill out to.
  el.style.removeProperty(NATURAL);
  el.style.setProperty(NATURAL, `${naturalWidth(el)}px`);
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
}

/** Clears a spent mark `el` has grown out of, then marks it spent where it overflows at its labels' last forms. */
export function settleSpent(el: HTMLElement, room: FitRoom, atLastForms: boolean, overflows: (el: HTMLElement) => boolean): void {
  if (room.spentAt !== null && el.clientWidth > room.spentAt + 0.5) {
    room.spentAt = null;
    el.removeAttribute(SPENT);
  }
  if (room.spentAt !== null || !atLastForms || !overflows(el)) return;
  el.setAttribute(SPENT, '');
  room.spentAt = el.clientWidth;
}
