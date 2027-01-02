import { outsideViewport, type VisibleRaf, useVisibleRaf, type VisibleRafOptions } from '@weasel-js/react';
import { useCallback, useEffect, useRef } from 'react';
import type { ClockRegistry, ClockTarget } from './registry';
import type { ClockHandle } from './types';

/** A clock the loop syncs, and the targets its registrations name, as of the
 *  registry's last change. */
interface Entry {
  handle: ClockHandle;
  shared: boolean;
  targets: readonly ClockTarget[];
}

const entriesOf = (registry: ClockRegistry): Entry[] =>
  Array.from(registry.all(), (handle) => ({
    handle,
    shared: handle === registry.shared,
    targets: registry.targets(handle),
  }));

/** Whether `target` is an element, of this window or another's: a popout's elements fail `instanceof Element`. */
const isElement = (target: object | null): target is Element =>
  target !== null && (target as { nodeType?: unknown }).nodeType === 1;

/** Whether `el` cannot be seen: outside its window's viewport, or in a document that is hidden. */
const unseen = (el: Element, seen: ReadonlyMap<Element, boolean>): boolean =>
  seen.get(el) === false || el.ownerDocument.hidden;

/** Whether the clock has no visible target. Shared, targetless, and unresolved registrations follow the opener. */
function outOfSight(entry: Entry, seen: ReadonlyMap<Element, boolean>): boolean {
  const ownHidden = typeof document !== 'undefined' && document.hidden;
  if (entry.shared || entry.targets.length === 0) return ownHidden;
  return entry.targets.every((target) => {
    const el = target();
    return isElement(el) ? unseen(el, seen) : ownHidden;
  });
}

/** The element the loop takes its frames and its gate from: none while this window's document is visible, else a
 *  target in view in another window's document that is not hidden, so clocks shown only in a popout run on its
 *  frames while the opener is hidden. */
function frameTarget(entries: readonly Entry[], seen: ReadonlyMap<Element, boolean>): Element | null {
  const own = typeof document === 'undefined' ? null : document;
  if (own === null || !own.hidden) return null;
  for (const { shared, targets } of entries) {
    if (shared) continue;
    for (const target of targets) {
      const el = target();
      if (isElement(el) && el.ownerDocument !== own && !unseen(el, seen)) return el;
    }
  }
  return null;
}

/** How often a sleeping loop looks for a new element under a target whose clock it skipped while playing. */
const TARGET_WATCH_MS = 250;

/** Whether a playing clock the sleeping loop skipped is out of sight no longer, as when a target is replaced by an
 *  element not yet observed or comes to resolve to nothing. */
function surfaced(entries: readonly Entry[], seen: ReadonlyMap<Element, boolean>): boolean {
  return entries.some(
    (entry) => !entry.handle.clock.inert && !entry.shared && entry.targets.length > 0 && !outOfSight(entry, seen),
  );
}

function waitsForTarget(entry: Entry, seen: ReadonlyMap<Element, boolean>): boolean {
  return !entry.shared && !entry.handle.clock.inert && entry.targets.some((target) => isElement(target())) && outOfSight(entry, seen);
}

/** The intersection observers watching the targets: one per document, made from that document's own window, so a
 *  target in a popout is judged against the popout's viewport. */
interface Observers {
  /** The observer for `el`'s document as it stands, made on first asking; null where that window has none. */
  of(el: Element): IntersectionObserver | null;
  /** Which observer watches each element. */
  readonly watching: Map<Element, IntersectionObserver>;
  /** Lets go of the observers that watch nothing. */
  prune(): void;
  disconnect(): void;
}

function createObservers(
  report: (entries: IntersectionObserverEntry[], io: IntersectionObserver) => void,
  shown: () => void,
): Observers {
  const byDoc = new Map<Document, IntersectionObserver>();
  const watching = new Map<Element, IntersectionObserver>();
  // The loop's own gate hears only the document it runs on, so each target's document is heard here too: a window
  // shown again wakes the loop, which then judges its clocks by it.
  const forget = (doc: Document, io: IntersectionObserver): void => {
    io.disconnect();
    doc.removeEventListener('visibilitychange', shown);
    byDoc.delete(doc);
  };
  return {
    watching,
    of(el) {
      const doc = el.ownerDocument;
      const io = byDoc.get(doc);
      if (io) return io;
      const Observer = doc.defaultView?.IntersectionObserver ?? globalThis.IntersectionObserver;
      if (Observer === undefined) return null;
      const made: IntersectionObserver = new Observer((entries) => report(entries, made));
      byDoc.set(doc, made);
      doc.addEventListener('visibilitychange', shown);
      return made;
    },
    prune() {
      const used = new Set(watching.values());
      for (const [doc, io] of byDoc) if (!used.has(io)) forget(doc, io);
    },
    disconnect() {
      for (const [doc, io] of byDoc) forget(doc, io);
      watching.clear();
    },
  };
}

/** Has an observer watch every element a registration names, each by its own document's, and lets go of the rest,
 *  and of one adopted into another document since; `named` is scratch, reused across calls. */
function syncObserved(
  entries: readonly Entry[],
  observers: Observers | null,
  seen: Map<Element, boolean>,
  named: Set<Element>,
): void {
  if (!observers) return;
  named.clear();
  for (const { targets } of entries) {
    for (const target of targets) {
      const el = target();
      if (isElement(el)) named.add(el);
    }
  }
  let dropped = false;
  for (const el of seen.keys()) {
    const io = observers.watching.get(el);
    if (named.has(el) && io === observers.of(el)) continue;
    io?.unobserve(el);
    observers.watching.delete(el);
    seen.delete(el);
    dropped = true;
  }
  for (const el of named) {
    if (seen.has(el)) continue;
    const io = observers.of(el);
    if (!io) continue;
    // Read by its place until the observer first reports, which can come after a frame has run.
    seen.set(el, !outsideViewport(el));
    io.observe(el);
    observers.watching.set(el, io);
  }
  if (dropped) observers.prune();
}

/**
 * The one frame loop for every clock in a registry: syncs each clock that is not
 * inert, and sleeps once every clock is, until one wakes. A clock registered with
 * a target is skipped, and rebased, while no target of it can be seen: each is
 * out of its window's viewport or in a hidden document. A clock counts no time
 * from before it joins the loop, as when a registration that shadowed its id is
 * released. Shaped like a blits `ticker`, so one could take its place.
 *
 * The loop runs while any document showing one of its clocks is visible. It runs
 * on this window's frames, and while this window's document is hidden, on the
 * frames of a popout showing a clock in view; every clock is rebased as the
 * frames move from one window to another, whose timestamps count from another
 * origin. A clock that is shared, or registered with no target, counts as seen
 * wherever it is, so it runs only while this window's document is visible.
 *
 * `options` supplies the frame clock, for tests.
 */
export function useClockLoop(
  registry: ClockRegistry,
  options?: Pick<VisibleRafOptions, 'requestFrame' | 'cancelFrame'>,
): void {
  const seen = useRef(new Map<Element, boolean>());
  const named = useRef(new Set<Element>());
  const observers = useRef<Observers | null>(null);
  const entries = useRef<readonly Entry[]>([]);
  const watch = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The clock the last frame came from; undefined before the first. */
  const source = useRef<Document | VisibleRafOptions['requestFrame'] | null>(undefined);

  const armWatch = useCallback(function arm(request: () => void): void {
    if (watch.current !== null || !entries.current.some((entry) => waitsForTarget(entry, seen.current))) return;
    watch.current = setTimeout(() => {
      watch.current = null;
      syncObserved(entries.current, observers.current, seen.current, named.current);
      if (surfaced(entries.current, seen.current)) request();
      else arm(request);
    }, TARGET_WATCH_MS);
  }, []);

  const loop: VisibleRaf = useVisibleRaf(
    (timestamp, loop) => {
      syncObserved(entries.current, observers.current, seen.current, named.current);
      // Each window's timestamps count from its own time origin. Where the frames move to another window, this frame
      // may still be the old window's, so every clock is rebased and none synced to it: the next frame, on the new
      // window's clock, only records the time.
      const from = options?.requestFrame ?? frameTarget(entries.current, seen.current)?.ownerDocument ?? null;
      const previous = source.current;
      source.current = from;
      if (previous !== undefined && from !== previous) {
        for (const { handle } of entries.current) handle.clock.rebase();
        if (typeof previous !== 'function' && typeof from !== 'function') {
          loop.request();
          return;
        }
      }
      let live = false;
      let failed: { error: unknown } | null = null;
      const listed = entries.current;
      for (const was of listed) {
        // A sync's subscribers can release a registration further down the list: that clock is no longer the loop's.
        const entry = entries.current === listed ? was : entries.current.find((e) => e.handle === was.handle);
        if (!entry) continue;
        const { clock } = entry.handle;
        if (outOfSight(entry, seen.current)) {
          clock.rebase();
          continue;
        }
        if (clock.inert) continue;
        try {
          clock.sync(timestamp);
        } catch (error) {
          // Thrown once every other clock has synced. A clock that still needs frames asks for one, whether or not
          // its own sync threw, so one bad frame does not strand it.
          failed ??= { error };
        }
        if (!clock.inert) live = true;
      }
      if (live) loop.request();
      else armWatch(loop.request);
      if (failed) throw failed.error;
    },
    {
      ...options,
      target: () => frameTarget(entries.current, seen.current),
      onSuspend: () => armWatch(loop.request),
      onResume: () => {
        for (const { handle } of entries.current) handle.clock.rebase();
      },
    },
  );

  useEffect(() => {
    const seenNow = seen.current;
    const tracked = createObservers((reports, io) => {
      let returned = false;
      for (const entry of reports) {
        // A report from the observer of a document the element has left is stale.
        if (!seenNow.has(entry.target) || tracked.watching.get(entry.target) !== io) continue;
        if (entry.isIntersecting && seenNow.get(entry.target) === false) returned = true;
        seenNow.set(entry.target, entry.isIntersecting);
      }
      if (returned) loop.request();
    }, () => loop.request());
    observers.current = tracked;
    // This window's own document too, which may hold no target: shown again, it takes the frames back.
    const own = typeof document === 'undefined' ? null : document;
    const shown = (): void => loop.request();
    own?.addEventListener('visibilitychange', shown);
    return () => {
      own?.removeEventListener('visibilitychange', shown);
      if (watch.current !== null) clearTimeout(watch.current);
      watch.current = null;
      tracked.disconnect();
      observers.current = null;
      seenNow.clear();
    };
  }, [loop]);

  useEffect(() => {
    let unwakes: (() => void)[] = [];
    const request = (): void => {
      loop.request();
      if (!loop.isVisible()) armWatch(loop.request);
    };
    const attach = (): void => {
      for (const off of unwakes) off();
      unwakes = [];
      const before = new Set(entries.current.map((entry) => entry.handle));
      entries.current = entriesOf(registry);
      syncObserved(entries.current, observers.current, seen.current, named.current);
      for (const { handle } of entries.current) {
        const { clock } = handle;
        // A clock joining the loop, or back from under a registration that shadowed its id, owes no time from before.
        if (!before.has(handle)) clock.rebase();
        unwakes.push(clock.onWake(request));
        if (!clock.inert) request();
      }
    };
    attach();
    const off = registry.subscribe(attach);
    return () => {
      off();
      for (const unwake of unwakes) unwake();
      entries.current = [];
    };
  }, [registry, loop, armWatch]);
}
