import { describe, expect, it } from 'vitest';
import {
  createScene,
  RIGID_POSE_COMPOSITION,
  type Bounds,
  type DrawCommand,
  type GroupDrawCommand,
  type PathDrawCommand,
  type UnitScope,
} from '@weasel-js/core';
import { transformPoint, mat3, multiply, PATH_Z, rotateAboutPoint, scale, translate, type Affine } from '@weasel-js/geom';
import { createCellHighlightLayer } from './cellHighlight';
import { createGridLayer } from './layer';
import { pointToGridCell } from './pointToGridCell';
import { regionAt, sceneGridRegions, type GridRegion } from './regions';

/** A path's coordinates in world units: `coords` measured from its `origin`. */
const worldCoords = (path: unknown): number[] => {
  const { coords, origin } = path as { coords: ArrayLike<number>; origin?: { x: number; y: number } };
  return Array.from(coords, (v, i) => v + (i % 2 ? origin?.y ?? 0 : origin?.x ?? 0));
};

const ROOT: UnitScope = { system: { base: 'u', units: { u: 1 } } };
/** Ten of its units are five of the root's. */
const HALF: UnitScope = { system: { base: 'h', units: { h: 1 } }, scale: 0.5 };
/** Ten of its units are one of the scope around it. */
const TENTH: UnitScope = { system: { base: 't', units: { t: 1 } }, scale: 0.1 };

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 100, height: 100, dpr: 1 };

const square = (x: number, y: number, size: number) => [
  { x, y }, { x: x + size, y }, { x: x + size, y: y + size }, { x, y: y + size },
];

/** Every path a group draws, through the groups its clips nest in it. */
const pathsIn = (g: DrawCommand): DrawCommand[] =>
  g.kind === 'group' ? (g as GroupDrawCommand).children.flatMap(pathsIn) : [g];

/** The x of every vertical line a group draws. */
const verticals = (g: DrawCommand): number[] =>
  pathsIn(g)
    .filter((c): c is PathDrawCommand => c.kind === 'path')
    .filter((c) => c.path.kind === 'polygon')
    .map((c) => worldCoords(c.path))
    .filter((c) => c[0] === c[2])
    .map((c) => c[0]!);

/** What a layer given `bounds` draws, inside the clip to them. */
const inBounds = (tree: readonly DrawCommand[]): DrawCommand[] => {
  expect(tree).toHaveLength(1);
  return (tree[0] as GroupDrawCommand).children;
};

/** How many closed contours a group's clip has. */
const contours = (g: DrawCommand): number =>
  Array.from(((g as GroupDrawCommand).clip as { commands: Uint8Array }).commands).filter((c) => c === PATH_Z).length;

describe('createGridLayer — unit scopes', () => {
  const region: GridRegion = { outline: square(20, 20, 40), chain: [ROOT, HALF] };

  it('draws a region on its own scope\'s pitch, and cuts it out of the root lattice', () => {
    const layer = createGridLayer({
      spacing: 10,
      scopes: { root: ROOT },
      regions: () => [region],
      bounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    const [root, inner] = inBounds(layer.draw(undefined, VIEW, DIMS));
    expect(verticals(root!)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect((root as GroupDrawCommand).clip).toMatchObject({ kind: 'polygon', fillRule: 'evenodd' });
    expect(contours(root!)).toBe(2);
    expect(verticals(inner!)).toEqual([20, 25, 30, 35, 40, 45, 50, 55, 60]);
    expect(contours(inner!)).toBe(1);
  });

  it('keeps the root lattice out of where two regions overlap and where a region overhangs', () => {
    const layer = createGridLayer({
      spacing: 10,
      scopes: { root: ROOT },
      regions: () => [region, { outline: square(50, 50, 80), chain: [ROOT, HALF] }],
      bounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    const [root] = inBounds(layer.draw(undefined, VIEW, DIMS));
    // Even-odd over one clip would count the overlap and the overhang inside twice and put them back;
    // each clip here holds the outline and at most one hole, and they intersect.
    const clips: number[] = [];
    for (let g: DrawCommand | undefined = root; g?.kind === 'group'; g = (g as GroupDrawCommand).children[0]) clips.push(contours(g));
    expect(clips).toEqual([2, 2, 1]);
  });

  it('takes the later of two overlapping regions at a point, as it paints on top', () => {
    const later: GridRegion = { outline: square(50, 50, 30), chain: [ROOT, HALF] };
    expect(regionAt([region, later], { x: 55, y: 55 })).toBe(later);
    expect(regionAt([region, later], { x: 25, y: 25 })).toBe(region);
  });

  it('cuts a nested region where it overhangs its parent out of the lattice around the parent, and hits it there', () => {
    const child: GridRegion = { outline: square(50, 30, 20), chain: [ROOT, HALF, TENTH] };
    const layer = createGridLayer({
      spacing: 10,
      scopes: { root: ROOT },
      regions: () => [{ ...region, regions: [child] }],
      bounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    const [root] = inBounds(layer.draw(undefined, VIEW, DIMS));
    const clips: number[] = [];
    for (let g: DrawCommand | undefined = root; g?.kind === 'group'; g = (g as GroupDrawCommand).children[0]) clips.push(contours(g));
    expect(clips).toEqual([2, 2, 1]);
    expect(regionAt([{ ...region, regions: [child] }], { x: 65, y: 35 })).toBe(child);
  });

  it('cuts a nested region out of the one around it', () => {
    const nested: GridRegion = { ...region, regions: [{ outline: square(30, 30, 10), chain: [ROOT, HALF, TENTH] }] };
    const layer = createGridLayer({
      spacing: 10,
      scopes: { root: ROOT },
      regions: () => [nested],
      bounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    const far = inBounds(layer.draw(undefined, VIEW, DIMS));
    expect(contours(far[0]!)).toBe(2);
    expect(contours(far[1]!)).toBe(2);
    // Its 0.5-unit lines sit under the 4 px floor at this zoom, so the nested
    // region draws nothing; at 8x they show.
    expect(far).toHaveLength(2);
    const near = inBounds(layer.draw(undefined, { x: 0, y: 0, scale: { x: 8, y: 8 } }, { ...DIMS, width: 800, height: 800 }));
    expect(verticals(near[2]!)).toEqual(Array.from({ length: 21 }, (_, k) => 30 + k / 2));
  });

  it('runs a region\'s lattice through the bounds\' corner, as snapping does', () => {
    const layer = createGridLayer({
      spacing: 10,
      scopes: { root: ROOT },
      regions: () => [{ outline: square(21, 21, 20), chain: [ROOT, HALF] }],
      bounds: () => ({ x: 3, y: 3, width: 90, height: 90 }),
    });
    const [, inner] = inBounds(layer.draw(undefined, VIEW, DIMS));
    expect(verticals(inner!)).toEqual([23, 28, 33, 38]);
  });

  it('draws one flat lattice with no regions and no bounds', () => {
    const layer = createGridLayer({ spacing: 10, scopes: { root: ROOT }, regions: () => [] });
    expect(layer.draw(undefined, VIEW, DIMS).every((c) => c.kind === 'path')).toBe(true);
  });
});

describe('sceneGridRegions', () => {
  it('nests the scoped containers of a scene, each with its chain', () => {
    const scene = createScene<object, 'default', Bounds>({ systemLayers: [{ id: 'default', visible: true, locked: false }] });
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    const outer = scene.add({ kind: 'group', layer: 'default', pose, data: {}, units: HALF });
    const plain = scene.add({ kind: 'group', layer: 'default', parent: outer, pose, data: {} });
    const inner = scene.add({ kind: 'group', layer: 'default', parent: plain, pose, data: {}, units: TENTH });
    scene.add({ kind: 'group', layer: 'default', pose, data: {} });

    const regions = sceneGridRegions(scene, { root: ROOT }, (id) => square(id === inner ? 1 : 0, 0, 1));
    expect(regions).toHaveLength(1);
    expect(regions[0]!.chain).toEqual([ROOT, HALF]);
    expect(regions[0]!.regions).toHaveLength(1);
    expect(regions[0]!.regions![0]).toMatchObject({ chain: [ROOT, HALF, TENTH], outline: square(1, 0, 1) });
  });

  it('leaves out a container with no outline, and everything inside it', () => {
    const scene = createScene<object, 'default', Bounds>({ systemLayers: [{ id: 'default', visible: true, locked: false }] });
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    const outer = scene.add({ kind: 'group', layer: 'default', pose, data: {}, units: HALF });
    scene.add({ kind: 'group', layer: 'default', parent: outer, pose, data: {}, units: TENTH });
    expect(sceneGridRegions(scene, { root: ROOT }, () => null)).toEqual([]);
  });
});

describe('a hovered cell in a scoped grid', () => {
  const regions: GridRegion[] = [{ outline: square(20, 20, 40), chain: [ROOT, HALF] }];

  it('is on the lattice of the region under it, at its size', () => {
    expect(pointToGridCell({ x: 31, y: 26 }, 10, undefined, undefined, { scopes: { root: ROOT }, regions }))
      .toEqual({ col: 6, row: 5, box: { x: 30, y: 25, width: 5, height: 5 } });
    expect(pointToGridCell({ x: 71, y: 26 }, 10, undefined, undefined, { scopes: { root: ROOT }, regions }))
      .toEqual({ col: 7, row: 2, box: { x: 70, y: 20, width: 10, height: 10 } });
  });
});

/** `square`, in a frame's own coordinates, carried to world. */
const squareIn = (frame: Affine, x: number, y: number, size: number) =>
  square(x, y, size).map((p) => {
    const [wx, wy] = transformPoint(frame, p.x, p.y);
    return { x: wx, y: wy };
  });

const TURN = Math.PI / 6;

describe('createGridLayer — a region\'s own frame', () => {
  it('draws a region\'s lattice in its frame, from its origin', () => {
    const frame = translate(23, 21);
    const layer = createGridLayer({
      spacing: 10,
      scopes: { root: ROOT },
      regions: () => [{ outline: squareIn(frame, 0, 0, 40), chain: [ROOT, HALF], frame }],
      bounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    const [, inner] = inBounds(layer.draw(undefined, VIEW, DIMS));
    const turned = (inner as GroupDrawCommand).children[0] as GroupDrawCommand;
    expect(turned.transform).toEqual(mat3.fromAffine(frame));
    expect(verticals(turned)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40]);
  });

  it('turns the lattice with a turned region, and keeps its lines a pixel wide', () => {
    const frame = multiply(rotateAboutPoint(40, 40, TURN), translate(20, 20));
    const layer = createGridLayer({
      spacing: 10,
      scopes: { root: ROOT },
      regions: () => [{ outline: squareIn(frame, 0, 0, 40), chain: [ROOT, HALF], frame }],
      bounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    const [, inner] = inBounds(layer.draw(undefined, { x: 0, y: 0, scale: { x: 2, y: 2 } }, { ...DIMS, width: 200, height: 200 }));
    const turned = (inner as GroupDrawCommand).children[0] as GroupDrawCommand;
    expect(turned.transform).toEqual(mat3.fromAffine(frame));
    expect(verticals(turned)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40]);
    const line = turned.children[0] as PathDrawCommand;
    expect(line.stroke!.width).toBeCloseTo(0.5, 9);
  });

  it('clips a turned region crossing the bounds\' edge to the bounds', () => {
    const frame = multiply(rotateAboutPoint(40, 40, TURN), translate(20, 20));
    const layer = createGridLayer({
      spacing: 10,
      regions: () => [{ outline: squareIn(frame, 0, 0, 40), frame }],
      bounds: () => ({ x: 0, y: 0, width: 40, height: 100 }),
    });
    const [clipped, ...rest] = layer.draw(undefined, VIEW, DIMS);
    expect(rest).toEqual([]);
    expect(worldCoords((clipped as GroupDrawCommand).clip)).toEqual([0, 0, 40, 0, 40, 100, 0, 100]);
    expect(pathsIn(clipped!).length).toBeGreaterThan(0);
  });

  it('measures a pixel in a stretched frame\'s own units', () => {
    const frame = multiply(translate(20, 20), scale(2, 2));
    const layer = createGridLayer({
      spacing: 10,
      scopes: { root: ROOT },
      regions: () => [{ outline: squareIn(frame, 0, 0, 20), chain: [ROOT, HALF], frame }],
      bounds: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    const [, inner] = inBounds(layer.draw(undefined, VIEW, DIMS));
    const turned = (inner as GroupDrawCommand).children[0] as GroupDrawCommand;
    expect((turned.children[0] as PathDrawCommand).stroke!.width).toBeCloseTo(0.5, 9);
  });
});

describe('sceneGridRegions — frames', () => {
  it('gives a container its box frame, and its outline turned with it', () => {
    const scene = createScene<object, 'default', Bounds>({
      systemLayers: [{ id: 'default', visible: true, locked: false }], composition: RIGID_POSE_COMPOSITION,
    });
    scene.add({ kind: 'group', layer: 'default', pose: { x: 20, y: 20, width: 40, height: 40, rotation: TURN } as Bounds, data: {}, units: HALF });
    const [region] = sceneGridRegions(scene, { root: ROOT });
    const frame = multiply(rotateAboutPoint(40, 40, TURN), translate(20, 20));
    region!.frame!.forEach((v, i) => expect(v).toBeCloseTo(frame[i]!, 9));
    squareIn(frame, 0, 0, 40).forEach((p, i) => {
      expect(region!.outline[i]!.x).toBeCloseTo(p.x, 9);
      expect(region!.outline[i]!.y).toBeCloseTo(p.y, 9);
    });
  });
});

describe('a hovered cell in a turned region', () => {
  const frame = multiply(rotateAboutPoint(40, 40, TURN), translate(20, 20));
  const regions: GridRegion[] = [{ outline: squareIn(frame, 0, 0, 40), chain: [ROOT, HALF], frame }];

  it('is counted in the region\'s frame, and carries it', () => {
    const [x, y] = transformPoint(frame, 12, 7);
    expect(pointToGridCell({ x, y }, 10, undefined, undefined, { scopes: { root: ROOT }, regions }))
      .toEqual({ col: 2, row: 1, box: { x: 10, y: 5, width: 5, height: 5 }, frame });
  });

  it('is highlighted in its frame', () => {
    const layer = createCellHighlightLayer({ getCell: () => ({ col: 2, row: 1, box: { x: 10, y: 5, width: 5, height: 5 }, frame }) });
    expect(layer.draw(undefined, VIEW, DIMS)[0]).toMatchObject({
      kind: 'group',
      transform: mat3.fromAffine(frame),
      children: [{ path: { kind: 'rect', x: 10, y: 5, width: 5, height: 5 } }],
    });
  });
});
