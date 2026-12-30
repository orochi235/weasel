import { layoutBoxOf } from '@weasel-js/routing';

/** What a fit scope remembers of its element's room, as the element's size along the scope's axis, or both axes for a custom fit. */
export interface FitRoom {
  /** The size when the last step was taken: growing past it retries the full forms. */
  steppedAt: RoomSize | null;
  /** The size once marked spent, the room that marking gave it included. */
  spentAt: RoomSize | null;
  /** Whether `--fit-natural` holds the size at the current labels' full forms. */
  measured: boolean;
}

const NATURAL = '--fit-natural';
const ROOM = 'data-fit-room';
const SPENT = 'data-fit-spent';

/** The axis of an element its room runs along: the one its text runs along, or the one its lines stack along. */
export type FitAxis = 'inline' | 'block';

/** Whether `axis` of an element styled `style` runs down the page. */
const runsDown = (style: CSSStyleDeclaration, axis: FitAxis): boolean => /^(vertical|sideways)/.test(style.writingMode) === (axis === 'inline');

/** `el`'s client size along `axis`. */
export function clientSizeAlong(el: HTMLElement, axis: FitAxis): number {
  return runsDown(getComputedStyle(el), axis) ? el.clientHeight : el.clientWidth;
}

type RoomSize = number | { width: number; height: number };

export function roomSize(el: HTMLElement, axis: FitAxis, both: boolean): RoomSize {
  return both ? { width: el.clientWidth, height: el.clientHeight } : clientSizeAlong(el, axis);
}

export function outgrewRoom(el: HTMLElement, previous: RoomSize, axis: FitAxis): boolean {
  return typeof previous === 'number'
    ? clientSizeAlong(el, axis) > previous + 0.5
    : el.clientWidth > previous.width + 0.5 || el.clientHeight > previous.height + 0.5;
}

/** Whether what `el` holds overflows it along `axis`. */
export function overflowsAlong(el: HTMLElement, axis: FitAxis): boolean {
  return runsDown(getComputedStyle(el), axis) ? el.scrollHeight > el.clientHeight : el.scrollWidth > el.clientWidth;
}

const px = (v: string): number => Number.parseFloat(v) || 0;

/**
 * `el`'s size along `axis` at the content it holds now, in the terms its own `box-sizing` sizes it in, never short of it:
 * a floor a fraction of a pixel short lets the full forms widen the box from inside the observer that restored them.
 */
function naturalSize(el: HTMLElement, axis: FitAxis): number {
  const style = getComputedStyle(el);
  const down = runsDown(style, axis);
  const border = down
    ? px(style.borderTopWidth) + px(style.borderBottomWidth)
    : px(style.borderLeftWidth) + px(style.borderRightWidth);
  const client = down ? el.clientHeight : el.clientWidth;
  const scroll = down ? el.scrollHeight : el.scrollWidth;
  // The scroll size is rounded to a whole pixel; the layout size is exact once nothing overflows.
  // Both in layout px, which an ancestor transform, one flattening the box included, does not change.
  const outer = scroll > client ? scroll + 1 + border : (down ? layoutBoxOf(el).height : layoutBoxOf(el).width);
  if (style.boxSizing === 'border-box') return outer;
  const padding = down
    ? px(style.paddingTop) + px(style.paddingBottom)
    : px(style.paddingLeft) + px(style.paddingRight);
  return outer - border - padding;
}

/** Whether `el` lies on a flex line that runs along its `axis`. */
function onFlexLine(el: HTMLElement, axis: FitAxis): boolean {
  const style = getComputedStyle(el);
  const line = el.parentElement && getComputedStyle(el.parentElement);
  if (!line || !/flex$/.test(line.display) || /^(absolute|fixed)$/.test(style.position)) return false;
  // A flex row runs along the container's own inline axis, a column across it.
  return runsDown(line, line.flexDirection.startsWith('column') ? 'block' : 'inline') === runsDown(style, axis);
}

/** Whether `el` has joined or left a flex line along `axis` since its natural size was measured. */
export const lineChanged = (el: HTMLElement, room: FitRoom, axis: FitAxis): boolean =>
  room.measured && onFlexLine(el, axis) !== (el.getAttribute(ROOM) !== '');

/**
 * How `el` gets its size along `axis`: `'shared'` where a flex line gives it a share of its room by what it holds,
 * `'grown'` where the line sizes it by its own `flex-basis` or `flex-grow` instead, and `''` anywhere else.
 */
function roomKind(el: HTMLElement, axis: FitAxis): 'shared' | 'grown' | '' {
  if (!onFlexLine(el, axis)) return '';
  const style = getComputedStyle(el);
  return px(style.flexGrow) > 0 || style.flexBasis !== 'auto' ? 'grown' : 'shared';
}

/** Marks `el` a fit room while it holds labels, and publishes its size along `axis` at the full forms, and how it
 *  gets that size, while it shows them. */
export function prepareRoom(el: HTMLElement, room: FitRoom, depth: number, atFullForms: boolean, axis: FitAxis = 'inline'): void {
  if (depth < 1) {
    releaseRoom(el, room);
    return;
  }
  if (room.measured) return;
  // Measured without the size the last labels left, which a shorter set would otherwise fill out to.
  el.setAttribute(ROOM, '');
  if (!atFullForms || (!el.getClientRects().length && !el.clientWidth && !el.clientHeight)) return;
  el.style.removeProperty(NATURAL);
  const kind = roomKind(el, axis);
  el.style.setProperty(NATURAL, `${naturalSize(el, axis)}px`);
  if (kind) el.setAttribute(ROOM, kind);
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
export function settleSpent(el: HTMLElement, room: FitRoom, atLastForms: boolean, overflows: (el: HTMLElement) => boolean, axis: FitAxis = 'inline', both = false): void {
  if (room.spentAt !== null && outgrewRoom(el, room.spentAt, axis)) {
    room.spentAt = null;
    el.removeAttribute(SPENT);
  }
  if (room.spentAt !== null || !atLastForms || !overflows(el)) return;
  el.setAttribute(SPENT, '');
  room.spentAt = roomSize(el, axis, both);
}
