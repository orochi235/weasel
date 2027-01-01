/** Something outside React whose changes a paint reads — a mode registry, a
 *  scoping lookup. A notification repaints the canvas; the listener takes no
 *  arguments and the returned function unsubscribes. */
export interface RedrawSource {
  subscribe(listener: () => void): () => void;
}

/** Anything a layer draws that may be a {@link RedrawSource}. */
export type MaybeRedrawSource = { subscribe?: RedrawSource['subscribe'] };

/** The `subscribe` for a layer that draws `sources`: it notifies whenever any
 *  of them does. A source that throws on subscribe undoes the ones before it;
 *  one that throws on unsubscribe still lets the rest unsubscribe, then its
 *  error is rethrown. A thunk is read when the subscription is made; a layer
 *  whose list changes after that wants {@link liveSources}. */
export function subscribeToSources(
  sources: readonly MaybeRedrawSource[] | (() => readonly MaybeRedrawSource[]),
): RedrawSource['subscribe'] {
  return (listener) => {
    const entry: Listening = { listener, offs: new Map(), closed: false };
    attach(entry, new Set(typeof sources === 'function' ? sources() : sources));
    return () => close(entry);
  };
}

/** A subscription that follows a layer's sources as they change. */
export interface LiveSources {
  subscribe: RedrawSource['subscribe'];
  /** Move every listener onto `list`, the sources the layer is about to draw:
   *  subscribe those that appeared, unsubscribe those that left. Does nothing
   *  when the list holds the same sources as before or nobody is subscribed.
   *  Called from `draw`, it misses nothing, since a source is not on screen
   *  until a draw reads it. */
  reconcile(list: readonly MaybeRedrawSource[]): void;
}

/** One listener's subscriptions, by source. */
interface Listening {
  listener: () => void;
  closed: boolean;
  offs: Map<MaybeRedrawSource, () => void>;
}

/** Run every `off`, then rethrow the first that threw. */
function offAll(offs: Iterable<() => void>): void {
  let failure: { error: unknown } | undefined;
  for (const off of offs) {
    try { off(); } catch (error) { failure ??= { error }; }
  }
  if (failure) throw failure.error;
}

function close(entry: Listening): void {
  entry.closed = true;
  const offs = [...entry.offs.values()];
  entry.offs.clear();
  offAll(offs);
}

/** Subscribe `to`'s sources that `entry` does not hold yet; a throw undoes
 *  this call's subscriptions and goes on. */
function attach(entry: Listening, to: ReadonlySet<MaybeRedrawSource>): void {
  if (entry.closed) return;
  const added = new Map<MaybeRedrawSource, () => void>();
  try {
    for (const source of to) {
      if (entry.offs.has(source) || !source.subscribe) continue;
      added.set(source, source.subscribe(entry.listener));
      if (entry.closed) break;
    }
  } catch (error) {
    try { offAll(added.values()); } catch { /* the subscribe failure is the one to report */ }
    throw error;
  }
  if (entry.closed) offAll(added.values());
  else for (const [source, off] of added) entry.offs.set(source, off);
}

/** Unsubscribe `entry` from the sources it holds that `to` lacks. */
function detach(entry: Listening, to: ReadonlySet<MaybeRedrawSource>): void {
  const offs: (() => void)[] = [];
  for (const [source, off] of entry.offs) {
    if (to.has(source)) continue;
    entry.offs.delete(source);
    offs.push(off);
  }
  offAll(offs);
}

const sameSources = (a: readonly MaybeRedrawSource[], b: readonly MaybeRedrawSource[]): boolean =>
  a.length === b.length && a.every((source, i) => source === b[i]);

/** The subscription for a layer that reads `read()` live: `subscribe` takes
 *  the list as it stands, and `reconcile` moves every listener onto the list
 *  a draw hands it. Sources compare by identity; one listed twice is
 *  subscribed once. Errors are handled as {@link subscribeToSources}'s. */
export function liveSources(read: () => readonly MaybeRedrawSource[]): LiveSources {
  const listening = new Set<Listening>();
  /** The list every listener is subscribed to, or null when none is or a reconcile failed partway. */
  let attached: readonly MaybeRedrawSource[] | null = null;

  const reconcile = (list: readonly MaybeRedrawSource[]): void => {
    if (listening.size === 0 || (attached !== null && sameSources(attached, list))) return;
    attached = null;
    const to = new Set(list);
    let failure: { error: unknown } | undefined;
    for (const entry of listening) {
      try { detach(entry, to); } catch (error) { failure ??= { error }; }
      try { attach(entry, to); } catch (error) { failure ??= { error }; }
    }
    if (failure) throw failure.error;
    if (listening.size > 0) attached = [...list];
  };

  return {
    subscribe(listener) {
      const list = read();
      reconcile(list);
      const entry: Listening = { listener, offs: new Map(), closed: false };
      attach(entry, new Set(list));
      listening.add(entry);
      attached ??= [...list];
      return () => {
        if (!listening.delete(entry)) return;
        if (listening.size === 0) attached = null;
        close(entry);
      };
    },
    reconcile,
  };
}
