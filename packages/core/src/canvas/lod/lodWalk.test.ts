import { describe, expect, it } from 'vitest';
import type { View } from 'core/viewport/view';
import { createNodeShapes } from '../nodeShapeRegistry';
import type { NodeShapeEntry } from '../nodeShapeTypes';
import type { Ladder } from './ladder';
import { createLodState } from './lodState';
import { createLodWalk, type LadderNode } from './lodWalk';

const view = (scale: number): View => ({ x: 0, y: 0, scale: { x: scale, y: scale } });
const pose = (size: number) => ({ x: 0, y: 0, width: size, height: size });

describe('createLodWalk', () => {
  it('reads the ladder of the painter that draws a group', () => {
    const shapes = createNodeShapes();
    const ladder: Ladder = { rungs: [{ id: 'dot', fromPx: 0 }, { id: 'full', fromPx: 50 }] };
    shapes.register({ id: 'test:group', matches: (n) => n.kind === 'group', paint: () => [], ladder } as NodeShapeEntry);
    const walk = createLodWalk<LadderNode, unknown>({ shapes, dpr: 1, options: { collapseBelowPx: 20 } });
    const group: LadderNode = { id: 'g', kind: 'group' };
    expect(walk.pick(group, pose(10), view(1))?.rung).toBe('dot');
    expect(walk.pick(group, pose(100), view(1))?.rung).toBe('full');
  });
});
