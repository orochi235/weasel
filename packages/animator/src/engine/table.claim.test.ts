import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import type { Codec } from './codec';

/** The codec the animator made, whose voices no handle reaches otherwise. */
let codec: Codec | null = null;

vi.mock('./codec', async (importOriginal) => {
  const real = await importOriginal<typeof import('./codec')>();
  return {
    ...real,
    createCodec: (...args: Parameters<typeof real.createCodec>) => (codec = real.createCodec(...args)),
  };
});

describe('a target tween whose interrupt of the animation before it throws', () => {
  it('leaves none of its voices or its clock behind', () => {
    const h = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
    const first = h.animator.tween({
      from: 0, to: 1, ms: 1000, cancelKey: 'k', onTick: () => {},
      onCancel: () => { throw new Error('bad cancel'); },
    });
    let value = 0;
    const target = createTarget({ get: () => value, set: (v: number) => { value = v; } });
    const before = codec!.voiceCount();
    // A `from` away from the target's value cues a second voice, under the animation's clock.
    expect(() => h.animator.tween({ target, from: 50, to: 100, ms: 1000, cancelKey: 'k' })).toThrow('bad cancel');
    expect(codec!.voiceCount()).toBeLessThanOrEqual(before);
    for (let id = first.id + 1; id <= first.id + 3; id++) expect(codec!.clockOf(id)).toBeUndefined();
    expect(h.animator.live()).toHaveLength(0);
  });
});
