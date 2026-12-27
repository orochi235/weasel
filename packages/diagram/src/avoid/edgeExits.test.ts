import { describe, expect, it } from 'vitest';
import { edgeBetween, rectShape } from './avoidFixture';
import { createAvoidRouter } from './router';
import type { AvoidObstacle } from './types';

describe('choosing among an end’s ports', () => {
  it('leaves through another connector’s label when the only port clear of it has no room to leave', () => {
    const a = rectShape('a', 0, 0);
    const b = rectShape('b', 400, 0);
    const label: AvoidObstacle = { id: 'L', kind: 'label', edge: 'other', box: { x: 102, y: 27, width: 3, height: 6 } };
    // Its clearance holds the end of the north port's stub, though the stub stays clear of the shape itself.
    const above = rectShape('above', 40, -30, 20, 14);
    const routes = createAvoidRouter().update({ obstacles: [a, b, label, above], edges: [edgeBetween('ab', a, b, 'ne', 'w')] });
    expect(routes.get('ab')).toEqual([]);
  });
});
