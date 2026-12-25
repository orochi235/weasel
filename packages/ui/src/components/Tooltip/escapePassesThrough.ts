import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { focusedElementOf } from '@weasel-js/gestures';

/** Whether keyboard focus in `doc`, or in a shadow root of it, is on the open tooltip's trigger: the element itself,
 *  not one that only shares its description. */
function focusOnTrigger(doc: Document, trigger: Element | null | undefined): boolean {
  if (!trigger) return false;
  const active = doc.activeElement;
  return active === trigger || focusedElementOf(active) === trigger;
}

/** An Escape on its way through the document: the stops made on it there and not yet counted off or made. */
interface HeldEscape {
  users: number;
  stops: number;
  stop: () => void;
  restore: () => void;
}

const holds = new WeakMap<KeyboardEvent, HeldEscape>();

function release(event: KeyboardEvent, hold: HeldEscape): void {
  if (holds.get(event) !== hold) return;
  holds.delete(event);
  hold.restore();
  if (hold.stops > 0) hold.stop();
}

/** Makes every stop still held on `event` now, keeping the hold for the stops to come. */
function settle(event: KeyboardEvent, hold: HeldEscape): void {
  if (holds.get(event) !== hold || hold.stops === 0) return;
  hold.stops = 0;
  hold.stop();
}

function holdEscape(event: KeyboardEvent): HeldEscape {
  const existing = holds.get(event);
  if (existing) {
    existing.users += 1;
    return existing;
  }
  const own = Object.getOwnPropertyDescriptor(event, 'stopPropagation');
  const hold: HeldEscape = {
    users: 1,
    stops: 0,
    stop: event.stopPropagation.bind(event),
    restore: () => {
      if (own) Object.defineProperty(event, 'stopPropagation', own);
      else delete (event as { stopPropagation?: unknown }).stopPropagation;
    },
  };
  // Each stop settles on its own: react-aria's is counted off synchronously, as it closes the tooltip right after
  // stopping, and any other is made in the microtask after the listener that made it. A native dispatch runs that
  // before the next listener or node, so the stop holds where it was made; a scripted one runs it after the dispatch,
  // where nothing re-renders in between and `after` settles it first.
  event.stopPropagation = () => {
    hold.stops += 1;
    queueMicrotask(() => settle(event, hold));
  };
  holds.set(event, hold);
  queueMicrotask(() => {
    // Native dispatch can run a microtask between listeners: the hold then lasts until `after` or, should it never
    // come, past the dispatch, only to give the event its own stopPropagation back.
    if (event.eventPhase === 0) release(event, hold);
    else if (holds.get(event) === hold) {
      setTimeout(() => {
        if (holds.get(event) !== hold) return;
        holds.delete(event);
        hold.restore();
      }, 0);
    }
  });
  return hold;
}

/**
 * While a tooltip is open, react-aria stops every Escape at the document, to close it. For an Escape pressed away
 * from the trigger, this drops that one stop: the tooltip still closes, and the key still reaches where it was
 * pressed. Every other stop made on it holds, from the listener after the one that made it.
 *
 * React-aria's listener is registered in a passive effect of `TooltipTrigger`'s child, so it falls between one
 * registered in a layout effect here and one in a passive effect here. The first holds back each stop made after
 * it, the second makes them, less the one the trigger's own listener made: that listener closes the tooltip right
 * after its stop, which the returned callback, called as the tooltip closes, counts off.
 */
export function useEscapePassesThrough(open: boolean, trigger: RefObject<RefObject<Element | null> | null>): () => void {
  const held = useRef<WeakRef<KeyboardEvent> | null>(null);
  // No dependencies: react-aria registers its listener again on every render of its trigger, so the two here are
  // registered again around it.
  useLayoutEffect(() => {
    if (!open) return;
    const before = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || focusOnTrigger(e.currentTarget as Document, trigger.current?.current)) return;
      holdEscape(e);
      held.current = new WeakRef(e);
    };
    // eslint-disable-next-line no-restricted-syntax -- react-aria listens on the global document, whatever document its trigger is in
    document.addEventListener('keydown', before, true);
    return () => document.removeEventListener('keydown', before, true);
  });
  useEffect(() => {
    if (!open) return;
    const after = (event: KeyboardEvent) => {
      if (held.current?.deref() !== event) return;
      held.current = null;
      const pending = holds.get(event);
      if (!pending) return;
      pending.users -= 1;
      if (pending.users === 0) release(event, pending);
    };
    // eslint-disable-next-line no-restricted-syntax -- as the listener above
    document.addEventListener('keydown', after, true);
    return () => document.removeEventListener('keydown', after, true);
  });
  return useCallback(() => {
    const event = held.current?.deref();
    const pending = event && holds.get(event);
    if (pending && pending.stops > 0) pending.stops -= 1;
  }, []);
}
