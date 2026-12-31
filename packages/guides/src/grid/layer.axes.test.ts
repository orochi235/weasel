import { describe, expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { DrawCommand, GroupDrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import type { NodeId } from '@weasel-js/routing';
import type { GridAxis } from './axes';
import { createGridLayer } from './layer';
import { sceneGridRegions } from './regions';

/** A path's coordinates in world units: `coords` measured from its `origin`. */
const worldCoords = (path: unknown): number[] => {
  const { coords, origin } = path as { coords: ArrayLike<number>; origin?: { x: number; y: number } };
  return Array.from(coords, (v, i) => v + (i % 2 ? origin?.y ?? 0 : origin?.x ?? 0));
};

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 100, height: 100, dpr: 1 };
const BOUNDS = () => ({ x: 0, y: 0, width: 100, height: 100 });

const segments = (tree: readonly DrawCommand[]): number[][] => tree.flatMap((c) =>
  c.kind === 'group' ? segments((c as GroupDrawCommand).children) : [(c as PathDrawCommand).path.kind === 'polygon'
    ? worldCoords((c as PathDrawCommand).path) : []]);
const verticals = (tree: readonly DrawCommand[]) => segments(tree).filter((c) => c[0] === c[2]);
const horizontals = (tree: readonly DrawCommand[]) => segments(tree).filter((c) => c[1] === c[3]);

describe('createGridLayer — a rule per axis', () => {
  it('draws no lines on an axis left out', () => {
    const tree = createGridLayer({ spacing: { y: 25 }, bounds: BOUNDS }).draw(undefined, VIEW, DIMS);
    expect(verticals(tree)).toEqual([]);
    expect(horizontals(tree).map((c) => c[1])).toEqual([0, 25, 50, 75, 100]);
  });

  it('draws explicit lines where they are', () => {
    const tree = createGridLayer({ spacing: { x: { at: [10, 40, 55] }, y: 50 }, bounds: BOUNDS }).draw(undefined, VIEW, DIMS);
    expect(verticals(tree).map((c) => c[0])).toEqual([10, 40, 55]);
  });

  it('keeps the same explicit lines when thinning them wherever the view is panned', () => {
    const layer = createGridLayer({ spacing: { x: { at: [0, 3, 6, 9] } } });
    const kept = (x: number) => verticals(layer.draw(undefined, { ...VIEW, x }, DIMS)).map((c) => c[0]);
    expect(kept(0)).toEqual([0, 6]);
    expect(kept(2)).toEqual([6]);
  });

  it('limits a pitch to its range, and the lines across it to that range', () => {
    const tree = createGridLayer({ spacing: { x: { pitch: 10, offset: 5, from: 25, to: 45 }, y: 50 }, bounds: BOUNDS })
      .draw(undefined, VIEW, DIMS);
    expect(verticals(tree).map((c) => c[0])).toEqual([25, 35, 45]);
    expect(verticals(tree).every((c) => c[1] === 0 && c[3] === 100)).toBe(true);
    expect(horizontals(tree).map((c) => [c[0], c[2]])).toEqual([[25, 45], [25, 45], [25, 45]]);
  });

  it('draws a range of no length as the one explicit line it is, with whole lines across it', () => {
    const draw = (x: GridAxis) => segments(createGridLayer({ spacing: { x, y: 50 }, bounds: BOUNDS }).draw(undefined, VIEW, DIMS));
    const drawn = draw({ pitch: 20, from: 40, to: 40 });
    expect(drawn).toContainEqual([0, 50, 100, 50]);
    const sorted = (s: number[][]) => s.map(String).sort();
    expect(sorted(drawn)).toEqual(sorted(draw({ at: [40] })));
  });

  it('accents only an axis with a pitch', () => {
    const accent = { paint: { kind: 'solid' as const, color: 'red' }, width: 1 };
    const tree = createGridLayer({
      spacing: { x: { at: [10, 40] }, y: 10 }, accentEvery: 5, bounds: BOUNDS, style: { accent },
    }).draw(undefined, VIEW, DIMS);
    const red = ((tree[0] as GroupDrawCommand).children as PathDrawCommand[]).filter((c) => c.stroke === undefined ? false : (c.stroke.paint as { color?: string }).color === 'red');
    expect(red.every((c) => c.path.kind === 'polygon' && worldCoords(c.path)[1] === worldCoords(c.path)[3])).toBe(true);
    expect(red.map((c) => worldCoords(c.path)[1])).toEqual([0, 50, 100]);
  });
});

describe('createGridLayer — containers with grids of their own', () => {
  function scene() {
    const s = createScene<object, 'default', Bounds>({ systemLayers: [{ id: 'default', visible: true, locked: false }] });
    const holes = s.add({ kind: 'group', layer: 'default', pose: { x: 10, y: 10, width: 30, height: 30 }, data: {} }) as string;
    const blank = s.add({ kind: 'group', layer: 'default', pose: { x: 60, y: 10, width: 30, height: 30 }, data: {} }) as string;
    s.add({ kind: 'group', layer: 'default', pose: { x: 60, y: 60, width: 30, height: 30 }, data: {} });
    const gridOf = (id: NodeId) => (id === holes ? { x: 15 } : id === blank ? null : undefined);
    return { regions: sceneGridRegions(s, { gridOf }), holes, blank };
  }

  it('records each container that has a grid of its own, or none', () => {
    const { regions } = scene();
    expect(regions.map((r) => r.spacing)).toEqual([{ x: 15 }, null]);
    expect(regions[0]!.chain).toBeUndefined();
  });

  it('draws a container\'s own grid in its frame, and none in a container whose grid is null', () => {
    const { regions } = scene();
    const [clipped] = createGridLayer({ spacing: 20, regions: () => regions, bounds: BOUNDS }).draw(undefined, VIEW, DIMS);
    const [root, holes, ...rest] = (clipped as GroupDrawCommand).children;
    expect((root as GroupDrawCommand).clip).toBeDefined();
    // Drawn in the container's frame, from its corner: lines at 0, 15 and 30 of it, x only.
    expect(verticals([holes!]).map((c) => c[0])).toEqual([0, 15, 30]);
    expect(horizontals([holes!])).toEqual([]);
    expect(rest).toEqual([]);
  });
});
