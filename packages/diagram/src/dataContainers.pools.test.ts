import { describe, expect, it } from 'vitest';
import { RIGID_POSE_COMPOSITION, worldPosesOf } from '@weasel-js/core';
import { MIN_LANE_SIZE } from './containers/laneStack';
import type { DiagramData } from './dataTypes';
import { diagramScene, type DiagramSpec } from './fromData';

const boxOf = (specs: readonly DiagramSpec[], id: string) => {
  const { x, y, width, height } = worldPosesOf(specs, RIGID_POSE_COMPOSITION).get(id)! as { x: number; y: number; width: number; height: number };
  return { x, y, width, height };
};
const inside = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height;

describe('a pool box too small for its lanes', () => {
  const pool = (lanes: { id: string; size?: number }[]): DiagramData => ({
    nodes: [], edges: [],
    containers: [{ id: 'p', role: 'pool', box: { x: 0, y: 0, width: 400, height: 100 }, pinned: true, lanes }],
  });

  it('grows to hold lanes held at their least size', () => {
    const specs = diagramScene(pool([{ id: 'a' }, { id: 'b' }, { id: 'c' }]), { layout: 'none' });
    expect(boxOf(specs, 'p').height).toBe(3 * MIN_LANE_SIZE);
    expect(inside(boxOf(specs, 'c'), boxOf(specs, 'p'))).toBe(true);
  });

  it('keeps the sizes the lanes give, growing to hold them', () => {
    const specs = diagramScene(pool([{ id: 'a', size: 150 }, { id: 'b', size: 150 }]), { layout: 'none' });
    expect(boxOf(specs, 'b').height).toBe(150);
    expect(boxOf(specs, 'p').height).toBe(300);
  });
});
