/** Something outside React whose changes a paint reads — a mode registry, a
 *  scoping lookup. A notification repaints the canvas; the listener takes no
 *  arguments and the returned function unsubscribes. */
export interface RedrawSource {
  subscribe(listener: () => void): () => void;
}

/** The `subscribe` for a layer that draws `sources`: it notifies whenever any
 *  of them does. A thunk is read when the subscription is made. A source that
 *  throws on subscribe undoes the ones before it; one that throws on
 *  unsubscribe still lets the rest unsubscribe, then its error is rethrown. */
export function subscribeToSources(
  sources: readonly { subscribe?: RedrawSource['subscribe'] }[]
    | (() => readonly { subscribe?: RedrawSource['subscribe'] }[]),
): RedrawSource['subscribe'] {
  return (listener) => {
    const list = typeof sources === 'function' ? sources() : sources;
    const offs: (() => void)[] = [];
    const offAll = () => {
      let failure: { error: unknown } | undefined;
      for (const off of offs.splice(0)) {
        try { off(); } catch (error) { failure ??= { error }; }
      }
      if (failure) throw failure.error;
    };
    try {
      for (const l of list) if (l.subscribe) offs.push(l.subscribe(listener));
    } catch (error) {
      try { offAll(); } catch { /* the subscribe failure is the one to report */ }
      throw error;
    }
    return offAll;
  };
}
