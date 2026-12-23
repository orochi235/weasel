/**
 * One ring a root can hold for its life over whichever ring a canvas has now: a dispatcher republishes its trace,
 * and a new scene starts a new history. Watches and subscribers move to the new ring, and cursors keep counting up.
 * A cursor taken on another ring reads a new one from its start, and a ring followed before from where the follower
 * left it, so no cursor is handed a record it already passed. Every read checks for a new ring first.
 */
import { createEmitter } from '@weasel-js/registry';
import type { DispatchTrace, TraceLogEntry, TraceRing } from '@weasel-js/routing';

export interface FollowedRing<T> extends TraceRing<T> {
  /** Move onto `current()` if it is not the ring followed now; a move is heard as a push. Does nothing until the
   *  ring is first read, watched or subscribed, so asking never makes a ring nobody wanted. */
  sync(): void;
}

/** One stretch of following one ring: from the follower's count `start`, where `base` is the ring's cursor 0 in that
 *  count, until the ring's cursor reached `end` and the follower moved on. */
interface Stint {
  start: number;
  base: number;
  end: number;
}

export function followRing<T, R extends TraceRing<T> = TraceRing<T>>(current: () => R): FollowedRing<T> & { ring(): R } {
  // Read on first use, not at creation: a canvas makes its coord trace only once something asks for it.
  let ring: R | null = null;
  let stint: Stint = { start: 0, base: 0, end: Infinity };
  // Weak, so a ring the canvas dropped goes with its stints.
  const stints = new WeakMap<R, Stint[]>();
  let watchers = 0;
  let releases: (() => void)[] = [];
  const pushed = createEmitter();
  let offRing: (() => void) | null = null;

  const listen = (): void => {
    offRing = ring && pushed.size > 0 ? ring.subscribe(() => pushed.emit()) : null;
  };
  const move = (): void => {
    const next = current();
    if (next === ring) return;
    const moved = ring !== null;
    let start = 0;
    if (ring) {
      stint.end = ring.since(Number.MAX_SAFE_INTEGER).cursor;
      start = stint.base + stint.end;
    }
    const visits = stints.get(next) ?? [];
    // Back on a ring followed before, the follower resumes where it left it.
    const offset = visits.at(-1)?.end ?? 0;
    stint = { start, base: start - offset, end: Infinity };
    visits.push(stint);
    stints.set(next, visits);
    for (const release of releases) release();
    offRing?.();
    ring = next;
    releases = Array.from({ length: watchers }, () => next.watch());
    listen();
    if (moved) pushed.emit();
  };
  const now = (): R => {
    move();
    return ring!;
  };

  return {
    sync: () => { if (ring) move(); },
    ring: now,
    recording: () => now().recording(),
    push: (entry) => now().push(entry),
    since(cursor) {
      const r = now();
      const slice = r.since(ringCursor(stints.get(r)!, cursor));
      return { entries: slice.entries, cursor: stint.base + slice.cursor };
    },
    watch() {
      const release = now().watch();
      watchers++;
      releases.push(release);
      let released = false;
      return () => {
        if (released) return;
        released = true;
        watchers--;
        // The release belongs to whichever ring it now watches; any one of them will do.
        releases.pop()?.();
      };
    },
    subscribe(listener) {
      move();
      const off = pushed.subscribe(listener);
      if (!offRing) listen();
      return () => {
        off();
        if (pushed.size === 0) {
          offRing?.();
          offRing = null;
        }
      };
    },
  };
}

/** Where in a ring the follower's `cursor` reads from: its place in the last stint on the ring that began at or
 *  before it, no further than where that stint left the ring; the ring's start for a cursor from before any. */
function ringCursor(visits: readonly Stint[], cursor: number): number {
  for (let k = visits.length - 1; k >= 0; k--) {
    const v = visits[k]!;
    if (v.start <= cursor) return Math.min(cursor - v.base, v.end);
  }
  return 0;
}

/** {@link followRing} over a canvas's dispatch trace. */
export function followTrace(current: () => DispatchTrace): FollowedRing<TraceLogEntry> & DispatchTrace {
  const followed = followRing<TraceLogEntry, DispatchTrace>(current);
  return {
    ...followed,
    recordModeSwitch: (...args) => followed.ring().recordModeSwitch(...args),
    setLive: (explain) => followed.ring().setLive(explain),
    live: () => followed.ring().live(),
  };
}
