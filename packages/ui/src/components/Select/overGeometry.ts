import { blockFrame, realRect } from '../../overlays/blockFrame';
import listbox from './listbox.module.css';
import s from './Select.module.css';

export type Nudge = { offset: number; crossOffset: number };

/** The gap kept between a list and the viewport edge — React Aria's own
 *  `containerPadding` default. */
const EDGE = 12;

/** How a list's selected row is matched to the trigger's value. */
interface Match {
  tabled: boolean;
  centered: boolean;
  toRight: boolean;
  /** The edge the list sets its rows on. */
  align: 'center' | 'start' | 'end';
}

/** How the selected row is matched to the trigger's value, and the edge the list sets its rows on. The trigger's own
 *  text alignment decides which edge the two labels are matched on, and the list follows it so the selected row reads
 *  as the trigger with the others unfolded around it. */
export function matchOf(trigger: HTMLElement, popover: HTMLElement, label: Element): Match {
  const style = getComputedStyle(trigger);
  const align = style.getPropertyValue('--wzl-select-align').trim();
  const rtlText = style.direction === 'rtl';
  // A list with icons sets every row from its start, so there the selected row's label lands on the value's.
  const tabled = popover.querySelector(`.${listbox.optionIcon}`) !== null;
  const centered = !tabled && align === 'center';
  const toRight = tabled ? rtlText : align === 'right' || (align === 'end' && !rtlText) || ((align === 'start' || align === '') && rtlText);
  const rtlList = getComputedStyle(label).direction === 'rtl';
  return { tabled, centered, toRight, align: centered ? 'center' : toRight !== rtlList ? 'end' : 'start' };
}

/** An open list and the trigger it goes over, as drawn now, in client px. */
export interface OverGeometry {
  scaleX: number;
  scaleY: number;
  box: DOMRect;
  seat: DOMRect;
  shown: DOMRect;
  shownSpan: DOMRect;
  row: DOMRect;
  rowSpan: DOMRect;
  /** The vertical span the list may fill. */
  view: { top: number; bottom: number };
  /** The popover's height with its list uncapped. */
  full: number;
  list: HTMLElement | null;
  scrollTop: number;
  /** What the list is placed against, which no placement of it changes. */
  outer: readonly number[];
  /** The list's own layout, wherever it is placed or scrolled to. */
  inner: readonly number[];
}

export function geometryOf({ trigger, value, popover, label, tabled }: {
  trigger: HTMLElement; value: Element; popover: HTMLElement; label: Element; tabled: boolean;
}): OverGeometry {
  // Measured in client px, applied in the px of the box the list is drawn in,
  // which a `transform: scale()` or `zoom` above it makes differ.
  const { scaleX, scaleY } = blockFrame(popover);
  const list = label.closest<HTMLElement>('[role=listbox]');
  const box = popover.getBoundingClientRect();
  const seat = trigger.getBoundingClientRect();
  const row = label.getBoundingClientRect();
  const shown = value.getBoundingClientRect();
  const rowSpan = tabled ? labelRect(label) : row;
  const shownSpan = tabled ? labelRect(value) : shown;
  // React Aria holds the list inside the viewport across the trigger but not
  // along it, and `offset` moves it along: the selected row sits on the
  // trigger only as far as the rest of the list still fits on screen. A list
  // placed in an overlay frame is held to the frame's part of the viewport.
  const frame = popover.closest('[data-weasel-overlay-frame]');
  const view = visibleSpan(trigger.ownerDocument, frame ? realRect(frame) : undefined);
  const full = fullHeight(popover, box, scaleY);
  const scrollTop = list?.scrollTop ?? 0;
  const rowTop = row.top + scrollTop * scaleY - (list?.getBoundingClientRect() ?? box).top;
  return {
    scaleX, scaleY, box, seat, shown, shownSpan, row, rowSpan, view, full, list, scrollTop,
    outer: [
      seat.left, seat.top, seat.width, seat.height, shown.left, shown.top, shown.width, shown.height,
      shownSpan.left, shownSpan.width, view.top, view.bottom, scaleX * 100, scaleY * 100,
    ],
    inner: [rowTop, row.left - box.left, row.width, row.height, rowSpan.left - box.left, rowSpan.width, full, box.width],
  };
}

/** Whether two measurements agree to the half px a list is placed to. */
export function sameGeometry(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.5);
}

/** The popover offsets that put the selected row on the trigger's value, with the list scrolled to `revealedAt`. */
export function nudgeOver(g: OverGeometry, { centered, toRight }: Match, revealedAt: number, rtlLocale: boolean): Nudge {
  const { scaleX, scaleY, box, seat, shown, shownSpan, rowSpan, view } = g;
  const rowTop = g.row.top + (g.scrollTop - revealedAt) * scaleY;
  // Stated against each element's own box rather than measured as a gap to
  // close: React Aria repositions after this effect, so what is on screen
  // now is a frame behind, and a correction read off it would be applied to
  // a position that has already moved — the shift compounds every pass.
  // `bottom start` puts the list's top at the trigger's bottom and their
  // start edges together, the start read from the locale as React Aria reads it.
  const over = shown.top + shown.height / 2 - seat.top - (rowTop + g.row.height / 2 - box.top) - seat.height;
  // React Aria caps the popover to the room below its top, shrinking the list in it: what has to fit is the list
  // at its full height, or a list capped once is never lifted to show the rest.
  const lowest = view.bottom - EDGE * scaleY - g.full - seat.bottom;
  const highest = view.top + EDGE * scaleY - seat.bottom;
  return {
    offset: Math.max(highest, Math.min(over, lowest)) / scaleY,
    crossOffset: ((centered
      ? shownSpan.left + shownSpan.width / 2 - (rowSpan.left + rowSpan.width / 2 - box.left)
      : toRight ? shownSpan.right - (rowSpan.right - box.left) : shownSpan.left - (rowSpan.left - box.left))
      - (rtlLocale ? seat.right - box.width : seat.left)) / scaleX,
  };
}

/** Every element whose size a list's place over its trigger is measured from, in `trigger` and in `popover`. */
export function measuredElements(trigger: Element | null, popover: Element | null | undefined): Element[] {
  if (!trigger || !popover) return [];
  const cells = `.${s.optionLabel}, .${listbox.optionText}, .${listbox.optionIcon}`;
  return [
    trigger,
    ...trigger.querySelectorAll(`.${s.value}, .${s.value} :is(${cells})`),
    ...popover.querySelectorAll('[role=listbox], [role=listbox] > *, [role=group] > *'),
    ...popover.querySelectorAll(`[data-selected] :is(${cells})`),
  ];
}

/** How tall `popover`, drawn as `box`, would stand in client px with its list at the list's own full height. */
function fullHeight(popover: HTMLElement, box: DOMRect, scaleY: number): number {
  const list = popover.querySelector<HTMLElement>('[role=listbox]');
  if (!list) return box.height;
  const cs = getComputedStyle(list);
  const cap = parseFloat(cs.maxHeight);
  const max = Number.isNaN(cap) ? Infinity : cap;
  const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
  const edgeY = list.offsetHeight - list.clientHeight;
  const full = cs.boxSizing === 'border-box'
    ? Math.min(list.scrollHeight + edgeY, max)
    : Math.min(list.scrollHeight - padY, max) + padY + edgeY;
  return box.height + (full - list.offsetHeight) * scaleY;
}

/** The scroll nearest `from` at which `list` shows all of the row holding `label`, as React Aria's `scrollIntoView`
 *  would leave it. */
export function revealingScroll(label: Element, list: HTMLElement, from: number, scaleY: number): number {
  const row = (label.closest('[role=option]') ?? label).getBoundingClientRect();
  const top = (row.top - list.getBoundingClientRect().top) / scaleY - list.clientTop + list.scrollTop;
  const start = top - from;
  const end = start + row.height / scaleY - list.clientHeight;
  if (start >= 0 && end <= 0) return from;
  return from + (Math.abs(start) <= Math.abs(end) ? start : end);
}

/** Where the label cell of `el` is drawn. A list holding icons sets each icon against the end of its column, beside its
 *  label, as the trigger does, so matching labels lines up icons of any width too. */
function labelRect(el: Element): DOMRect {
  return (el.querySelector(`.${listbox.optionText}`) ?? el).getBoundingClientRect();
}

/** The vertical span a list may fill: the visual viewport, as React Aria holds it to, within `frame` if given.
 *  The visual viewport is shorter than the layout one under an on-screen keyboard or a pinch zoom. */
function visibleSpan(doc: Document, frame?: { top: number; bottom: number }): { top: number; bottom: number } {
  const vv = doc.defaultView?.visualViewport;
  const top = vv ? vv.offsetTop : 0;
  const bottom = vv ? vv.offsetTop + vv.height : doc.documentElement.clientHeight;
  return frame ? { top: Math.max(top, frame.top), bottom: Math.min(bottom, frame.bottom) } : { top, bottom };
}
