/**
 * What a host feeds the pointer recognizer, one per pointer event, and the
 * pump events each becomes.
 */
import type {
  BodyKind, BodyTarget, DoubleClickBody, EventModifiers, InputEvent, PointerButton, PointerDownEvent, PointerSampleStylus,
} from '../ui/inputEvent';
import { stylusOf } from '../ui/stylus';
import type { Point } from './multiTouch';
import { pressedOn, type PressFacts } from './pressFacts';

/** One pointer event, in client space. */
export interface PointerSample extends EventModifiers, PointerSampleStylus {
  pointerId: number;
  clientX: number;
  clientY: number;
  /** What the originating event was aimed at. */
  target?: unknown;
  /**
   * When the input happened, on the recognizer clock's timeline: a DOM event's
   * `timeStamp` beside `performance.now()`. The windows between two inputs are
   * measured on it, so a long task that delays an event's handling does not
   * widen them. Read as the clock's `now()` when absent, 0, or ahead of it.
   */
  timeStamp?: number;
  /** On a release: one the page never saw, read off a later move with no button held, so where the button came up is
   *  unknown and the point is where the pointer came back. */
  unseen?: boolean;
}

/** A pointer going down, with what the host found under it. */
export interface PressSample extends PointerSample {
  /** The world point the host hit-tested at. */
  x: number;
  y: number;
  /** `PointerEvent.pointerType`. `canLongPress` says which types arm a long-press. */
  pointerType: string;
  /** Absent is `'primary'`. See `PointerDownEvent.pointerButton`. */
  pointerButton?: PointerButton;
  affordance?: unknown;
  bodyTarget?: BodyTarget;
  bodyKind?: BodyKind;
  /** What a double click this press completes lands on, where not the body hit. */
  doubleClickBody?: DoubleClickBody;
}

export function modifiersOf(e: EventModifiers): EventModifiers {
  return { altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey };
}

let nextPressId = 0;

export function pressFactsOf(s: PressSample): PressFacts & { pressId: number } {
  return {
    pressId: ++nextPressId,
    target: s.target,
    clientX: s.clientX,
    clientY: s.clientY,
    world: { x: s.x, y: s.y },
    ...modifiersOf(s),
    ...pressedOn(s),
    ...(s.doubleClickBody !== undefined ? { doubleClickBody: s.doubleClickBody } : {}),
  };
}

const at = (s: PointerSample, world: Point) => ({
  pointerId: s.pointerId, x: world.x, y: world.y, clientX: s.clientX, clientY: s.clientY, ...modifiersOf(s),
});

/** The `drag` copy of a press, as the recognizer buffers it: what a host asks
 *  `resolveOnly` with to learn whether a press would drag before taking it. */
export function pointerDownEvent(s: PressSample): PointerDownEvent {
  return {
    kind: 'pointerdown', target: s.target, pointerType: s.pointerType, ...at(s, s), ...stylusOf(s), ...pressedOn(s),
    ...(s.doubleClickBody !== undefined ? { doubleClickBody: s.doubleClickBody } : {}),
    ...(s.pointerButton !== undefined && s.pointerButton !== 'primary' ? { pointerButton: s.pointerButton } : {}),
  };
}

export function pointerMoveEvent(s: PointerSample, world: Point): InputEvent {
  return { kind: 'pointermove', ...at(s, world), ...stylusOf(s) };
}

export function pointerUpEvent(s: PointerSample, world: Point): InputEvent {
  return { kind: 'pointerup', ...at(s, world), ...(s.unseen === true ? { unseen: true } : {}) };
}
