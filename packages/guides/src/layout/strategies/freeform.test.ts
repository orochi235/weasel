import { describe, it, expect, vi } from 'vitest';
import { freeform } from './freeform';
import { nearestWithin } from '../snaps';
import { dropOf } from './testing/drops';

type P = { x: number; y: number; width: number; height: number };

const container = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 100 } };
const child = (id: string, x: number, y: number): { id: string; pose: P } => ({
  id,
  pose: { x, y, width: 10, height: 10 },
});

describe('freeform', () => {
  it('childPoses returns identity over stored poses', () => {
    const layout = freeform<P>();
    const children = [child('a', 5, 5), child('b', 30, 40)];
    const got = layout.childPoses(container, children);
    expect(got.get('a')).toEqual({ x: 5, y: 5, width: 10, height: 10 });
    expect(got.get('b')).toEqual({ x: 30, y: 40, width: 10, height: 10 });
    expect(got.size).toBe(2);
  });

  it('getDropTargets returns empty array (freeform never proposes targets)', () => {
    const layout = freeform<P>();
    const targets = layout.getDropTargets(
      container,
      [child('a', 5, 5)],
      dropOf({
        id: 'd',
        originPose: { x: 0, y: 0, width: 10, height: 10 },
        pose: { x: 0, y: 0, width: 10, height: 10 },
        sourceContainerId: null,
      }),
    );
    expect(targets).toEqual([]);
  });

  it('reflowPoses moves no sibling, and leaves the drop where the drag put it', () => {
    const layout = freeform<P>();
    const reflow = layout.reflowPoses(
      container,
      [child('a', 5, 5)],
      dropOf({
        id: 'd',
        originPose: { x: 0, y: 0, width: 10, height: 10 },
        pose: { x: 0, y: 0, width: 10, height: 10 },
        sourceContainerId: null,
      }),
      null,
    );
    expect([...reflow.keys()]).toEqual(['d']);
  });

  it('commitDrop emits a transform op that writes dragged.pose and inverts to originPose', () => {
    const layout = freeform<P>();
    const ops = layout.commitDrop(
      container,
      [],
      dropOf({
        id: 'd',
        originPose: { x: 0, y: 0, width: 10, height: 10 },
        pose: { x: 12, y: 34, width: 10, height: 10 },
        sourceContainerId: null,
      }),
      null,
    );
    expect(ops).toHaveLength(1);
    expect(ops[0].label).toBe('Drop');

    const setPose = vi.fn<(id: string, pose: P) => void>();
    ops[0].apply({ setPose } as never);
    expect(setPose).toHaveBeenCalledWith('d', { x: 12, y: 34, width: 10, height: 10 });

    setPose.mockClear();
    const inverted = ops[0].invert!();
    inverted.apply({ setPose } as never);
    expect(setPose).toHaveBeenCalledWith('d', { x: 0, y: 0, width: 10, height: 10 });
  });

  it('commitDrop honors target.pose when present (snap-driven destination)', () => {
    const layout = freeform<P>();
    const ops = layout.commitDrop(
      container,
      [],
      dropOf({
        id: 'd',
        originPose: { x: 0, y: 0, width: 10, height: 10 },
        pose: { x: 50, y: 50, width: 10, height: 10 },
        sourceContainerId: null,
      }),
      { pose: { x: 20, y: 20, width: 10, height: 10 }, origin: { x: 20, y: 20 } },
    );
    const setPose = vi.fn<(id: string, pose: P) => void>();
    ops[0].apply({ setPose } as never);
    expect(setPose).toHaveBeenCalledWith('d', { x: 20, y: 20, width: 10, height: 10 });
  });

  it('commitDrop leaves every member of a drop where the drag put it', () => {
    const layout = freeform<P>();
    const at = (id: string, x: number) => ({ id, originPose: child(id, 0, 0).pose, pose: child(id, x, x).pose, sourceContainerId: null });
    const ops = layout.commitDrop(container, [child('a', 5, 5)], dropOf(at('d', 20), at('e', 40)), null);
    expect(ops.map((op) => [(op.args as { id: string }).id, (op.args as { to: P }).to.x])).toEqual([['d', 20], ['e', 40]]);
  });

  it('uses a snap override in place of its default', () => {
    const snap = nearestWithin<P>({ tolerance: 1 });
    expect(freeform<P>({ snap }).snap).toBe(snap);
  });
});
