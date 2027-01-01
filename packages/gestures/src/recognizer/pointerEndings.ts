import type { EventModifiers, InputEvent } from '../ui/inputEvent';
import { composeClick, type ClickMemory, type DoubleClickLimits } from './click';
import type { createLongPressHold } from './longPressHold';
import type { MultiTouchEpisode, MultiTouchGeometry, Point } from './multiTouch';
import type { Held, PointerRecognizer, PointerRecognizerOptions, RecognizerObserver, RecognizerSink } from './pointerRecognizer';
import { longPressEvents } from './pressFacts';
import { modifiersOf, pointerUpEvent, type PointerSample } from './samples';

export function multiTouchEvent(
  fingers: number,
  mods: EventModifiers,
  more: MultiTouchGeometry | { end: 'commit' | 'cancel' },
): InputEvent {
  return { kind: 'multitouch', fingers, ...modifiersOf(mods), ...more };
}

/** A finger of `before` held ones lifting: it ends their multitouch gesture, and a hand of two that tapped taps. */
function liftFinger(before: number, s: PointerSample, sink: RecognizerSink, touches: MultiTouchEpisode, at: number): void {
  if (before >= 2) sink.dispatch(multiTouchEvent(before, s, { end: 'commit' }));
  touches.lifted(s.pointerId, { x: s.clientX, y: s.clientY });
  if (before !== 2) return;
  const fingers = touches.finish(at);
  if (fingers !== null && !s.unseen) sink.dispatch({ kind: 'multitouchtap', fingers, ...modifiersOf(s) });
}

export function pointerEndings<Place>(state: {
  opts: PointerRecognizerOptions<Place>;
  held: Map<number, Held>;
  hold: ReturnType<typeof createLongPressHold>;
  fingers: () => Map<number, Held>;
  touches: MultiTouchEpisode;
  endingAt: (sample: PointerSample, rec: Held | undefined) => { s: PointerSample; world: Point } | null;
  happenedAt: (sample: PointerSample) => number;
  clicks: ClickMemory<Place>;
  observer: RecognizerObserver;
  doubleClick: () => DoubleClickLimits;
  openHand: (count: number, mods: EventModifiers) => void;
  closeHand: () => void;
}): Pick<PointerRecognizer, 'release' | 'cancel' | 'cancelAll'> {
  const { opts, held, hold, fingers, touches, endingAt, happenedAt, clicks, observer, doubleClick, openHand, closeHand } = state;
  const { sink } = opts;
  return {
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
        else if (before === 2) closeHand();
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
      else if (before === 2) closeHand();
      if (rec.touch) touches.abandon();
      sink.dispatch({ kind: 'pointercancel', pointerId, ...modifiersOf(rec.down) });
    },

    cancelAll(route) {
      const canceled = [...held];
      if (canceled.length === 0) return;
      const hand = fingers();
      const first = hand.values().next().value;
      held.clear();
      closeHand();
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

  };
}
