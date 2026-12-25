import { describe, expect, it } from 'vitest';
import { rectsOverlap, type Rect } from '@weasel-js/geom';
import { containerShape } from './containers/layouts';
import { bodyBox } from './containers/trait';
import { placeContainers, type PlacedNodeSize } from './dataContainerPlace';
import { containerLayoutNodes, resolveContainers } from './dataContainers';
import type { DataContainer } from './dataTypes';
import { grownBy } from './footprint';

const PAD = 8;

/** Places `containers` holding `nodes` as `diagramScene` does, with layout leaving every region where it started. */
function place(containers: DataContainer[], nodes: Record<string, PlacedNodeSize>): Map<string, Rect> {
  const nodeIds = new Set(Object.keys(nodes));
  const regions = resolveContainers(containers, new Set(nodeIds), nodeIds);
  const layout = containerLayoutNodes(regions, { padding: PAD, seed: () => ({ x: 0, y: 0 }) });
  const placed = new Map(layout.nodes.map((n) => [n.id, n.bounds]));
  return placeContainers(regions, layout, placed, new Map(Object.entries(nodes)), PAD);
}

const within = (a: Rect, b: Rect) =>
  a.x >= b.x - 1e-9 && a.y >= b.y - 1e-9 && a.x + a.width <= b.x + b.width + 1e-9 && a.y + a.height <= b.y + b.height + 1e-9;

const node = (width = 60, height = 30): PlacedNodeSize => ({ width, height });

describe('placeContainers seeds by footprint', () => {
  it('keeps auto-placed members clear of each other\'s outside labels', () => {
    const margin = { top: 0, right: 50, bottom: 0, left: 0 };
    const out = place(
      [{ id: 'c', role: 'container', box: { x: 0, y: 0, width: 400, height: 200 }, members: ['a', 'b', 'd'] }],
      { a: { ...node(), margin }, b: { ...node(), margin }, d: node() },
    );
    const feet = ['a', 'b', 'd'].map((id) => grownBy(out.get(id)!, id === 'd' ? undefined : margin));
    for (let i = 0; i < feet.length; i++) for (let j = i + 1; j < feet.length; j++) expect(rectsOverlap(feet[i]!, feet[j]!)).toBe(false);
  });

  it.each(['x', 'y'] as const)('seats a fitted container, and one inside it, in a lane\'s body, along %s', (axis) => {
    const out = place([
      { id: 'p', role: 'pool', axis, box: { x: 0, y: 0, width: 600, height: 600 }, lanes: [{ id: 'l', members: ['f', 'm'] }] },
      { id: 'f', role: 'container', members: ['g', 'n1'] },
      { id: 'g', role: 'container', members: ['n2'] },
    ], { n1: node(), n2: node(), m: node() });
    const lane = bodyBox(out.get('l')!, containerShape('lane', axis).header);
    expect(within(out.get('f')!, lane)).toBe(true);
    expect(within(out.get('g')!, out.get('f')!)).toBe(true);
    expect(within(out.get('n2')!, out.get('g')!)).toBe(true);
    expect(within(out.get('n1')!, out.get('f')!)).toBe(true);
    expect(rectsOverlap(out.get('g')!, out.get('n1')!)).toBe(false);
    expect(rectsOverlap(out.get('f')!, out.get('m')!)).toBe(false);
  });

  it('keeps a fitted container clear of a sibling seeded on the row above it', () => {
    // So narrow that `m` and the fitted `f` take a row each.
    const out = place([
      { id: 'c', role: 'container', box: { x: 0, y: 0, width: 140, height: 300 }, members: ['m', 'f'] },
      { id: 'f', role: 'container', members: ['n'] },
    ], { m: node(), n: node() });
    expect(rectsOverlap(out.get('f')!, out.get('m')!)).toBe(false);
    expect(within(out.get('f')!, bodyBox(out.get('c')!, containerShape('container').header))).toBe(true);
  });

  it('leaves a fitted container where its placed member puts it, seeding the rest clear of its whole box', () => {
    const out = place([
      { id: 'c', role: 'container', box: { x: 0, y: 0, width: 400, height: 300 }, members: ['f', 'm'] },
      { id: 'f', role: 'container', members: ['a', 'b'] },
    ], { a: { ...node(), at: { x: 40, y: 60 } }, b: node(), m: node() });
    expect(out.get('a')).toMatchObject({ x: 40, y: 60 });
    expect(rectsOverlap(out.get('a')!, out.get('b')!)).toBe(false);
    expect(within(out.get('b')!, out.get('f')!)).toBe(true);
    expect(rectsOverlap(out.get('f')!, out.get('m')!)).toBe(false);
  });
});
