/** A press released in place: its click, and the double click a second one makes. */
import type { InputEvent } from '../ui/inputEvent';
import type { Point } from './multiTouch';
import { clickEvents, type PressFacts, type ReleaseFacts } from './pressFacts';
import { DOUBLE_CLICK_MAX_MS, DOUBLE_CLICK_MAX_PX } from './thresholds';

/**
 * The click a double click would follow. Held by the host rather than the
 * recognizer when it has to outlive one: a host that rebuilds its recognizer
 * between two clicks would otherwise drop the double click.
 */
export interface ClickMemory<Place = unknown> {
  /** `pointerType` is the `PointerEvent.pointerType` that clicked: only a click of the same type follows it. */
  last: { t: number; clientX: number; clientY: number; pointerType: string; place?: Place } | null;
}

/** Told of clicks without competing for them, as a binding would. */
export interface ClickObserver {
  /** After the click was dispatched, so whatever its binding changed is readable. */
  click?(world: Point): void;
  /** Before the double click is dispatched, whichever binding then handles it. */
  doubleClick?(world: Point): void;
}

/** What a release composed. `doubleClick` is absent unless one was dispatched. */
export interface ReleaseOutcome {
  doubleClick?: 'handled' | 'unhandled';
}

/** Two clicks of one pointer type make a double click when less than both of these apart, the second no earlier than
 *  the first. */
export interface DoubleClickLimits {
  maxMs: number;
  maxPx: number;
}

/** `pointerType` is the press's: a pen tap and a mouse click are one click each, never a double click. */
export function composeClick<Place>(
  down: PressFacts,
  up: ReleaseFacts,
  pointerType: string,
  clicks: ClickMemory<Place>,
  now: () => number,
  dispatch: (ev: InputEvent) => 'handled' | 'unhandled',
  observer: ClickObserver,
  limits: DoubleClickLimits = { maxMs: DOUBLE_CLICK_MAX_MS, maxPx: DOUBLE_CLICK_MAX_PX },
  place?: Place,
  samePlace: (a: Place, b: Place) => boolean = Object.is,
): ReleaseOutcome {
  const evs = clickEvents(down, up);
  const { world } = up;
  dispatch(evs.click);
  observer.click?.(world);

  const t = now();
  const prev = clicks.last;
  // A click dated before the one it would follow, as an unstamped release handled late makes the next one look,
  // follows nothing: only an interval from zero up to the window does.
  const follows = prev !== null
    && prev.pointerType === pointerType
    && (place === undefined || prev.place === undefined ? place === prev.place : samePlace(prev.place, place))
    && t - prev.t >= 0 && t - prev.t < limits.maxMs
    && Math.hypot(up.clientX - prev.clientX, up.clientY - prev.clientY) < limits.maxPx;
  if (!follows) {
    clicks.last = { t, clientX: up.clientX, clientY: up.clientY, pointerType, ...(place === undefined ? {} : { place }) };
    return {};
  }
  observer.doubleClick?.(world);
  const doubleClick = dispatch(evs.doubleclick);
  // Start over, so a third click composes nothing with the second.
  clicks.last = null;
  return { doubleClick };
}
