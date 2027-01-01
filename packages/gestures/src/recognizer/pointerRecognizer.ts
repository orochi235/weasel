/**
 * Turns pointer samples into the gestures they add up to: a press, the drag
 * it becomes past the threshold, the click it is when released in place, the
 * double click two of those make, a long-press, and multitouch.
 *
 * It decides with its sink's answers, so it is not a pure function of its
 * input: a long-press only spends its press when something handled it.
 */
import type { EventModifiers, InputEvent, PointerButton } from '../ui/inputEvent';
import { pastDragThreshold } from '../ui/dragThreshold';
import { composeClick, type ClickMemory, type ClickObserver, type ReleaseOutcome } from './click';
import { canLongPress, createLongPressHold, type HeldPress, type RecognizerClock } from './longPressHold';
import {
  createMultiTouchEpisode, multiTouchGeometry, type EpisodeFinger, type MultiTouchEpisode, type MultiTouchGeometry, type Point,
} from './multiTouch';
import { longPressEvents, type PressFacts } from './pressFacts';
import {
  modifiersOf, pointerDownEvent, pointerMoveEvent, pointerUpEvent, pressFactsOf,
  type PointerSample, type PressSample,
} from './samples';
import { DRAG_THRESHOLD_PX } from '../ui/dragThreshold';
import { DOUBLE_CLICK_MAX_MS, DOUBLE_CLICK_MAX_PX, LONG_PRESS_MS, TAP_THRESHOLD_PX } from './thresholds';

/** Where recognized events go. */
export interface RecognizerSink {
  dispatch(ev: InputEvent): 'handled' | 'unhandled';
  /** Whether a multitouch gesture of `fingers` fingers is running, to be pumped. */
  multiTouchInFlight(fingers: number): boolean;
  /** Whether the press of `pointerId`, dispatched just before this is asked, opened a gesture that follows the pointer
   *  from there. It is then spent: no drag, click or long-press comes of it. Absent, no press does. */
  pressInFlight?(pointerId: number): boolean;
}

/** What a host hears about beyond the events themselves, to drive press feedback. */
export interface RecognizerObserver extends ClickObserver {
  /** The press being held toward a long-press, or `null` once it fires or is abandoned. */
  holdChanged?(pending: HeldPress | null): void;
  /** A long-press something handled, as itself or as its contextmenu fallback. */
  longPress?(pointerType: 'touch' | 'pen'): void;
}

/** What {@link createPointerRecognizer} needs from its host. */
export interface PointerRecognizerOptions<Place = unknown> {
  sink: RecognizerSink;
  clock: RecognizerClock;
  /**
   * Client point to world point; the identity by default. Asked as each event
   * is built rather than once per sample: an event dispatched earlier in the
   * same sample, a pinch step say, may have moved the view.
   *
   * Null where the point maps to nothing, as on a surface a transform flattens: a move there dispatches nothing, and a
   * held pointer released there ends where it last mapped.
   */
  toWorld?: (clientX: number, clientY: number) => Point | null;
  /** Client point to the space a multitouch centroid is reported in, or null as for `toWorld`. The identity by default. */
  toSurface?: (client: Point) => Point | null;
  /** Long-press hold time in ms, read at each press. Default `LONG_PRESS_MS`. */
  longPressMs?: () => number | undefined;
  /** Two clicks less than this many ms apart make a double click, read at each click. Default `DOUBLE_CLICK_MAX_MS`. */
  doubleClickMs?: () => number | undefined;
  /** Two clicks landing less than this far apart, in CSS px, make a double click. Default `DOUBLE_CLICK_MAX_PX`. */
  doubleClickPx?: () => number | undefined;
  /** Farthest a multitouch tap's fingers may travel, in CSS px. Default `TAP_THRESHOLD_PX`. */
  tapPx?: () => number | undefined;
  /** Travel in CSS px that makes a press a drag, read at each move. Default `DRAG_THRESHOLD_PX`. */
  dragPx?: () => number | undefined;
  clicks?: ClickMemory<Place>;
  /** The host's route identity for a click, read before callbacks run. */
  clickPlace?: () => Place;
  /** Whether two click places refer to the same route. Defaults to identity. */
  sameClickPlace?: (a: Place, b: Place) => boolean;
  observer?: RecognizerObserver;
  /**
   * Whether fingers held together make a multitouch gesture. Default true. False for a surface with none, such as a
   * control: each touch is then a pointer of its own, as a mouse or pen is, so a second finger's press is dispatched,
   * no multitouch event is made or claims a press, and one finger's lift or cancel leaves another's drag alone. The
   * pointer type each event reports is unchanged.
   */
  multitouch?: boolean;
}

/** A recognizer for one surface. Its host feeds it every pointer sample the surface receives. */
export interface PointerRecognizer {
  press(sample: PressSample): void;
  /** A move of any pointer, held or not. */
  move(sample: PointerSample): void;
  release(sample: PointerSample): ReleaseOutcome;
  /** A held pointer ended without a release. */
  cancel(pointerId: number): void;
  /** Cancel the entire hand without opening a gesture for the remaining fingers. A host may route each pointer's end. */
  cancelAll(route?: (pointerId: number, at: Point, end: () => void) => void): void;
  /**
   * Whether a touch or pen that armed a long-press is still held. One still
   * pending fires here, ahead of its timer: a platform that reports the hold
   * itself is reporting the same one. With `pointerId`, only that pointer's hold
   * counts and fires.
   */
  takeHold(pointerId?: number): boolean;
  heldCount(): number;
  /** A held pointer's latest client position. */
  positionOf(pointerId: number): Point | undefined;
  /** Forget every held pointer and stop timing, dispatching nothing. */
  reset(): void;
}

interface Held {
  pos: Point;
  /** Where the pointer last mapped to the world. */
  last: { clientX: number; clientY: number; world: Point };
  /** The press, withheld until movement crosses the drag threshold. Null once
   *  forwarded, spent by a long-press or a gesture opened at the press, or claimed by multitouch. */
  buffered: InputEvent | null;
  /** The pointer has traveled the drag threshold: it neither clicks nor long-presses, and the buffered press opens
   *  its drag at the first move that maps to the world. */
  crossed: boolean;
  down: PressFacts;
  pressedAt: number;
  /** The long-press time, read at the press: what its hold is timed to, and a multitouch tap it starts is held under. */
  holdMs: number;
  /** `PointerEvent.pointerType`, which a double click needs both of its clicks to share. */
  pointerType: string;
  /** A finger, the only pointer a multitouch gesture counts; none on a surface without multitouch. */
  touch: boolean;
  /** Set on a pointer that armed a long-press, for as long as it is held. */
  holdType?: 'touch' | 'pen';
  /** Any but `'primary'` only drags, or released in place, for `'secondary'`,
   *  opens the context menu; it neither clicks nor ends a click sequence. */
  button: PointerButton;
}

/** Spend every held press on a multitouch gesture, which also ends the click sequence. */
function spendPresses(held: ReadonlyMap<number, Held>, clicks: ClickMemory): void {
  for (const p of held.values()) p.buffered = null;
  clicks.last = null;
}

function multiTouchEvent(
  fingers: number,
  mods: EventModifiers,
  more: MultiTouchGeometry | { end: 'commit' | 'cancel' },
): InputEvent {
  return { kind: 'multitouch', fingers, ...modifiersOf(mods), ...more };
}

/** The held fingers. A pen or mouse held beside one is no second finger: a palm resting while drawing starts no pinch. */
const fingersOf = (held: ReadonlyMap<number, Held>): Map<number, Held> => new Map([...held].filter(([, p]) => p.touch));

const positionsOf = (held: ReadonlyMap<number, Held>): Map<number, Point> =>
  new Map([...held].map(([id, p]) => [id, p.pos]));

/** The hand as a multitouch episode reads it, before its presses are spent. */
const episodeFingers = (hand: ReadonlyMap<number, Held>): Map<number, EpisodeFinger> =>
  new Map([...hand].map(([id, p]) => [id, { pos: p.pos, pressedAt: p.pressedAt, holdMs: p.holdMs, fresh: p.buffered !== null }]));

/** The held pointers' geometry, with the centroid in surface space; null while that maps to nothing. */
function heldGeometry(held: ReadonlyMap<number, Held>, toSurface: (client: Point) => Point | null): MultiTouchGeometry | null {
  const g = multiTouchGeometry(positionsOf(held).values());
  const centroid = toSurface(g.centroid);
  return centroid && { ...g, centroid };
}

/**
 * Whether `rec` is still the press held under `id`. The sink and the observer are called synchronously and may reset
 * the recognizer or cancel a pointer and press it again under the same id, so work on a press after one of those calls
 * asks this first: the id alone may name a replacement.
 */
const owns = (held: ReadonlyMap<number, Held>, id: number, rec: Held): boolean => held.get(id) === rec;

/** A hold that lasted: a long-press, or the contextmenu it falls back to. Nothing, for a press no longer held. */
function fireLongPress(
  held: ReadonlyMap<number, Held>, id: number, rec: Held, sink: RecognizerSink, observer: RecognizerObserver,
  clicks: ClickMemory,
): void {
  if (!owns(held, id, rec)) return;
  const evs = longPressEvents(rec.down);
  let result = sink.dispatch(evs.longpress);
  if (!owns(held, id, rec)) return;
  if (result === 'unhandled') result = sink.dispatch(evs.contextmenu);
  if (result === 'unhandled' || !owns(held, id, rec)) return;
  // The press is spent: its release must not click, nor a later move open a
  // drag, nor the next click count as a second one.
  rec.buffered = clicks.last = null;
  if (rec.holdType) observer.longPress?.(rec.holdType);
}

/**
 * Whether any held pointer armed a long-press, firing each one still pending ahead of its timer. The presses held when
 * asked: one a callback presses meanwhile is not the hold being taken.
 */
function takeHolds(
  held: ReadonlyMap<number, Held>, hold: ReturnType<typeof createLongPressHold>, fire: (id: number, rec: Held) => void,
  only?: number,
): boolean {
  let holding = false;
  for (const [id, rec] of [...held]) {
    if (!rec.holdType || (only !== undefined && id !== only)) continue;
    holding = true;
    if (!hold.pendingFor(id)) continue;
    hold.cancel(id);
    fire(id, rec);
  }
  return holding;
}

/** Each threshold as its option says at the moment of reading, else its constant. */
function thresholdsOf<Place>(opts: PointerRecognizerOptions<Place>) {
  return {
    longPressMs: (): number => opts.longPressMs?.() ?? LONG_PRESS_MS,
    tapPx: (): number => opts.tapPx?.() ?? TAP_THRESHOLD_PX,
    dragPx: (): number => opts.dragPx?.() ?? DRAG_THRESHOLD_PX,
    doubleClick: () => ({
      maxMs: opts.doubleClickMs?.() ?? DOUBLE_CLICK_MAX_MS,
      maxPx: opts.doubleClickPx?.() ?? DOUBLE_CLICK_MAX_PX,
    }),
  };
}

/** When a sample's input happened, on `clock`'s timeline. */
function sampleTime(clock: RecognizerClock): (s: PointerSample) => number {
  return (s) => {
    const now = clock.now();
    const t = s.timeStamp;
    return t !== undefined && t > 0 && t <= now ? t : now;
  };
}

/** A finger of `before` held ones lifting: it ends their multitouch gesture, and a hand of two that tapped taps. */
function liftFinger(before: number, s: PointerSample, sink: RecognizerSink, touches: MultiTouchEpisode, at: number): void {
  if (before >= 2) sink.dispatch(multiTouchEvent(before, s, { end: 'commit' }));
  touches.lifted(s.pointerId, { x: s.clientX, y: s.clientY });
  if (before !== 2) return;
  const fingers = touches.finish(at);
  if (fingers !== null && !s.unseen) sink.dispatch({ kind: 'multitouchtap', fingers, ...modifiersOf(s) });
}

/** Build a recognizer holding no pointers. It touches no DOM: time and timers come from `opts.clock`. */
export function createPointerRecognizer<Place = unknown>(opts: PointerRecognizerOptions<Place>): PointerRecognizer {
  const { sink, clock, observer = {}, toSurface = (p) => p, multitouch = true } = opts;
  const world = (s: PointerSample): Point | null => (opts.toWorld ? opts.toWorld(s.clientX, s.clientY) : { x: s.clientX, y: s.clientY });
  /** `s` where it maps, or where `rec` last did; null for an unheld pointer that maps to nothing. */
  const endingAt = (s: PointerSample, rec: Held | undefined): { s: PointerSample; world: Point } | null => {
    const w = world(s);
    if (w) return { s, world: w };
    return rec ? { s: { ...s, clientX: rec.last.clientX, clientY: rec.last.clientY }, world: rec.last.world } : null;
  };
  const clicks: ClickMemory<Place> = opts.clicks ?? { last: null };
  const held = new Map<number, Held>();
  const { longPressMs, tapPx, dragPx, doubleClick } = thresholdsOf(opts);
  const touches = createMultiTouchEpisode(tapPx);
  const hold = createLongPressHold(clock, (pending) => { observer.holdChanged?.(pending); });
  const fingers = () => fingersOf(held);
  /** Report a hand of `count` where it is now, if it maps; whether it did. */
  const reportHand = (count: number, mods: EventModifiers): boolean => {
    const at = heldGeometry(fingers(), toSurface);
    if (at) sink.dispatch(multiTouchEvent(count, mods, at));
    return at !== null;
  };
  /** The current hand's opening event is still owed: its centroid mapped to nothing when it formed. */
  let openingOwed = false;
  /** A new hand of `count` formed: open its gesture, or owe the opening to the first move where it maps. */
  const openHand = (count: number, mods: EventModifiers): void => { openingOwed = !reportHand(count, mods); };
  const happenedAt = sampleTime(clock);

  // MULTI-POINTER POLICY: multitouch takes every finger that has not already
  // committed to a gesture, by clearing its buffered press. One that already
  // opened a drag, or a gesture at its press, has no buffer left to claim, so it survives the second
  // finger: yanking it from someone who rested a palm is worse than letting it finish.
  const claimForMultiTouch = (s: PointerSample): void => {
    const hand = fingers();
    for (const id of hand.keys()) hold.cancel(id);
    // The hold's observer may have changed the hand; whatever did so dispatched for the hand it left.
    if (fingers().size !== hand.size || [...hand].some(([id, rec]) => !owns(held, id, rec))) return;
    touches.join(episodeFingers(hand));
    spendPresses(hand, clicks);
    openHand(hand.size, s);
  };

  const recognizer: PointerRecognizer = {
    press(s) {
      // A press on a pointer still held means its release was lost: end that one first.
      if (held.has(s.pointerId)) recognizer.cancel(s.pointerId);
      const down = pressFactsOf(s);
      const ev = { ...pointerDownEvent(s), pressId: down.pressId };
      const button = s.pointerButton ?? 'primary';
      const rec: Held = {
        pos: { x: s.clientX, y: s.clientY }, last: { clientX: s.clientX, clientY: s.clientY, world: { x: s.x, y: s.y } }, buffered: ev, crossed: false, down, pressedAt: happenedAt(s), holdMs: longPressMs(),
        pointerType: s.pointerType, touch: multitouch && s.pointerType === 'touch', button,
      };
      held.set(s.pointerId, rec);
      if (button !== 'primary') return;
      const hand = rec.touch ? fingers().size : 0;
      // The press dispatches twice, to disjoint spec kinds: now for
      // `pointerDown` bindings, and buffered for `drag`. A second finger's is
      // withheld, or it would act under the pinch it belongs to.
      if (hand < 2) {
        sink.dispatch({ ...ev, stage: 'press' });
        if (sink.pressInFlight?.(s.pointerId)) rec.buffered = clicks.last = null;
        if (!owns(held, s.pointerId, rec)) return;
      }
      if (canLongPress(s.pointerType) && held.size === 1) {
        rec.holdType = s.pointerType;
        if (rec.buffered) {
          hold.arm(
            { pointerId: s.pointerId, pointerType: s.pointerType, press: rec.down, startedAt: clock.now(), duration: rec.holdMs },
            () => { fireLongPress(held, s.pointerId, rec, sink, observer, clicks); },
          );
        }
      }
      if (hand >= 2) claimForMultiTouch(s);
    },

    move(s) {
      // Travel is measured in client space, so it counts where the point maps to nothing as well.
      let rec = held.get(s.pointerId);
      const to = { x: s.clientX, y: s.clientY };
      if (rec) rec.pos = to;
      if (rec?.touch) touches.moved(s.pointerId, to);
      if (rec?.buffered && !rec.crossed && pastDragThreshold(rec.down, s, dragPx())) {
        rec.crossed = true;
        if (rec.button === 'primary') clicks.last = null;
        hold.cancel(s.pointerId);
        if (!owns(held, s.pointerId, rec)) rec = undefined;
      }
      let at = world(s);
      if (!at) return;
      // The buffered press goes out before the move: it opens the drag the moves pump, at the first move that maps.
      if (rec?.buffered && rec.crossed) {
        const press = rec.buffered;
        rec.buffered = null;
        sink.dispatch(press);
        // A drag that reset the recognizer, or pressed this pointer anew, took it: the move goes on as an unheld one's.
        if (!owns(held, s.pointerId, rec)) rec = undefined;
        at = world(s);
      }
      const hand = rec?.touch ? fingers().size : 0;
      if (hand >= 2 && (openingOwed || sink.multiTouchInFlight(hand))) {
        if (reportHand(hand, s)) openingOwed = false;
        at = world(s);
      }
      if (!at) return;
      if (rec) rec.last = { clientX: s.clientX, clientY: s.clientY, world: at };
      sink.dispatch(pointerMoveEvent(s, at));
    },

    release(s) {
      if (s.unseen) clicks.last = null;
      const rec = held.get(s.pointerId);
      // A pointer never pressed here takes no part in what the held ones are doing.
      if (rec) {
        const before = rec.touch ? fingers().size : 0;
        hold.cancel(s.pointerId);
        held.delete(s.pointerId);
        if (rec.touch) liftFinger(before, s, sink, touches, happenedAt(s));
        // The fingers still down go on as a gesture of their own, as one landing starts a new one.
        if (before > 2) openHand(before - 1, s);
        else if (before === 2) openingOwed = false;
      }
      const lifted = endingAt(s, rec);
      if (lifted) sink.dispatch(pointerUpEvent(lifted.s, lifted.world));
      // A press still buffered and not crossed never traveled the drag threshold, and nothing
      // else spent it. Without this, a tool binding `click` but not `drag`
      // would click on the release of a drag clear across the canvas.
      if (s.unseen || !rec?.buffered || rec.crossed) return {};
      if (rec.button === 'secondary') sink.dispatch(longPressEvents(rec.down).contextmenu);
      if (rec.button !== 'primary') return {};
      const at = endingAt(s, rec)!;
      const up = {
        target: s.target, clientX: at.s.clientX, clientY: at.s.clientY, world: { x: at.world.x, y: at.world.y }, ...modifiersOf(s),
      };
      return composeClick(rec.down, up, rec.pointerType, clicks, () => happenedAt(s), (ev) => sink.dispatch(ev), observer, doubleClick(), opts.clickPlace?.(), opts.sameClickPlace);
    },

    cancel(pointerId) {
      const rec = held.get(pointerId);
      if (!rec) return;
      const before = rec.touch ? fingers().size : 0;
      held.delete(pointerId);
      hold.cancel(pointerId);
      if (rec.button === 'primary') clicks.last = null;
      // A cancel carries no modifiers of its own, so these are the press's.
      if (before >= 2) sink.dispatch(multiTouchEvent(before, rec.down, { end: 'cancel' }));
      if (before > 2) openHand(before - 1, rec.down);
      else if (before === 2) openingOwed = false;
      if (rec.touch) touches.abandon();
      sink.dispatch({ kind: 'pointercancel', pointerId, ...modifiersOf(rec.down) });
    },

    cancelAll(route) {
      const canceled = [...held];
      if (canceled.length === 0) return;
      const hand = fingers();
      const first = hand.values().next().value;
      held.clear();
      openingOwed = false;
      clicks.last = null;
      touches.abandon();
      hold.cancel();
      if (hand.size >= 2 && first) sink.dispatch(multiTouchEvent(hand.size, first.down, { end: 'cancel' }));
      for (const [pointerId, rec] of canceled) {
        const end = () => { sink.dispatch({ kind: 'pointercancel', pointerId, ...modifiersOf(rec.down) }); };
        if (route) route(pointerId, rec.pos, end);
        else end();
      }
    },

    takeHold: (pointerId) => takeHolds(held, hold, (id, rec) => { fireLongPress(held, id, rec, sink, observer, clicks); }, pointerId),

    heldCount: () => held.size,
    positionOf: (pointerId) => held.get(pointerId)?.pos,
    reset() {
      openingOwed = false;
      hold.cancel();
      held.clear();
      touches.abandon();
    },
  };
  return recognizer;
}
