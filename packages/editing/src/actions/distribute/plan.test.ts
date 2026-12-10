import { describe, expect, it } from 'vitest';
import { planDistribute } from './plan';

const box = (x: number, width: number) => ({ x, y: 0, width, height: 10 });

describe('planDistribute gaps', () => {
  it('leaves boxes in place when the shared gap would carry one past the next', () => {
    const bounds = [box(0, 100), box(1, 10), box(2, 10)];
    expect(planDistribute(bounds, 'x', 'gaps')).toEqual([0, 1, 2]);
  });

  it('spaces overlapping boxes with a negative gap when their order survives it', () => {
    const bounds = [box(0, 30), box(5, 30), box(40, 30)];
    const targets = planDistribute(bounds, 'x', 'gaps');
    expect(targets).toEqual([0, 20, 40]);
    const again = planDistribute(bounds.map((b, i) => box(targets[i], b.width)), 'x', 'gaps');
    expect(again).toEqual(targets);
  });
});
