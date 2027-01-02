import { describe, expect, it } from 'vitest';
import { diagramScene } from '../fromData';
import type { DataNode, DiagramData } from '../dataTypes';
import { crossingPairs, routedWires, wiresThroughBoxes } from './overlaps';

const box = (id: string, x: number, y: number, width = 10, height = 10, ports?: DataNode['ports']): DataNode => ({
  id, lines: [], at: { x, y }, width, height, pinned: true, ...(ports ? { ports } : {}),
});
const CENTER = [{ id: 'c', at: { u: 0.5, v: 0.5 } }];
const TOP = [{ id: 'top', at: { u: 0.5, v: 0 } }];

describe('overlaps', () => {
  it('counts two wires crossing at a corner both of them turn at', () => {
    const data: DiagramData = {
      nodes: [box('a', 0, 0, 10, 10, CENTER), box('b', 400, 400, 10, 10, CENTER), box('c', 400, 0, 10, 10, CENTER), box('d', 0, 400, 10, 10, CENTER)],
      edges: [
        { from: 'a', to: 'b', fromPort: 'c', toPort: 'c', router: 'straight', waypoints: [{ x: 205, y: 205 }] },
        { from: 'c', to: 'd', fromPort: 'c', toPort: 'c', router: 'straight', waypoints: [{ x: 205, y: 205 }] },
      ],
    };
    expect(crossingPairs(diagramScene(data, { layout: 'none' }))).toBe(1);
  });

  it('finds a wire running through a box between any two of its points', () => {
    const data: DiagramData = {
      nodes: [box('a', 0, 0, 10, 10, CENTER), box('b', 2400, 0, 10, 10, CENTER), box('mid', 1195, -5, 20, 20)],
      edges: [{ from: 'a', to: 'b', fromPort: 'c', toPort: 'c', router: 'straight' }],
    };
    const specs = diagramScene(data, { layout: 'none' });
    expect(routedWires(specs)[0]!.points).toHaveLength(2);
    expect(wiresThroughBoxes(data, specs)).toHaveLength(1);
  });

  it('counts wires from two ports a unit apart that cross just after leaving them, and not two from one port', () => {
    const ports = [{ id: 'p1', at: { u: 0.5, v: 1 } }, { id: 'p2', at: { u: 0.51, v: 1 } }];
    const nodes = [box('p', 0, 0, 100, 10, ports), box('q', 400, 400, 10, 10, TOP), box('r', -400, 400, 10, 10, TOP)];
    const apart: DiagramData = {
      nodes,
      edges: [
        { from: 'p', to: 'q', fromPort: 'p1', toPort: 'top', router: 'straight', waypoints: [{ x: 52, y: 12 }] },
        { from: 'p', to: 'r', fromPort: 'p2', toPort: 'top', router: 'straight', waypoints: [{ x: 49, y: 12 }] },
      ],
    };
    expect(crossingPairs(diagramScene(apart, { layout: 'none' }))).toBe(1);
    const shared: DiagramData = {
      nodes,
      edges: [
        { from: 'p', to: 'q', fromPort: 'p1', toPort: 'top', router: 'straight' },
        { from: 'p', to: 'r', fromPort: 'p1', toPort: 'top', router: 'straight' },
      ],
    };
    expect(crossingPairs(diagramScene(shared, { layout: 'none' }))).toBe(0);
  });

  it('reads cluster membership the way the diagram build does, a cluster naming itself included', () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }],
      edges: [{ from: 'a', to: 'b' }],
      clusters: [{ id: 'g', members: ['a', 'g'] }],
    };
    expect(wiresThroughBoxes(data, diagramScene(data))).toEqual([]);
  });
});
