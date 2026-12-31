import { useEffect, useSyncExternalStore } from 'react';
import type { AudioEngine } from '@weasel-js/audio';
import { useDepRegistry } from '@weasel-js/routing/react';
import type { NewBooking } from './bookings';
import { bookClick } from './click';

const noSubscribe = () => () => {};

interface SnapClickProps {
  /** The engine, while sound is on. */
  engine: AudioEngine | null;
  /** Where each click booked is logged. */
  record: (booking: NewBooking) => void;
}

/**
 * Clicks each time a drag's snap takes hold, as a child of the canvas, where the canvas's deps are in scope. The
 * canvas's snap session says on the `snapReadout` dep's store whether a snap holds the drag, so `held()` going from
 * false to true is a snap taking hold.
 */
// --8<-- [start:snap-click]
export function SnapClick({ engine, record }: SnapClickProps) {
  const deps = useDepRegistry();
  // The dep answers a new object on each read; the store inside it is the canvas's one store.
  const store = useSyncExternalStore(deps.subscribe ?? noSubscribe, () => deps.get('snapReadout')?.store ?? null);
  useEffect(() => {
    if (!store || !engine) return;
    let held = store.held();
    return store.subscribe(() => {
      const click = store.held() && !held ? bookClick(engine) : null;
      if (click) record(click);
      held = store.held();
    });
  }, [store, engine, record]);
  return null;
}
// --8<-- [end:snap-click]
