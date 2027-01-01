import type { Dispatcher } from '../contract/dispatcherApi';
import { dispatcherWatch } from '../records/dispatcherWatch';

/** What tracking reads: each thunk answers for the hook's latest render. */
export interface TrackedSources {
  /** Every live dispatcher. */
  dispatchers(): Dispatcher[];
  /** Hear that `dispatchers` may answer differently. Returns the unsubscribe. */
  dispatchersChanged(listener: () => void): () => void;
  requestRedraw(): void;
}

/**
 * The dispatchers a listener set repaints for and ends at teardown: the live list, and any an event ran on that left
 * it with a gesture still held. Dispatcher-only overlays (marquee, lasso) repaint on nothing else, and the event that
 * closes a gesture still has to clear its overlay. One that left the list is let go once its gestures end, at the next
 * change to the list or the next event, whichever comes first.
 */
export function trackDispatchers(src: TrackedSources, changed: () => void, disposed: () => boolean) {
  const redraw = dispatcherWatch(() => {
    src.requestRedraw();
    changed();
  });
  redraw.sync(src.dispatchers());
  const used = new Set<Dispatcher>();
  /** Let go of each dispatcher used that left `live` and holds no gesture, but `using`, which an event is about to run
   *  on, and watch `live` and the rest. */
  const watch = (live: readonly Dispatcher[], using?: Dispatcher): void => {
    for (const d of used) if (d !== using && !live.includes(d) && d.inFlight().size === 0) used.delete(d);
    if (using) used.add(using);
    redraw.sync([...new Set([...live, ...used])]);
  };
  const unsubscribe = src.dispatchersChanged(() => {
    if (!disposed()) watch(src.dispatchers());
  });
  return {
    /** Reconcile at input time so a view can replace its registration during a render. */
    uses(d?: Dispatcher): boolean {
      let live = src.dispatchers();
      for (const previous of [...used]) {
        if (live.includes(previous)) continue;
        used.delete(previous);
        if (previous.inFlight().size === 0) continue;
        previous.cancelAll('cancel', { keepUi: true });
        if (disposed()) return false;
        live = src.dispatchers();
      }
      const allowed = d !== undefined && live.includes(d);
      watch(live, allowed ? d : undefined);
      return allowed;
    },
    /** Stop hearing the live list change. The watch stays, so a re-bind's cancel clears the overlay it leaves. */
    unsubscribe,
    /** Every dispatcher a cancel-everything has to reach. */
    reach: (): Set<Dispatcher> => new Set([...src.dispatchers(), ...[...used].filter((d) => d.inFlight().size > 0)]),
    stop: (): void => { redraw.stop(); },
  };
}
