import { describe, expect, it } from 'vitest';
import type { AnimationOp } from '../wire/protocol';
import { workerAnimator } from './workerAnimator';

describe('workerAnimator', () => {
  it('refuses params that cannot cross to the worker, and queues nothing for them', () => {
    const queued: AnimationOp[] = [];
    const animator = workerAnimator((op) => queued.push(op));
    expect(() => animator.play('spin', { onDone: () => {} })).toThrow(/spin/);
    expect(queued).toEqual([]);
  });

  it('queues a play whose params are data', () => {
    const queued: AnimationOp[] = [];
    workerAnimator((op) => queued.push(op)).play('spin', { turns: 2 });
    expect(queued).toEqual([{ op: 'play', id: 1, key: 'spin', params: { turns: 2 } }]);
  });

  it('queues the params as they stood at the call, not the caller\'s object', () => {
    const queued: AnimationOp[] = [];
    const animator = workerAnimator((op) => queued.push(op));
    const params = { turns: 1 };
    animator.play('spin', params);
    params.turns = 2;
    animator.play('spin', params);
    expect(queued.map((op) => op.op === 'play' && op.params)).toEqual([{ turns: 1 }, { turns: 2 }]);
  });
});
