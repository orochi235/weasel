import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { LONG_PRESS_MS, pastDragThreshold } from '@weasel-js/gestures';
import { useLocale } from 'react-aria';
import { useKitSetting } from '@weasel-js/react';
import { blockFrame, realRect } from '../../overlays/blockFrame';
import listbox from './listbox.module.css';
import s from './Select.module.css';

export type Nudge = { offset: number; crossOffset: number };

/** Where, when and with what pointer the trigger was pressed, held only until that pointer lifts. */
export type Press = { x: number; y: number; at: number; pointerId: number; pointerType: string };

export const NO_NUDGE: Nudge = { offset: 0, crossOffset: 0 };

/** The gap kept between a list and the viewport edge — React Aria's own
 *  `containerPadding` default. */
const EDGE = 12;

/** React Aria's own resting place for a popover: hanging under its trigger. */
export const BELOW: Nudge = { offset: 8, crossOffset: 0 };

/**
 * Lands the list so its selected row covers the trigger: same text column,
 * same line. The shift is handed back as the popover's own `offset` and
 * `crossOffset` rather than a transform, so React Aria keeps owning the
 * position and still holds the list inside the viewport.
 *
 * Measuring needs the list rendered, and the correction is applied by setting
 * state from a layout effect — React finishes that pass before the browser
 * paints, so the list is never seen at the uncorrected position.
 */
export function AlignOverTrigger({
  triggerRef,
  pressRef,
  applied,
  onMeasure,
}: {
  triggerRef: RefObject<HTMLButtonElement | null>;
  pressRef: RefObject<Press | null>;
  applied: Nudge;
  onMeasure: (next: Nudge) => void;
}) {
  // React Aria positions the popover but hands out no ref to it, so the
  // element is reached from inside: this marker's own parent.
  const markerRef = useRef<HTMLSpanElement>(null);
  // A measurement that settles takes two passes — one to place the list, one
  // to confirm. A cap is what keeps a list whose own placement changes its
  // measurement from renegotiating forever.
  const passes = useRef(0);
  // Settled, the list is the user's to scroll: it is no longer brought back to its selected row.
  const settled = useRef(false);
  // How far the list was scrolled when its row was last brought into view. A settled list the user has scrolled since
  // is measured as if it had not been, or a later render would chase the row with the whole popover.
  const revealedAt = useRef(0);
  // The rows' text and the selected row as last measured: a change to either restarts the passes, since the row to
  // land has moved or is another. Read from the list itself, as a children list or inline `options` is a new object
  // on every render of its parent. A resize restarts them too, keeping the list's scroll.
  const measured = useRef<{ rows: string | null; chosen: Element | null; resizes: number } | null>(null);
  const resizes = useViewportResizes(triggerRef);
  const alignedRef = useMarkCleared();
  const { direction } = useLocale();
  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const popover = markerRef.current?.closest<HTMLElement>('[data-weasel-overlay]');
    if (!trigger || !popover) return;
    alignedRef.current = popover;
    const rows = popover.textContent;
    const chosen = popover.querySelector('[data-selected]');
    const last = measured.current;
    measured.current = { rows, chosen, resizes };
    if (!last || last.rows !== rows || last.chosen !== chosen) settled.current = false;
    if (!last || last.rows !== rows || last.chosen !== chosen || last.resizes !== resizes) passes.current = 0;
    const value = trigger.querySelector(`.${s.value}`);
    // Nothing chosen yet, so there is no row that belongs over the trigger —
    // and putting an arbitrary one under the pointer arms it. A select showing
    // its placeholder hangs its list below, like any other dropdown.
    const label = popover.querySelector(`[data-selected] .${s.optionLabel}`);
    if (!value || !label) {
      delete popover.dataset.align;
      // By identity: `Select` lets only `BELOW` itself flip, and an over nudge can equal it in numbers.
      if (applied !== BELOW) onMeasure(BELOW);
      return;
    }
    if (passes.current > 3) {
      settled.current = true;
      return;
    }

    const { tabled, centered, toRight, align } = matchOf(trigger, popover, label);
    popover.dataset.align = align;

    // Stated against each element's own box rather than measured as a gap to
    // close: React Aria repositions after this effect, so what is on screen
    // now is a frame behind, and a correction read off it would be applied to
    // a position that has already moved — the shift compounds every pass.
    // `bottom start` puts the list's top at the trigger's bottom and their
    // start edges together, the start read from the locale as React Aria reads it.
    // Measured in client px, applied in the px of the box the list is drawn in,
    // which a `transform: scale()` or `zoom` above it makes differ.
    const { scaleX, scaleY } = blockFrame(popover);
    // React Aria scrolls the selected row into view a frame after this, which would carry it off the trigger;
    // scrolled here first, the row is measured where it will be shown and React Aria finds nothing to do.
    const list = label.closest<HTMLElement>('[role=listbox]');
    if (!settled.current) {
      revealRow(label, scaleY);
      revealedAt.current = list?.scrollTop ?? 0;
    }
    const box = popover.getBoundingClientRect();
    const seat = trigger.getBoundingClientRect();
    const row = label.getBoundingClientRect();
    const scrolled = ((list?.scrollTop ?? 0) - revealedAt.current) * scaleY;
    const shown = value.getBoundingClientRect();
    const rowSpan = tabled ? labelRect(label) : row;
    const shownSpan = tabled ? labelRect(value) : shown;
    // React Aria holds the list inside the viewport across the trigger but not
    // along it, and `offset` moves it along: the selected row sits on the
    // trigger only as far as the rest of the list still fits on screen. A list
    // placed in an overlay frame is held to the frame's part of the viewport.
    const frame = popover.closest('[data-weasel-overlay-frame]');
    const view = visibleSpan(trigger.ownerDocument, frame ? realRect(frame) : undefined);
    const over = shown.top + shown.height / 2 - seat.top - (row.top + scrolled + row.height / 2 - box.top) - seat.height;
    // React Aria caps the popover to the room below its top, shrinking the list in it: what has to fit is the list
    // at its full height, or a list capped once is never lifted to show the rest.
    const lowest = view.bottom - EDGE * scaleY - fullHeight(popover, box, scaleY) - seat.bottom;
    const highest = view.top + EDGE * scaleY - seat.bottom;
    const next = {
      offset: Math.max(highest, Math.min(over, lowest)) / scaleY,
      crossOffset: ((centered
        ? shownSpan.left + shownSpan.width / 2 - (rowSpan.left + rowSpan.width / 2 - box.left)
        : toRight ? shownSpan.right - (rowSpan.right - box.left) : shownSpan.left - (rowSpan.left - box.left))
        - (direction === 'rtl' ? seat.right - box.width : seat.left)) / scaleX,
    };
    if (Math.abs(next.offset - applied.offset) < 0.5 && Math.abs(next.crossOffset - applied.crossOffset) < 0.5) {
      settled.current = true;
      return;
    }
    passes.current += 1;
    onMeasure(next);
  });

  useKeepOpeningRelease(triggerRef, pressRef);

  return <span ref={markerRef} hidden />;
}

/** How the selected row is matched to the trigger's value, and the edge the list sets its rows on. The trigger's own
 *  text alignment decides which edge the two labels are matched on, and the list follows it so the selected row reads
 *  as the trigger with the others unfolded around it. */
function matchOf(trigger: HTMLElement, popover: HTMLElement, label: Element): {
  tabled: boolean; centered: boolean; toRight: boolean; align: 'center' | 'start' | 'end';
} {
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

/** A count of the resizes of the window holding `triggerRef`, and of its visual viewport, rendering on each: React Aria
 *  moves the popover on one without rendering what is in it, and a nudge clamped to the old viewport is stale. */
function useViewportResizes(triggerRef: RefObject<HTMLElement | null>): number {
  const [count, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const view = triggerRef.current?.ownerDocument.defaultView;
    if (!view) return;
    view.addEventListener('resize', bump);
    view.visualViewport?.addEventListener('resize', bump);
    return () => {
      view.removeEventListener('resize', bump);
      view.visualViewport?.removeEventListener('resize', bump);
    };
  }, [triggerRef]);
  return count;
}

/** Where to keep the popover a layout effect marks `data-align`, the mark taken off when the caller unmounts while
 *  the popover stays, as a switch to `popup='below'` does. */
function useMarkCleared(): RefObject<HTMLElement | null> {
  const aligned = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => () => {
    if (aligned.current) delete aligned.current.dataset.align;
  }, []);
  return aligned;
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

/** Scrolls the list holding `label` the least that shows all of its row, as React Aria's `scrollIntoView` does. */
function revealRow(label: Element, scaleY: number): void {
  const row = label.closest('[role=option]') ?? label;
  const list = label.closest<HTMLElement>('[role=listbox]');
  if (!list) return;
  const port = list.getBoundingClientRect();
  const top = port.top + list.clientTop * scaleY;
  const bottom = top + list.clientHeight * scaleY;
  const r = row.getBoundingClientRect();
  if (r.top >= top && r.bottom <= bottom) return;
  const start = r.top - top;
  const end = r.bottom - bottom;
  list.scrollTop += (Math.abs(start) <= Math.abs(end) ? start : end) / scaleY;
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

function useKeepOpeningRelease(triggerRef: RefObject<HTMLButtonElement | null>, pressRef: RefObject<Press | null>) {
  // The list covers the trigger, so the release that ends the click opening it
  // lands on a row — and a row selects on release, which shuts the list again
  // before it has been seen. A click is a press and a release in the same
  // place: that one is the opening gesture and belongs to the trigger, and the
  // list keeps every release after it. Press, hold, drag and release still
  // picks a row, which is the gesture a list over its trigger is for.
  const dragPx = useKitSetting('gestures.dragPx');
  const holdMs = useKitSetting('gestures.longPressMs') ?? LONG_PRESS_MS;
  const limits = useRef({ dragPx, holdMs });
  useLayoutEffect(() => {
    limits.current = { dragPx, holdMs };
  });
  useEffect(() => {
    const doc = triggerRef.current?.ownerDocument;
    // Only a press still held when the list opened is the one that opened it; one already lifted is someone else's.
    const press = pressRef.current;
    // React Aria opens a select on a touch's release, so that release is spent before the list exists.
    if (!doc || !press || press.pointerType === 'touch') return;
    const disarm = () => {
      doc.removeEventListener('pointerup', onUp, true);
      doc.removeEventListener('pointercancel', onCancel, true);
    };
    // A canceled press has no release to keep: the pointer's next one is a new click's.
    const onCancel = (e: PointerEvent) => {
      if (e.pointerId === press.pointerId) disarm();
    };
    const onUp = (e: PointerEvent) => {
      // Another pointer's release, with this one still down, is not the click's.
      if (e.pointerId !== press.pointerId) return;
      disarm();
      if (performance.now() - press.at > limits.current.holdMs) return;
      if (pastDragThreshold({ clientX: press.x, clientY: press.y }, e, limits.current.dragPx)) return;
      e.preventDefault();
      e.stopPropagation();
      // Stopped short of the row, the release also misses every document listener waiting for this pointer to
      // lift, the trigger's own press among them: tell them it is over.
      doc.dispatchEvent(new PointerEvent('pointercancel', { pointerId: e.pointerId, pointerType: e.pointerType, bubbles: true }));
    };
    // eslint-disable-next-line no-restricted-syntax -- the press began before the list opened, so there is no event to follow; both compare its pointer
    doc.addEventListener('pointerup', onUp, true);
    // eslint-disable-next-line no-restricted-syntax -- as the listener above
    doc.addEventListener('pointercancel', onCancel, true);
    return disarm;
  }, [triggerRef, pressRef]);
}

/** The trigger's press, held until its pointer lifts, and the `onPointerDown` that records it. */
export function useTriggerPress(): [RefObject<Press | null>, (e: ReactPointerEvent) => void] {
  const pressRef = useRef<Press | null>(null);
  // Takes the listeners of the press still held off the window, when another press starts or the trigger unmounts.
  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  const onPress = useCallback((e: ReactPointerEvent) => {
    release.current?.();
    const press = { x: e.clientX, y: e.clientY, at: performance.now(), pointerId: e.pointerId, pointerType: e.pointerType };
    pressRef.current = press;
    const view = e.currentTarget.ownerDocument.defaultView;
    // On the window, so it hears the lift after every listener on the document has.
    const lifted = (up: PointerEvent) => {
      if (up.pointerId !== press.pointerId) return;
      release.current?.();
      if (pressRef.current === press) pressRef.current = null;
    };
    const stop = () => {
      view?.removeEventListener('pointerup', lifted);
      view?.removeEventListener('pointercancel', lifted);
      if (release.current === stop) release.current = null;
    };
    release.current = stop;
    // eslint-disable-next-line no-restricted-syntax -- on the window, after every listener on the document; compares the pointer
    view?.addEventListener('pointerup', lifted);
    // eslint-disable-next-line no-restricted-syntax -- as the listener above
    view?.addEventListener('pointercancel', lifted);
  }, []);
  return [pressRef, onPress];
}
