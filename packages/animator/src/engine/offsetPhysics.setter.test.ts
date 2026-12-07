import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import type { PhysicsHandle } from '../types';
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

describe('a target whose setter cancels the spring as setTarget writes it', () => {
  it('leaves no voice running that nothing owns', () => {
    let now = 0;
    const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
    const tick = (t: number): void => { now = t; h.tick(t); };
    let value = 0;
    let coast: PhysicsHandle<number> | null = null;
    const target = createTarget({ get: () => value, set: (v: number) => { value = v; if (v >= 50) coast?.cancel(); } });
    coast = h.animator.physics({ target, to: null, velocity: 100 }) as PhysicsHandle<number>;
    tick(0);
    tick(16);
    coast.setTarget(50);
    expect(h.animator.live()).toHaveLength(0);
    expect(codec!.voiceCount()).toBe(0);
  });
});
