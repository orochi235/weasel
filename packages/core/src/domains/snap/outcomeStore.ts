import type { SnapMark } from './types';
import type { Point } from '@weasel-js/geom';
import { createClaims, createEmitter } from '@weasel-js/registry';

/** One writer's place in a {@link SnapOutcomeStore}: a snap session, or an overlay showing marks of its own. */
export interface SnapOutcomeWriter<P = Point> {
  /** Show `marks`, and whether a snap holds the gesture, as this writer's outcome: one change, one notification.
   *  The first write claims the store, over any writer already in it. */
  write(marks: readonly SnapMark<P>[], held: boolean): void;
  /** Leave the store, uncovering the writer beneath. Again, or before any write, does nothing; a write after it
   *  claims the store afresh. */
  end(): void;
}

/** The marks of the snap in flight, for the readout to draw, and whether a snap holds the gesture. Several writers
 *  can hold it at once, as a placement does while a cursor's trail is live; it shows the newest one's outcome. */
export interface SnapOutcomeStore<P = Point> {
  get(): readonly SnapMark<P>[];
  /** Whether a snap holds the gesture in flight, a target with no mark (a grid's) included: true from the frame one
   *  takes hold until the frame it lets go or the gesture ends. */
  held(): boolean;
  /** A new writer, holding no place until it writes. */
  writer(): SnapOutcomeWriter<P>;
  /** Called when the marks or `held` shown change. */
  subscribe(listener: () => void): () => void;
}

interface Shown<P> {
  marks: readonly SnapMark<P>[];
  held: boolean;
}

const NONE: readonly never[] = [];
const EMPTY: Shown<never> = { marks: NONE, held: false };

/** An empty outcome store. It notifies when what it shows changes: never for an empty, unheld outcome over the
 *  same. */
export function createSnapOutcomeStore<P = Point>(): SnapOutcomeStore<P> {
  const claims = createClaims<Shown<P>>();
  const changed = createEmitter();
  let shown: Shown<P> = EMPTY;
  let claiming = false;
  const publish = () => {
    const next = claims.current() ?? EMPTY;
    if (next.marks === shown.marks && next.held === shown.held) return;
    shown = next;
    changed.emit();
  };
  claims.subscribe(() => { if (!claiming) publish(); });
  return {
    get: () => shown.marks,
    held: () => shown.held,
    writer() {
      let mine: ReturnType<typeof claims.claim> | null = null;
      return {
        write(marks, held) {
          const next: Shown<P> = marks.length === 0 && !held ? EMPTY : { marks: marks.length === 0 ? NONE : marks, held };
          if (mine) {
            mine.set(next);
            return;
          }
          claiming = true;
          try {
            mine = claims.claim(next);
          } finally {
            claiming = false;
          }
          publish();
        },
        end() {
          const was = mine;
          mine = null;
          was?.release();
        },
      };
    },
    subscribe: changed.subscribe,
  };
}
