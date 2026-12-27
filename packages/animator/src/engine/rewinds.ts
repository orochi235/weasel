import type { Handle } from '@msb235/blits';
import type { Slot } from './lanes';
import { mul } from './offsetMath';

/** What {@link createRewinds} reads of a codec voice. */
export interface Rewindable {
  slot: Slot;
  /** Absent while a tween waits to be cued. */
  handle?: Handle<unknown>;
  /** Its first frame. */
  from: number[];
  /** A spring's start, where a re-cue has moved its first frame since. */
  spring?: { from: number[] };
}

/**
 * The voices playing backward. blits takes one out of its mix once its clock is back at 0, and
 * its subject then reads as though it never ran; for an offset that is its destination. The
 * animator ends the animation there holding its start, so until it stops the voice, each frame
 * puts the voice's first frame back where its subject is read.
 */
export interface Rewinds<V extends Rewindable> {
  /** Says `v` plays at `rate` from here. */
  rate(v: V, rate: number): void;
  /** After a frame has read every subject: marks the voices back at their start, and adds what
   *  each shows into its subject's axes. */
  frame(): void;
  /** Whether `v` has run back to its start. */
  has(v: V): boolean;
  /** Says `v` was cued again, from a start of its own. */
  recued(v: V): void;
  /** The voices back at their start and no longer playing backward, in the order they were cued: each waits to be cued
   *  again, and rotations compose in cue order. */
  waiting(): V[];
  remove(v: V): void;
}

const firstOf = (v: Rewindable): number[] => v.spring?.from ?? v.from;

/** What {@link createRewinds} asks of the codec about a rewound voice's neighbors. */
export interface RewindPeers<V> {
  /** The voices on `v`'s slot, `v` among them. */
  on(v: V): Iterable<V>;
  /** What a voice still in blits' mix last showed; undefined where it shows nothing yet. */
  shows(v: V): readonly number[] | undefined;
}

const cueOf = (v: Rewindable): number => v.handle?.id ?? Number.POSITIVE_INFINITY;
const IDENTITY = [0, 0, 0, 1];

export function createRewinds<V extends Rewindable>(peers?: RewindPeers<V>): Rewinds<V> {
  const backward = new Set<V>();
  const back = new Set<V>();
  /** Turned backward since the last frame, then held still: blits takes one at its start out all the same. */
  const turned = new Set<V>();
  /** Rotation block `i` of what `v`'s slot shows from the voices cued after `v`, composed in cue order. */
  const after = (v: V, i: number): number[] => {
    const q = IDENTITY.slice();
    if (!peers) return q;
    const later = [...peers.on(v)].filter((u) => cueOf(u) > cueOf(v)).sort((a, b) => cueOf(a) - cueOf(b));
    for (const u of later) {
      const shown = back.has(u) ? firstOf(u) : u.handle?.state === 'done' ? undefined : peers.shows(u);
      if (shown) mul(q, 0, shown, i, q, 0);
    }
    return q;
  };
  /** Puts `v`'s first rotation at block `i` of its slot back in its place among the voices cued after it. */
  const restoreRotation = (v: V, i: number): void => {
    const { cols, at } = v.slot;
    const later = after(v, i);
    const undo = [-later[0]!, -later[1]!, -later[2]!, later[3]!];
    // What the slot shows is what came before `v` then `later`: take `later` off, put `v` back, then `later`.
    mul(cols, at + i, undo, 0, cols, at + i);
    mul(cols, at + i, firstOf(v), i, cols, at + i);
    mul(cols, at + i, later, 0, cols, at + i);
  };
  return {
    rate(v, rate) {
      // One back at its start has left blits' mix; forward, the codec cues it again at its start.
      if (rate < 0) {
        backward.add(v);
        return;
      }
      if (backward.delete(v) && rate === 0) turned.add(v);
      else if (rate > 0) turned.delete(v);
    },
    frame() {
      for (const v of backward) if (v.handle?.state === 'done') back.add(v);
      for (const v of turned) if (v.handle?.state === 'done') back.add(v);
      turned.clear();
      // Latest cued first, so each rotation goes back among the ones cued after it, restored or not.
      for (const v of [...back].sort((a, b) => cueOf(b) - cueOf(a))) {
        const { cols, at, lane } = v.slot;
        const first = firstOf(v);
        for (let i = 0; i < first.length; i++) {
          if (lane.rotations.includes(i)) {
            restoreRotation(v, i);
            i += 3;
          } else cols[at + i] = cols[at + i]! + first[i]!;
        }
      }
    },
    has: (v) => back.has(v),
    recued: (v) => { back.delete(v); },
    waiting: () => [...back].filter((v) => !backward.has(v)).sort((a, b) => cueOf(a) - cueOf(b)),
    remove(v) {
      backward.delete(v);
      turned.delete(v);
      back.delete(v);
    },
  };
}
