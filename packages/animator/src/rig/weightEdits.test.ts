import { describe, expect, it } from 'vitest';
import { brushWeights, jointShares, setJointWeights } from './weightEdits';

const round = (skin: Record<string, readonly number[]>) =>
  Object.fromEntries(Object.entries(skin).map(([k, v]) => [k, v.map((n) => Math.round(n * 1000) / 1000)]));

describe('setJointWeights', () => {
  it.each([[-0.2], [Number.NaN]])('gives the joint the share asked for beside another joint weighing %s', (bad) => {
    const next = setJointWeights({ a: [0.5], b: [bad] }, 1, 'c', new Map([[0, 0.5]]));
    expect(jointShares(next, 'c', 1)[0]).toBeCloseTo(0.5);
    expect(round(next)).toEqual({ a: [0.5], c: [0.5] });
  });

  it('sets a joint\'s weight on a point and scales the point\'s other joints to share the rest', () => {
    const skin = { a: [0.5, 1], b: [0.25, 0], c: [0.25, 0] };
    const next = setJointWeights(skin, 2, 'a', new Map([[0, 0.8]]));
    expect(round(next)).toEqual({ a: [0.8, 1], b: [0.1, 0], c: [0.1, 0] });
    expect(skin.a).toEqual([0.5, 1]);
  });

  it('weighs a joint named like an Object.prototype member as its own', () => {
    const next = setJointWeights({ a: [1] }, 1, 'constructor', new Map([[0, 0.5]]));
    expect(round(next)).toEqual({ a: [0.5], constructor: [0.5] });
  });

  it('adds a joint the skin did not weigh, with arrays as long as the path has points', () => {
    const next = setJointWeights({ a: [1] }, 3, 'b', new Map([[2, 1], [0, 0.25]]));
    expect(round(next)).toEqual({ a: [0.75, 0, 0], b: [0.25, 0, 1] });
  });

  it('gives a point with no other joint wholly to the joint, since weights are normalized as applied', () => {
    expect(setJointWeights({}, 2, 'a', new Map([[1, 0.3]]))).toEqual({ a: [0, 1] });
  });

  it('drops a joint left weighing nothing', () => {
    expect(setJointWeights({ a: [1], b: [0] }, 1, 'a', new Map([[0, 0]]))).toEqual({});
    expect(round(setJointWeights({ a: [0.5], b: [0.5] }, 1, 'a', new Map([[0, 0]])))).toEqual({ b: [1] });
  });

  it('clamps a weight to 0..1', () => {
    expect(round(setJointWeights({ b: [1] }, 1, 'a', new Map([[0, 7]])))).toEqual({ a: [1] });
  });
});

describe('brushWeights', () => {
  const coords = new Float32Array([0, 0, 5, 0, 10, 0, 30, 0]);

  it('raises points inside the brush toward 1, more the nearer the center, and never lowers one', () => {
    expect([...brushWeights(coords, 0, 0, 10, [0, 0.2, 0, 0], 'add')]).toEqual([[0, 1], [1, 0.5]]);
    expect([...brushWeights(coords, 0, 0, 10, [0, 0.9, 0, 0], 'add')]).toEqual([[0, 1]]);
  });

  it('lowers points toward 0 when removing, and never raises one', () => {
    const hits = brushWeights(coords, 0, 0, 10, [1, 1, 1, 1], 'remove');
    expect([...hits]).toEqual([[0, 0], [1, 0.5]]);
  });

  it('sweeps the brush from `from`, weighing each point by its distance to the segment', () => {
    expect([...brushWeights(coords, 30, 0, 4, undefined, 'add', { x: 0, y: 0 })]).toEqual([[0, 1], [1, 1], [2, 1], [3, 1]]);
    expect([...brushWeights(new Float32Array([15, 2]), 30, 0, 4, undefined, 'add', { x: 0, y: 0 })]).toEqual([[0, 0.5]]);
  });

  it('answers only points whose weight changes', () => {
    expect(brushWeights(coords, 100, 100, 10, undefined, 'add').size).toBe(0);
    expect(brushWeights(coords, 0, 0, 10, undefined, 'remove').size).toBe(0);
  });
});

describe('jointShares', () => {
  it('answers each point\'s share of a joint as the skin is applied: its weight over the point\'s total', () => {
    const skin = { a: [2, 0.2, 0, 3], b: [2, 0.6, 0, 0] };
    expect(jointShares(skin, 'a', 5)).toEqual([0.5, 0.25, 0, 1, 0]);
    expect(jointShares(skin, 'c', 2)).toEqual([0, 0]);
  });
});

describe('jointShares: weights the skin does not apply', () => {
  it('counts only weights above 0, as skinPath does', () => {
    const skin = { a: [1, 1, 0.5], b: [-0.5, NaN, 0.5] };
    expect(jointShares(skin, 'a', 3)).toEqual([1, 1, 0.5]);
    expect(jointShares(skin, 'b', 3)).toEqual([0, 0, 0.5]);
  });
});

describe('inherited joints', () => {
  const withInherited = () => {
    const skin = Object.create({ elbow: [1, 1] }) as Record<string, number[]>;
    skin.arm = [1, 0];
    return skin;
  };

  it('jointShares counts only the skin\'s own joints, as skinPath applies them', () => {
    expect(jointShares(withInherited(), 'arm', 2)).toEqual([1, 0]);
    expect(jointShares(withInherited(), 'elbow', 2)).toEqual([0, 0]);
  });

  it('setJointWeights keeps only the skin\'s own joints', () => {
    expect(round(setJointWeights(withInherited(), 2, 'arm', new Map([[1, 1]])))).toEqual({ arm: [1, 1] });
  });
});

describe('weights near the largest a number holds', () => {
  it('jointShares answers each joint\'s share', () => {
    expect(jointShares({ a: [1e308, 1e308], b: [1e308, 0] }, 'a', 2)).toEqual([0.5, 1]);
  });

  it('setJointWeights splits what is left between the other joints by their weights', () => {
    const next = setJointWeights({ a: [1e308], b: [1e308] }, 1, 'c', new Map([[0, 0.5]]));
    expect(round(next)).toEqual({ a: [0.25], b: [0.25], c: [0.5] });
  });
});

describe('setJointWeights: point indexes', () => {
  it('leaves the skin alone for an index that is not a whole point', () => {
    const next = setJointWeights({ a: [1, 1] }, 2, 'a', new Map([[1.5, 0.25], [Number.NaN, 0.25]]));
    expect(next).toEqual({ a: [1, 1] });
    expect(Object.keys(next.a!)).toEqual(['0', '1']);
  });
});

describe('setJointWeights: an heir', () => {
  it('hands what a point\'s only joint gives up to the heir', () => {
    expect(round(setJointWeights({ arm: [1, 1] }, 2, 'arm', new Map([[0, 0.3], [1, 0]]), { heir: 'shoulder' })))
      .toEqual({ arm: [0.3, 0], shoulder: [0.7, 1] });
  });

  it('shares a point other joints weigh among them, as without one', () => {
    expect(round(setJointWeights({ arm: [0.5], hand: [0.5] }, 1, 'arm', new Map([[0, 0.2]]), { heir: 'shoulder' })))
      .toEqual({ arm: [0.2], hand: [0.8] });
  });
});
