import { describe, expect, it } from 'vitest';
import type { LayoutChild, LayoutContainer } from '@weasel-js/core';
import { nearestSnap } from '../snaps';
import { sequenceLayout, type Sequencer } from './sequence';
import { dropOf } from './testing/drops';

type P = { x: number; y: number; width: number; height: number };

const container = { id: 'C', bounds: { x: 0, y: 0, width: 100, height: 20 } };
const cell = (id: string, x: number): LayoutChild<P> => ({ id, pose: { x, y: 0, width: 10, height: 10 } });

/** A row of 10-wide cells, written as a class whose methods read each other through `this`. */
class Row implements Sequencer<P> {
  snap = nearestSnap<P>();
  labels = { drop: 'Row drop', shift: 'Row shift' };
  private half = 5;
  centerOf(pose: P) {
    return { x: pose.x + this.half, y: pose.y + this.half };
  }
  order(_container: LayoutContainer, children: ReadonlyArray<LayoutChild<P>>) {
    return [...children].sort((a, b) => this.centerOf(a.pose).x - this.centerOf(b.pose).x);
  }
  place(_container: LayoutContainer, sequence: ReadonlyArray<LayoutChild<P>>) {
    return new Map(sequence.map((c, i) => [c.id, { ...c.pose, x: i * 10, y: 0 }]));
  }
}

describe('sequenceLayout', () => {
  it('calls a class sequencer through its receiver', () => {
    const layout = sequenceLayout(new Row());
    const children = [cell('a', 0), cell('b', 10)];
    const drop = dropOf({ id: 'z', originPose: { x: 0, y: 50, width: 10, height: 10 }, pose: { x: 1, y: 0, width: 10, height: 10 }, sourceContainerId: null });
    const target = layout.getDropTargets(container, children, drop)[0]!;
    expect(layout.commitDrop(container, children, drop, target)).toHaveLength(3);
    expect(layout.arrive!(container, [...children, cell('z', 25)], new Set(['z']))?.poses.get('z')).toMatchObject({ x: 20 });
  });
});
