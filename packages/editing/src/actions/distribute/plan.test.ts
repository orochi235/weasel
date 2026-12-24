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

  it('moves nothing on a second run, whatever order the boxes were selected in', () => {
    const start = [box(0, 30), box(10, 10), box(25, 30), box(40, 10)];
    for (const order of permutations([0, 1, 2, 3])) {
      const bounds = order.map((i) => start[i]);
      const targets = planDistribute(bounds, 'x', 'gaps');
      const again = planDistribute(bounds.map((b, i) => box(targets[i], b.width)), 'x', 'gaps');
      expect(again).toEqual(targets);
    }
  });
});

function permutations(items: readonly number[]): number[][] {
  if (items.length <= 1) return [[...items]];
  return items.flatMap((item, k) =>
    permutations([...items.slice(0, k), ...items.slice(k + 1)]).map((rest) => [item, ...rest]));
}
