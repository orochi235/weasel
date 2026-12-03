import { describe, expect, it } from 'vitest';
import { createArrangeOp } from './arrange';
import { defaultOpRegistry } from './registry';

describe('createArrangeOp', () => {
  it('keys arrangements of different node sets apart, whatever their ids hold', () => {
    const keyOf = (ids: string[]) => {
      const op = createArrangeOp({ placed: ids.map((id) => ({ id, from: 0, to: 1 })) });
      return op.coalesceKey;
    };
    expect(keyOf(['a,b'])).not.toBe(keyOf(['a', 'b']));
    expect(keyOf(['b', 'a'])).toBe(keyOf(['a', 'b']));
  });

  it('writes through setLayoutPose, built fresh or rebuilt by its registered factory', () => {
    const fresh = createArrangeOp({}, () => [{ id: 'a', from: 0, to: 1 }]);
    const layout: Array<[string, unknown]> = [];
    const plain: Array<[string, unknown]> = [];
    const adapter = {
      setPose: (id: string, pose: unknown) => { plain.push([id, pose]); },
      setLayoutPose: (id: string, pose: unknown) => { layout.push([id, pose]); },
    };
    fresh.apply(adapter);
    const rebuilt = defaultOpRegistry.rebuild(fresh.name!, JSON.parse(JSON.stringify(fresh.args)))!;
    rebuilt.apply(adapter);
    rebuilt.invert().apply(adapter);
    expect(layout).toEqual([['a', 1], ['a', 1], ['a', 0]]);
    expect(plain).toEqual([]);
  });

  it('falls back to setPose on an adapter with no setLayoutPose', () => {
    const plain: Array<[string, unknown]> = [];
    createArrangeOp({ placed: [{ id: 'a', from: 0, to: 1 }] }).apply({ setPose: (id: string, pose: unknown) => { plain.push([id, pose]); } });
    expect(plain).toEqual([['a', 1]]);
  });
});
