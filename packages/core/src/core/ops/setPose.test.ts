import { describe, expect, it } from 'vitest';
import { createSetPoseOp } from './setPose';

interface FakePose { x: number; y: number; w?: number }

function makeAdapter() {
  const calls: { id: string; pose: FakePose }[] = [];
  return {
    setPose: (id: string, pose: FakePose) => calls.push({ id, pose }),
    calls,
  };
}

describe('createSetPoseOp', () => {
  it('apply writes the to-pose', () => {
    const op = createSetPoseOp<FakePose>({ id: 'a', from: { x: 1, y: 2 }, to: { x: 3, y: 4 } });
    const adapter = makeAdapter();
    op.apply(adapter as any);
    expect(adapter.calls).toEqual([{ id: 'a', pose: { x: 3, y: 4 } }]);
  });

  it('invert swaps from and to', () => {
    const op = createSetPoseOp<FakePose>({ id: 'a', from: { x: 1, y: 2 }, to: { x: 3, y: 4 } });
    const inv = op.invert();
    const adapter = makeAdapter();
    inv.apply(adapter as any);
    expect(adapter.calls).toEqual([{ id: 'a', pose: { x: 1, y: 2 } }]);
  });

  it('exposes a label', () => {
    const op = createSetPoseOp<FakePose>({ id: 'a', from: { x: 0, y: 0 }, to: { x: 1, y: 1 }, label: 'Move' });
    expect(op.label).toBe('Move');
  });

  it('reports a no-op for a nested pose equal to from, with no getNode', () => {
    const p = { position: { x: 1, y: 2, z: 3 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
    const op = createSetPoseOp({ id: 'a', from: p, to: structuredClone(p) });
    expect(op.apply({ setPose: () => {} })).toBe(false);
  });
});
