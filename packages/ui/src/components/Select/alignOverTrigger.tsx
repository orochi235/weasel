import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { LONG_PRESS_MS, pastDragThreshold } from '@weasel-js/gestures';
import { useLocale } from 'react-aria';
import { useKitSetting } from '@weasel-js/react';
import {
  geometryOf, matchOf, measuredElements, nudgeOver, revealingScroll, sameGeometry, type Nudge, type OverGeometry,
} from './overGeometry';
import s from './Select.module.css';

export type { Nudge };

/** Where, when and with what pointer the trigger was pressed, held only until that pointer lifts. */
export type Press = { x: number; y: number; at: number; pointerId: number; pointerType: string };

export const NO_NUDGE: Nudge = { offset: 0, crossOffset: 0 };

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
  const round = useRef(newRound());
  // How far the list was scrolled when its row was last brought into view. A settled list the user has scrolled since
  // is measured as if it had not been, or a later render would chase the row with the whole popover.
  const revealedAt = useRef(0);
  useGeometryTicks(triggerRef, markerRef);
  const alignedRef = useMarkCleared();
  const { direction } = useLocale();
  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const popover = markerRef.current?.closest<HTMLElement>('[data-weasel-overlay]');
    if (!trigger || !popover) return;
    alignedRef.current = popover;
    const value = trigger.querySelector(`.${s.value}`);
    // Nothing chosen yet, so there is no row that belongs over the trigger —
    // and putting an arbitrary one under the pointer arms it. A select showing
    // its placeholder hangs its list below, like any other dropdown.
    const label = popover.querySelector(`[data-selected] .${s.optionLabel}`);
    if (!value || !label) {
      round.current = newRound();
      delete popover.dataset.align;
      // By identity: `Select` lets only `BELOW` itself flip, and an over nudge can equal it in numbers.
      if (applied !== BELOW) onMeasure(BELOW);
      return;
    }

    const match = matchOf(trigger, popover, label);
    popover.dataset.align = match.align;
    const seen = geometryOf({ trigger, value, popover, label, tabled: match.tabled });
    const { list } = seen;
    const at = round.current;
    const renewed = renewRound(at, popover, seen);
    if (renewed === 'rows' || (renewed && list && !scrolledFrom(list, revealedAt.current))) at.settled = false;
    if (at.passes > 3) {
      at.settled = true;
      return;
    }

    // React Aria scrolls the selected row into view a frame after this, which would carry it off the trigger;
    // scrolled here first, the row is measured where it will be shown and React Aria finds nothing to do.
    if (list && !at.settled) {
      list.scrollTop = revealingScroll(label, list, list.scrollTop, seen.scaleY);
      revealedAt.current = list.scrollTop;
    } else if (list && renewed) {
      revealedAt.current = revealingScroll(label, list, revealedAt.current, seen.scaleY);
    }
    const next = nudgeOver(seen, match, revealedAt.current, direction === 'rtl');
    if (Math.abs(next.offset - applied.offset) < 0.5 && Math.abs(next.crossOffset - applied.crossOffset) < 0.5) {
      at.settled = true;
      return;
    }
    at.passes += 1;
    at.movedAt = performance.now();
    onMeasure(next);
  });

  useKeepOpeningRelease(triggerRef, pressRef);

  return <span ref={markerRef} hidden />;
}

/** How long after its last move a list has stopped negotiating with its own placement. */
const QUIET_MS = 500;

/**
 * One round of measuring and moving an open list. A measurement that settles takes two passes, one to place the list
 * and one to confirm; the cap on them is what keeps a list whose own placement changes its measurement from
 * renegotiating forever.
 */
interface Round {
  passes: number;
  /** Settled, the list is the user's to scroll: it is no longer brought back to its selected row. */
  settled: boolean;
  movedAt: number;
  /** The rows' text and the selected row the round began on. Read from the list itself, as a children list or inline
   *  `options` is a new object on every render of its parent. */
  rows: string | null;
  chosen: Element | null;
  /** The geometry it began on: what no placement of the list changes, and each of the list's own since the last quiet. */
  outer: readonly number[];
  lists: (readonly number[])[];
}

const newRound = (): Round => ({ passes: 0, settled: false, movedAt: -Infinity, rows: null, chosen: null, outer: [], lists: [] });

/** Starts `round` over where the list or what it is placed against has changed, saying which: `'rows'` for other rows
 *  or another selected one, `'geometry'` for the same ones laid out anew. */
function renewRound(round: Round, popover: HTMLElement, seen: OverGeometry): 'rows' | 'geometry' | undefined {
  const rows = popover.textContent;
  const chosen = popover.querySelector('[data-selected]');
  const fresh = round.chosen !== chosen || round.rows !== rows;
  const moved = !sameGeometry(round.outer, seen.outer);
  // Capped to the room it has, a list can gain a scrollbar and lay its rows out anew, so a layout it has already had
  // starts nothing until it has been still a while.
  const quiet = performance.now() - round.movedAt > QUIET_MS;
  const last = round.lists.at(-1);
  const relaid = !last || !sameGeometry(last, seen.inner);
  const back = !quiet && round.lists.some((l) => sameGeometry(l, seen.inner));
  if (!fresh && !moved && (!relaid || back)) return undefined;
  round.lists = fresh || moved || quiet ? [seen.inner] : [...round.lists, seen.inner];
  Object.assign(round, { rows, chosen, outer: seen.outer, passes: 0 });
  return fresh ? 'rows' : 'geometry';
}

/** Whether the user has scrolled `list` away from `at`, or as near it as the list still reaches. */
function scrolledFrom(list: HTMLElement, at: number): boolean {
  return Math.abs(list.scrollTop - Math.min(at, Math.max(0, list.scrollHeight - list.clientHeight))) >= 1;
}

/** Renders on every change to what a list over its trigger is measured from, for those React renders nothing for: a
 *  font or an image loading in either, and the window or the visual viewport resized or panned, on which React Aria
 *  moves the popover without rendering what is in it. */
function useGeometryTicks(triggerRef: RefObject<HTMLElement | null>, markerRef: RefObject<HTMLElement | null>): void {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const sizes = useRef<{ observer: ResizeObserver; watched: Set<Element> } | null>(null);
  useEffect(() => {
    const view = triggerRef.current?.ownerDocument.defaultView as (Window & typeof globalThis) | null | undefined;
    if (!view) return;
    const viewport = view.visualViewport;
    view.addEventListener('resize', tick);
    viewport?.addEventListener('resize', tick);
    viewport?.addEventListener('scroll', tick);
    if (view.ResizeObserver) sizes.current = { observer: new view.ResizeObserver(tick), watched: new Set() };
    return () => {
      view.removeEventListener('resize', tick);
      viewport?.removeEventListener('resize', tick);
      viewport?.removeEventListener('scroll', tick);
      sizes.current?.observer.disconnect();
      sizes.current = null;
    };
  }, [triggerRef]);
  useEffect(() => {
    if (!sizes.current) return;
    const { observer, watched } = sizes.current;
    const now = new Set(measuredElements(triggerRef.current, markerRef.current?.closest('[data-weasel-overlay]')));
    for (const el of watched) if (!now.has(el)) observer.unobserve(el);
    // eslint-disable-next-line weasel/effect-cleanup -- kept across renders; the effect above disconnects it
    for (const el of now) if (!watched.has(el)) observer.observe(el);
    sizes.current.watched = now;
  });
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
