import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget, stateOf } from '../target';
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

describe('a keyed start whose destination the setter refuses', () => {
  it.each(['tween', 'spring'] as const)('as a %s, ends the voices its interrupt stopped', (kind) => {
    let now = 0;
    const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
    const tick = (t: number): void => { now = t; h.tick(t); };
    let value = 0;
    const target = createTarget({ get: () => value, set: (v: number) => { if (v === 5) throw new Error('refused'); value = v; } });
    h.animator.spring({ target, to: 100, cancelKey: 'k' });
    tick(0);
    tick(16);
    tick(32);
    expect(codec!.velocity(stateOf(target), 'k')).not.toBeNull();
    const start = () => (kind === 'tween'
      ? h.animator.tween({ target, to: 5, ms: 100, cancelKey: 'k' })
      : h.animator.spring({ target, to: 5, cancelKey: 'k' }));
    expect(start).toThrow('refused');
    expect(h.animator.live()).toHaveLength(0);
    expect(codec!.velocity(stateOf(target), 'k')).toBeNull();
  });
});
