import { outsideViewport, useVisibleRaf, type VisibleRafOptions } from '@weasel-js/react';
import { useEffect, useRef } from 'react';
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

/** Whether `entry`'s clock is out of sight: not the shared clock, every
 *  registration of it names an element, and none intersects the viewport. A
 *  target not yet resolved or not an element counts as seen. */
function outOfSight(entry: Entry, seen: ReadonlyMap<Element, boolean>): boolean {
  if (entry.shared || entry.targets.length === 0) return false;
  return entry.targets.every((target) => {
    const el = target();
    return el instanceof Element && seen.get(el) === false;
  });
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

/** Has `io` observe every element a registration names, and lets go of the
 *  rest; `named` is scratch, reused across calls. */
function syncObserved(
  entries: readonly Entry[],
  io: IntersectionObserver | null,
  seen: Map<Element, boolean>,
  named: Set<Element>,
): void {
  if (!io) return;
  named.clear();
  for (const { targets } of entries) {
    for (const target of targets) {
      const el = target();
      if (el instanceof Element) named.add(el);
    }
  }
  for (const el of seen.keys()) {
    if (named.has(el)) continue;
    io.unobserve(el);
    seen.delete(el);
  }
  for (const el of named) {
    if (seen.has(el)) continue;
    // Read by its place until the observer first reports, which can come after a frame has run.
    seen.set(el, !outsideViewport(el));
    io.observe(el);
  }
}

/**
 * The one frame loop for every clock in a registry: syncs each clock that is not
 * inert, and sleeps once every clock is, until one wakes. A clock registered with
 * a target is skipped, and rebased, while every target of it is out of the
 * viewport. A clock counts no time from before it joins the loop, as when a
 * registration that shadowed its id is released. Shaped like a blits `ticker`,
 * so one could take its place.
 *
 * `options` supplies the frame clock, for tests.
 */
export function useClockLoop(
  registry: ClockRegistry,
  options?: Pick<VisibleRafOptions, 'requestFrame' | 'cancelFrame'>,
): void {
  const seen = useRef(new Map<Element, boolean>());
  const named = useRef(new Set<Element>());
  const observer = useRef<IntersectionObserver | null>(null);
  const entries = useRef<readonly Entry[]>([]);
  const watch = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loop = useVisibleRaf(
    (timestamp, loop) => {
      syncObserved(entries.current, observer.current, seen.current, named.current);
      let live = false;
      let skipped = false;
      let failed: { error: unknown } | null = null;
      const listed = entries.current;
      for (const was of listed) {
        // A sync's subscribers can release a registration further down the list: that clock is no longer the loop's.
        const entry = entries.current === listed ? was : entries.current.find((e) => e.handle === was.handle);
        if (!entry) continue;
        const { clock } = entry.handle;
        if (outOfSight(entry, seen.current)) {
          clock.rebase();
          if (!clock.inert) skipped = true;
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
      // A target swapped or cleared while the loop sleeps is reported by nothing, so it is looked for.
      else if (skipped && watch.current === null) {
        const check = (): void => {
          watch.current = null;
          if (surfaced(entries.current, seen.current)) loop.request();
          else if (entries.current.some((e) => !e.handle.clock.inert && outOfSight(e, seen.current)))
            watch.current = setTimeout(check, TARGET_WATCH_MS);
        };
        watch.current = setTimeout(check, TARGET_WATCH_MS);
      }
      if (failed) throw failed.error;
    },
    {
      ...options,
      onResume: () => {
        for (const { handle } of entries.current) handle.clock.rebase();
      },
    },
  );

  useEffect(() => {
    const seenNow = seen.current;
    if (typeof IntersectionObserver !== 'undefined') {
      observer.current = new IntersectionObserver((entries) => {
        let returned = false;
        for (const entry of entries) {
          if (!seenNow.has(entry.target)) continue;
          if (entry.isIntersecting && seenNow.get(entry.target) === false) returned = true;
          seenNow.set(entry.target, entry.isIntersecting);
        }
        if (returned) loop.request();
      });
    }
    return () => {
      if (watch.current !== null) clearTimeout(watch.current);
      watch.current = null;
      observer.current?.disconnect();
      observer.current = null;
      seenNow.clear();
    };
  }, [loop]);

  useEffect(() => {
    let unwakes: (() => void)[] = [];
    const attach = (): void => {
      for (const off of unwakes) off();
      unwakes = [];
      const before = new Set(entries.current.map((entry) => entry.handle));
      entries.current = entriesOf(registry);
      syncObserved(entries.current, observer.current, seen.current, named.current);
      for (const { handle } of entries.current) {
        const { clock } = handle;
        // A clock joining the loop, or back from under a registration that shadowed its id, owes no time from before.
        if (!before.has(handle)) clock.rebase();
        unwakes.push(clock.onWake(() => loop.request()));
        if (!clock.inert) loop.request();
      }
    };
    attach();
    const off = registry.subscribe(attach);
    return () => {
      off();
      for (const unwake of unwakes) unwake();
      entries.current = [];
    };
  }, [registry, loop]);
}
