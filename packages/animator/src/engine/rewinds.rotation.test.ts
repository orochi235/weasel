import { quatFromAxisAngle, quatMultiply, type Quat } from '@weasel-js/geom/3d';
import { describe, expect, it } from 'vitest';
import type { Slot } from './lanes';
import { createRewinds, type Rewindable } from './rewinds';

const about = (deg: number, x: number, y: number, z: number): Quat => quatFromAxisAngle({ x, y, z }, (deg * Math.PI) / 180);

/** A rotation voice cued `cue`th on `slot`, back at its start where `done`. */
const voice = (slot: Slot, cue: number, from: Quat, done: boolean): Rewindable =>
  ({ slot, handle: { id: cue, state: done ? 'done' : 'running' }, from: [...from] }) as unknown as Rewindable;

/** What a slot shows of rewound voice `first` among `live`, each `[cue, rotation]`, the mix holding only `live`. */
function restored(first: [number, Quat], live: [number, Quat][]): number[] {
  const held = live.reduce<Quat>((q, [, r]) => quatMultiply(q, r), [0, 0, 0, 1]);
  const slot = { cols: [...held], at: 0, lane: { rotations: [0] } } as unknown as Slot;
  const v = voice(slot, first[0], first[1], true);
  const others = live.map(([cue, q]) => [voice(slot, cue, q, false), q] as const);
  const rewinds = createRewinds<Rewindable>({
    on: () => [v, ...others.map(([u]) => u)],
    shows: (u) => others.find(([o]) => o === u)?.[1],
  });
  rewinds.rate(v, -1);
  rewinds.frame();
  return Array.from(slot.cols as ArrayLike<number>);
}

const close = (got: number[], want: Quat) => got.forEach((x, i) => expect(x).toBeCloseTo(want[i]!, 9));

describe('a rewound rotation voice', () => {
  const a = about(90, 0, 0, 1);
  const b = about(90, 1, 0, 0);
  const c = about(60, 0, 1, 0);

  it('goes back before a rotation cued after it', () => {
    close(restored([1, a], [[2, b]]), quatMultiply(a, b));
  });

  it('goes back after a rotation cued before it', () => {
    close(restored([2, a], [[1, b]]), quatMultiply(b, a));
  });

  it('goes back between the rotations cued either side of it', () => {
    close(restored([2, a], [[1, b], [3, c]]), quatMultiply(quatMultiply(b, a), c));
  });
});
