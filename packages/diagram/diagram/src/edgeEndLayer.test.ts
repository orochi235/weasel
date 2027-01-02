import { describe, it, expect } from 'vitest';
import { AUTO_POSE_DESCRIPTOR, type PoseDescriptor } from '@weasel-js/core';
import { edgeDerivePath, edgeRouter, type EdgeRouteOptions } from './edge';
import { createEdgeEnds, type EdgeEndOptions } from './edgeEndLayer';
import type { GraphNodeLike } from './graph';
import type { LayoutFrame } from './layoutFrame';

interface Rect { x: number; y: number; width: number; height: number }

const shape = (id: string, x: number) => ({
  node: { id, kind: 'mark', data: { diagram: {} } } as GraphNodeLike,
  pose: { x, y: 0, width: 100, height: 40 } as Rect,
});

const PARTICIPANTS = () => [
  shape('A', 0),
  shape('B', 300),
  {
    node: {
      id: 'ab', kind: 'mark', dependsOn: ['A', 'B'],
      data: { diagram: { from: { port: 'e' }, to: { port: 'w' }, router: 'straight' } },
    } as GraphNodeLike,
    pose: { x: 0, y: 0, width: 0, height: 0 } as Rect,
  },
];

/** A plane that sits 1000 to the right of the pose's own space. */
const SHIFTED: LayoutFrame<Rect> = {
  box: (p) => ({ x: p.x + 1000, y: p.y, width: p.width, height: p.height }),
  translate: (p, dx, dy) => ({ ...p, x: p.x + dx, y: p.y + dy }),
  fromBox: (b, p) => ({ ...p, x: b.x - 1000, y: b.y, width: b.width, height: b.height }),
};

describe('createEdgeEnds', () => {
  it('resolves the ends on the plane its frame names', () => {
    const ends = createEdgeEnds<Rect>(PARTICIPANTS, { frame: SHIFTED })('ab')!;
    expect(ends.points.from).toEqual({ x: 1100, y: 20 });
    expect(ends.points.to).toEqual({ x: 1300, y: 20 });
  });

  it("takes the caller's geometry over the path's, whichever of the two ways each names it", () => {
    const shifted = { ...AUTO_POSE_DESCRIPTOR, getBounds: SHIFTED.box } as unknown as PoseDescriptor<Rect>;
    const plain = AUTO_POSE_DESCRIPTOR as unknown as PoseDescriptor<Rect>;
    const fromX = (recorded: EdgeRouteOptions<Rect>, own: EdgeEndOptions<Rect>) => {
      const participants = () => PARTICIPANTS().map((p) => (p.node.id === 'ab' ? { ...p, node: { ...p.node, derivePath: edgeDerivePath(recorded) } as GraphNodeLike } : p));
      return createEdgeEnds<Rect>(participants, own)('ab')!.points.from.x;
    };
    expect(fromX({ frame: SHIFTED }, {})).toBe(1100);
    expect(fromX({ frame: SHIFTED }, { poseDescriptor: plain })).toBe(100);
    expect(fromX({ poseDescriptor: plain }, { frame: SHIFTED })).toBe(1100);
    expect(fromX({ poseDescriptor: plain }, { poseDescriptor: shifted })).toBe(1100);
  });

  it("routes a self-loop with its own derivePath's options", () => {
    const derivePath = edgeDerivePath<Rect>({ selfLoopStandoff: 40 });
    const loop = {
      node: { id: 'aa', kind: 'mark', dependsOn: ['A', 'A'], derivePath, data: { diagram: { from: {}, to: {}, router: 'straight' } } } as GraphNodeLike,
      pose: { x: 0, y: 0, width: 0, height: 0 } as Rect,
    };
    const a = shape('A', 0);
    const ends = createEdgeEnds<Rect>(() => [a, loop])('aa')!;
    const dep = { node: a.node, pose: a.pose } as never;
    const drawn = edgeRouter<Rect>({ selfLoopStandoff: 40 })(loop.node, [dep, dep])!;
    expect(ends.route.waypoints).toEqual(drawn.waypoints);
    expect(ends.points).toEqual({ from: drawn.points[0], to: drawn.points.at(-1) });
  });
});
