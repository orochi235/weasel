import { describe, expect, it } from 'vitest';
import { RIGID_POSE_COMPOSITION, worldPosesOf } from '@weasel-js/core';
import { MIN_LANE_SIZE } from './containers/laneStack';
import { poolBoxFor, type DataRegion } from './dataContainers';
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

describe('a pool whose lanes fit once a short given size is raised to the least', () => {
  const lane = (id: string, axis: 'x' | 'y', index: number, size?: number): DataRegion => ({
    id, role: 'lane', axis, direct: [], unsized: size === undefined, pinned: false, fitted: false, index, parent: 'p',
    ...(size !== undefined ? { size } : {}),
  });
  const poolRegion = (axis: 'x' | 'y', box: { x: number; y: number; width: number; height: number }): DataRegion => ({
    id: 'p', role: 'pool', axis, direct: [], unsized: false, pinned: false, fitted: false, index: 0, box,
  });
  const along = (axis: 'x' | 'y', b: { width: number; height: number }) => (axis === 'y' ? b.height : b.width);

  it.each(['x', 'y'] as const)('keeps its box along %s, the unsized lane taking the rest', (axis) => {
    for (const short of [30, 20]) {
      const box = axis === 'y' ? { x: 0, y: 0, width: 400, height: 200 } : { x: 0, y: 0, width: 200, height: 400 };
      const data: DiagramData = {
        nodes: [], edges: [],
        containers: [{ id: 'p', role: 'pool', axis, box, lanes: [{ id: 'a', size: short }, { id: 'b' }] }],
      };
      for (const layout of ['none', 'layered'] as const) {
        const specs = diagramScene(data, { layout });
        expect(along(axis, boxOf(specs, 'p'))).toBe(200);
        expect(along(axis, boxOf(specs, 'a'))).toBe(MIN_LANE_SIZE);
        expect(along(axis, boxOf(specs, 'b'))).toBe(200 - MIN_LANE_SIZE);
      }
    }
  });

  it.each(['x', 'y'] as const)('answers its own box again when run on it, along %s', (axis) => {
    const cases: [number, (number | undefined)[]][] = [[200, [30, undefined]], [200, [20, undefined]], [100, [150, 100]], [100, [190, undefined]], [100, [undefined, undefined, undefined]]];
    for (const [length, sizes] of cases) {
      const lanes = sizes.map((size, i) => lane(`l${i}`, axis, i, size));
      const start = axis === 'y' ? { x: 0, y: 0, width: 400, height: length } : { x: 0, y: 0, width: length, height: 400 };
      const once = poolBoxFor(poolRegion(axis, start), lanes, start);
      const twice = poolBoxFor(poolRegion(axis, once.box), lanes, once.box);
      expect(twice).toEqual(once);
      expect(once.sizes.reduce((s, n) => s + n, 0)).toBe(along(axis, once.box));
    }
  });
});
