import { describe, expect, it } from 'vitest';
import { loadFontOutlines, registerFontOutlines, unregisterFontOutlines } from '@weasel-js/font';
import type { Stroke } from '@weasel-js/paint';
import { PATH_L, PATH_M, PATH_Z, type Scale2 } from '@weasel-js/geom';
import { outsetBox } from 'core/geometry/inkExtents';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose } from 'core/scene/types';
import { polylineFromPoints, type Path } from '@weasel-js/geom';
import { drawnAabbOf, drawnBoundsOf, contentBoxes, inkExtentsOf, scaleInPlane } from './drawnBounds';
import { drawnBoundsScene } from '../nodeDraw/derivedPath';

const RED = { kind: 'solid', color: '#f00' } as const;
const stroke = (s: Partial<Stroke> = {}): Stroke => ({ paint: RED, width: 10, ...s });

function sceneWith(nodes: { id: string; data: unknown; pose: RectPose; parent?: string; kind?: 'mark' | 'group' }[]) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  for (const n of nodes) {
    scene.add({
      id: asNodeId(n.id), kind: n.kind ?? 'mark', layer: 'main', data: n.data, pose: n.pose,
      ...(n.parent ? { parent: asNodeId(n.parent) } : {}),
    } as never);
  }
  return scene;
}

const BOX: RectPose = { x: 0, y: 0, width: 100, height: 100 };

function boxOf(data: unknown, pose: RectPose = BOX, opts: { includeStroke?: boolean; scale?: number | Scale2 } = {}) {
  const scene = sceneWith([{ id: 'a', data, pose }]);
  return drawnBoundsOf(scene, asNodeId('a'), pose, opts);
}

describe('drawnBoundsOf', () => {
  it('is the pose box for a node with no stroke', () => {
    expect(boxOf({ shape: 'rect' })).toEqual(BOX);
  });

  it('grows a rect by half a centered stroke', () => {
    expect(boxOf({ shape: 'rect', stroke: stroke() })).toEqual({ x: -5, y: -5, width: 110, height: 110 });
  });

  it('honors the stroke align', () => {
    expect(boxOf({ shape: 'rect', stroke: stroke({ align: 'inner' }) })).toEqual(BOX);
    expect(boxOf({ shape: 'ellipse', stroke: stroke({ align: 'outer' }) }))
      .toEqual({ x: -10, y: -10, width: 120, height: 120 });
  });

  it('resolves a screen-pixel width at the view scale', () => {
    expect(boxOf({ shape: 'rect', stroke: stroke({ width: { px: 10 } }) }, BOX, { scale: 2 }))
      .toEqual({ x: -2.5, y: -2.5, width: 105, height: 105 });
  });

  it('reads a variable-width stroke by the width at each corner', () => {
    // Only the top-right corner is wide; the other sides stand off by half the narrow width.
    expect(boxOf({ shape: 'rect', stroke: stroke({ width: 2, vertexWidths: [2, 20, 2, 2] }) }))
      .toEqual({ x: -1, y: -10, width: 111, height: 111 });
  });

  it('is the pose box when stroke is opted out', () => {
    expect(boxOf({ shape: 'rect', stroke: stroke() }, BOX, { includeStroke: false })).toEqual(BOX);
  });

  it.each([false, true])('includes member geometry without strokes (derived: %s)', (derived) => {
    const group = asNodeId('g');
    const scene = sceneWith([
      { id: group, kind: derived ? 'mark' : 'group', data: {}, pose: BOX },
      { id: 'child', parent: group, data: { shape: 'rect', stroke: stroke() }, pose: { ...BOX, x: 200 } },
    ]);
    const reader = {
      get: scene.get,
      childrenOf: scene.childrenOf,
      derivedPathOf: (id: string): Path | undefined => derived && id === group ? { kind: 'rect', ...BOX } : undefined,
    };
    expect(drawnBoundsOf(reader, group, BOX, { includeStroke: false })).toEqual({ ...BOX, width: 300 });
  });

  it('keeps a turned node oriented, grown in its own frame', () => {
    const turned = { ...BOX, rotation: Math.PI / 4 };
    expect(boxOf({ shape: 'rect', stroke: stroke() }, turned))
      .toEqual({ x: -5, y: -5, width: 110, height: 110, rotation: Math.PI / 4 });
  });

  it('covers a miter spike on a path exactly', () => {
    // A V whose tip points down: a miter join reaches below the tip by
    // half the width over the sine of the half angle.
    const path = {
      kind: 'polygon' as const,
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L]),
      coords: new Float32Array([0, 0, 50, 100, 100, 0]),
      fillRule: 'nonzero' as const,
    };
    const b = boxOf({ path, fill: null, stroke: stroke({ width: 10, join: 'miter', miterLimit: 10, cap: 'butt' }) });
    const half = Math.atan2(50, 100);
    expect(b.y + b.height).toBeCloseTo(100 + 5 / Math.sin(half), 3);
    // Each butt end is square to its slanted leg, so a corner rises above it.
    expect(b.y).toBeCloseTo(-5 * 50 / Math.hypot(50, 100), 3);
  });

  it('boxes a group around its members as drawn', () => {
    const scene = sceneWith([
      { id: 'g', kind: 'group', data: {}, pose: { x: 0, y: 0, width: 200, height: 100 } },
      { id: 'a', parent: 'g', data: { shape: 'rect', stroke: stroke() }, pose: BOX },
      { id: 'b', parent: 'g', data: { shape: 'rect' }, pose: { x: 100, y: 0, width: 100, height: 100 } },
    ]);
    const g = asNodeId('g');
    expect(drawnBoundsOf(scene, g, scene.get(g)!.pose)).toEqual({ x: -5, y: -5, width: 205, height: 110 });
  });
});

it.each([undefined, Math.PI / 4])('omits members without a pose (rotation: %s)', (rotation) => {
  const group = asNodeId('g');
  const valid = asNodeId('valid');
  const invalid = asNodeId('invalid');
  const groupPose = { ...BOX, rotation };
  const validPose = { ...BOX, x: 200 };
  const scene = sceneWith([
    { id: group, kind: 'group', data: {}, pose: groupPose },
    { id: valid, parent: group, data: { shape: 'rect' }, pose: validPose },
    { id: invalid, parent: group, data: { shape: 'rect' }, pose: BOX },
  ]);
  const reference = sceneWith([
    { id: group, kind: 'group', data: {}, pose: groupPose },
    { id: valid, parent: group, data: { shape: 'rect' }, pose: validPose },
  ]);
  const withoutInvalid = contentBoxes(reference, (id) => reference.get(id)?.pose);
  const boxes = contentBoxes(scene, (id) => id === invalid ? undefined : scene.get(id)?.pose);
  expect(boxes.boxOf(group)).toEqual(withoutInvalid.boxOf(group));
  expect(boxes.childrenBoxOf(group)).toEqual(validPose);
});

it.each([false, true])('includes world-space children of a singular container (nested: %s)', (nested) => {
  const singular = { ...BOX, transform: [0, 0, 0, 1] as const };
  const child = { ...BOX, x: 200 };
  const group = asNodeId('group');
  const scene = sceneWith([
    ...(nested ? [{ id: 'outer', kind: 'group' as const, data: {}, pose: BOX }] : []),
    { id: group, kind: 'group', data: {}, pose: singular, parent: nested ? 'outer' : undefined },
    { id: 'child', parent: group, data: { shape: 'rect' }, pose: child },
  ]);
  const root = asNodeId(nested ? 'outer' : group);
  const expected = { ...BOX, x: nested ? 0 : 50, width: nested ? 300 : 250 };
  expect(drawnAabbOf(scene, root, scene.get(root)!.pose)).toEqual(expected);
  const boxes = contentBoxes(scene, (id) => scene.get(id)?.pose);
  expect(boxes.boxOf(root)).toEqual(expected);
  expect(boxes.childrenBoxOf(group)).toEqual(child);
});

describe('drawnBoundsOf, a { px } stroke on screen', () => {
  const STRETCH = { x: 4, y: 1 };

  it('outsets each side by the stroke as it lands on screen under a stretched view', () => {
    expect(boxOf({ shape: 'rect', stroke: stroke({ width: { px: 10 } }) }, BOX, { scale: STRETCH }))
      .toEqual({ x: -1.25, y: -5, width: 102.5, height: 110 });
  });

  it('measures across a skewing transform', () => {
    const skewed = { ...BOX, transform: [1, 0, 1, 1] as const };
    const b = boxOf({ shape: 'ellipse', stroke: stroke({ width: { px: 10 } }) }, skewed, { scale: { x: 1, y: 1 } });
    // Across the slanted sides a pixel is √2 units of the box's own x.
    expect(b.x).toBeCloseTo(-5 * Math.SQRT2, 9);
    expect(b.width).toBeCloseTo(100 + 10 * Math.SQRT2, 9);
    expect(b).toMatchObject({ y: -5, height: 110, transform: [1, 0, 1, 1] });
  });

  it('measures equivalent view scales alike on a transformed pose', () => {
    const transformed = { ...BOX, rotation: 0.4, transform: [2, 0, 1, 1] as const };
    const data = { shape: 'rect', stroke: stroke({ width: { px: 10 } }) };
    const perAxis = boxOf(data, transformed, { scale: { x: 1, y: 1 } });
    expect(boxOf(data, transformed, { scale: 1 })).toEqual(perAxis);
    expect(boxOf(data, transformed)).toEqual(perAxis);
  });

  it('converts the default view scale to the layer plane', () => {
    const planeOf = () => ({ scale: { x: 2, y: 4 }, offset: { x: 0, y: 0 } });
    const perAxis = { x: 0.5, y: 0.25 };
    expect(scaleInPlane({ planeOf, scale: 1 }, 'far')).toEqual(perAxis);
    expect(scaleInPlane({ planeOf }, 'far')).toEqual(perAxis);
  });

  it('builds a path\'s ribbon in screen space', () => {
    const square = {
      kind: 'polygon' as const,
      commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
      coords: new Float32Array([0, 0, 100, 0, 100, 100, 0, 100]),
      fillRule: 'nonzero' as const,
    };
    const b = boxOf({ path: square, fill: null, stroke: stroke({ width: { px: 8 }, join: 'miter' }) }, BOX, { scale: STRETCH });
    expect(b.x).toBeCloseTo(-1, 4);
    expect(b.y).toBeCloseTo(-4, 4);
    expect(b.width).toBeCloseTo(102, 4);
    expect(b.height).toBeCloseTo(108, 4);
  });
});

describe('inkExtentsOf', () => {
  it('is zero for an unstroked node', () => {
    const scene = sceneWith([{ id: 'a', data: { shape: 'rect' }, pose: BOX }]);
    expect(inkExtentsOf(scene, asNodeId('a'), BOX)).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });
  });
});

describe('drawnBoundsOf a node showing a derived path', () => {
  /** Two anchors far from the origin, and an edge between them whose own pose is a 0x0 placeholder at the origin. */
  function edgeScene(data: unknown, parentPose?: RectPose) {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const parent = parentPose && scene.add({ kind: 'group', layer: 'main', data: {}, pose: parentPose });
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 300, y: 200, width: 10, height: 10 } });
    const b = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 500, y: 260, width: 10, height: 10 } });
    const edge = scene.add({
      kind: 'mark', layer: 'main', data, pose: { x: 0, y: 0, width: 0, height: 0 }, dependsOn: [a, b], ...(parent ? { parent } : {}),
      derivePath: (_n, deps): Path | null => {
        const [from, to] = [deps[0]?.pose, deps[1]?.pose];
        return from && to ? polylineFromPoints([{ x: from.x, y: from.y }, { x: to.x, y: to.y }]) : null;
      },
    });
    return { scene, edge };
  }

  it('boxes the path, not the placeholder pose', () => {
    const { scene, edge } = edgeScene({});
    expect(drawnBoundsOf(drawnBoundsScene(scene), edge, scene.get(edge)!.pose)).toEqual({ x: 300, y: 200, width: 200, height: 60 });
  });

  it('grows the path box by its stroke', () => {
    const { scene, edge } = edgeScene({ stroke: stroke({ width: 4 }) });
    const box = drawnBoundsOf(drawnBoundsScene(scene), edge, scene.get(edge)!.pose);
    expect(box.x).toBeLessThan(300);
    expect(box.x).toBeGreaterThan(290);
    expect(box.y + box.height).toBeGreaterThan(260);
    expect(box.y + box.height).toBeLessThan(270);
  });

  it.each([0, Math.PI / 3])('measures ink extents from the derived path (rotation: %s)', (rotation) => {
    const { scene, edge } = edgeScene({ stroke: stroke({ width: 4 }) });
    const reader = drawnBoundsScene(scene);
    const pose = { ...scene.get(edge)!.pose, rotation };
    const bare = drawnBoundsOf(reader, edge, pose, { includeStroke: false });
    const grown = outsetBox(bare, inkExtentsOf(reader, edge, pose));
    const drawn = drawnBoundsOf(reader, edge, pose);
    expect(grown.x).toBeCloseTo(drawn.x, 9);
    expect(grown.y).toBeCloseTo(drawn.y, 9);
    expect(grown.width).toBeCloseTo(drawn.width, 9);
    expect(grown.height).toBeCloseTo(drawn.height, 9);
  });

  it('turns the path box by the node\'s own frame, about its pose box, as painting does', () => {
    const { scene, edge } = edgeScene({});
    // A quarter turn about the placeholder's center at the origin takes the path's center (400, 230) to (-230, 400).
    const pose = { ...scene.get(edge)!.pose, rotation: Math.PI / 2 };
    const box = drawnBoundsOf(drawnBoundsScene(scene), edge, pose)
    expect(box.rotation).toBe(Math.PI / 2);
    expect(box.x + box.width / 2).toBeCloseTo(-230);
    expect(box.y + box.height / 2).toBeCloseTo(400);
    expect([box.width, box.height]).toEqual([200, 60]);
  });

  it('leaves out the turn a world pose takes from its containers', () => {
    const { scene, edge } = edgeScene({}, { x: 0, y: 0, width: 0, height: 0, rotation: Math.PI / 2 });
    const world = { ...scene.get(edge)!.pose, rotation: Math.PI / 2 };
    expect(drawnBoundsOf(drawnBoundsScene(scene), edge, world)).toEqual({ x: 300, y: 200, width: 200, height: 60 });
  });

  it('reaches as far as the children it paints', () => {
    const { scene, edge } = edgeScene({});
    scene.add({ kind: 'mark', layer: 'main', data: { shape: 'rect' }, pose: { x: 300, y: 400, width: 10, height: 10 }, parent: edge } as never);
    expect(drawnBoundsOf(drawnBoundsScene(scene), edge, scene.get(edge)!.pose)).toEqual({ x: 300, y: 200, width: 200, height: 210 });
  });

  it('falls back to the pose box for a scene that reads no derived paths', () => {
    const { scene, edge } = edgeScene({});
    expect(drawnBoundsOf(scene, edge, scene.get(edge)!.pose)).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  });
});

describe('drawnBoundsOf over members nothing paints', () => {
  function boxWith(groupExtra: Record<string, unknown>, memberExtra: Record<string, unknown>) {
    const scene = createScene<unknown, 'main' | 'off' | 'top', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'off', visible: false }, { id: 'top' }] });
    scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', data: {}, pose: BOX, ...groupExtra } as never);
    scene.add({
      id: asNodeId('m'), kind: 'mark', layer: 'main', data: { shape: 'rect' },
      pose: { x: 300, y: 0, width: 10, height: 10 }, parent: asNodeId('g'), ...memberExtra,
    } as never);
    return drawnBoundsOf(scene, asNodeId('g'), BOX);
  }

  it('leaves out a hidden member', () => {
    expect(boxWith({}, { hidden: true })).toEqual(BOX);
  });

  it('leaves out the members of a node that consumes its children', () => {
    expect(boxWith({ consumesChildren: true }, {})).toEqual(BOX);
  });

  it('leaves out a member on a hidden layer, but reaches over what it paints of its children', () => {
    expect(boxWith({}, { layer: 'off' })).toEqual(BOX);
    const scene = createScene<unknown, 'main' | 'off' | 'top', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'off', visible: false }, { id: 'top' }] });
    scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', data: {}, pose: BOX } as never);
    scene.add({ id: asNodeId('m'), kind: 'group', layer: 'off', data: {}, pose: { x: 300, y: 0, width: 10, height: 10 }, parent: asNodeId('g') } as never);
    scene.add({
      id: asNodeId('c'), kind: 'mark', layer: 'top', data: { shape: 'rect' },
      pose: { x: 0, y: 150, width: 10, height: 10 }, parent: asNodeId('m'),
    } as never);
    expect(drawnBoundsOf(drawnBoundsScene(scene), asNodeId('g'), BOX)).toEqual({ x: 0, y: 0, width: 100, height: 160 });
  });

  it('still reaches over a shown member', () => {
    expect(boxWith({}, {}).width).toBe(310);
  });
});

describe('contentBoxes', () => {
  const at = (x: number, y: number, rotation = 0): RectPose => ({ x, y, width: 10, height: 10, ...(rotation ? { rotation } : {}) });

  it('answers a container whole, and what its children cover apart from it', () => {
    const scene = sceneWith([
      { id: 'g', kind: 'group', data: {}, pose: BOX },
      { id: 'a', data: { shape: 'rect', stroke: stroke() }, pose: at(10, 10), parent: 'g' },
      { id: 'b', data: { shape: 'rect' }, pose: at(50, 120), parent: 'g' },
      { id: 'empty', kind: 'group', data: {}, pose: BOX },
    ]);
    const { boxOf, childrenBoxOf } = contentBoxes(scene, (id) => scene.get(id)?.pose);
    expect(childrenBoxOf(asNodeId('g'))).toEqual({ x: 5, y: 5, width: 55, height: 125 });
    expect(boxOf(asNodeId('g'))).toEqual({ x: 0, y: 0, width: 100, height: 130 });
    expect(childrenBoxOf(asNodeId('empty'))).toBeNull();
    expect(boxOf(asNodeId('gone'))).toBeNull();
  });

  it('measures each member once for both', () => {
    const scene = sceneWith([{ id: 'g', kind: 'group', data: {}, pose: BOX }, { id: 'a', data: { shape: 'rect' }, pose: at(10, 10), parent: 'g' }]);
    const asked: string[] = [];
    const { boxOf, childrenBoxOf } = contentBoxes(scene, (id) => { asked.push(id); return scene.get(id)?.pose; });
    boxOf(asNodeId('g'));
    childrenBoxOf(asNodeId('g'));
    expect(asked).toEqual(['g', 'a']);
  });

  it('answers a container without its children, and nothing for a group that clips and paints nothing', () => {
    const scene = sceneWith([
      { id: 'g', kind: 'group', data: {}, pose: BOX },
      { id: 'a', data: { shape: 'rect' }, pose: at(10, 300), parent: 'g' },
      { id: 'filled', kind: 'group', data: { background: { paint: { kind: 'solid', color: '#000' } } }, pose: BOX },
      { id: 'labeled', kind: 'group', data: { label: 'name' }, pose: BOX },
      { id: 'edge', kind: 'group', data: { border: stroke() }, pose: BOX },
    ]);
    const { ownBoxOf } = contentBoxes(scene, (id) => scene.get(id)?.pose);
    expect(ownBoxOf(asNodeId('g'), false)).toEqual(BOX);
    expect(ownBoxOf(asNodeId('g'), true)).toBeNull();
    expect(ownBoxOf(asNodeId('a'), true)).toEqual({ x: 10, y: 300, width: 10, height: 10 });
    expect(ownBoxOf(asNodeId('filled'), true)).toEqual(BOX);
    expect(ownBoxOf(asNodeId('labeled'), true)).toEqual(BOX);
    expect(ownBoxOf(asNodeId('edge'), true)!.x).toBeLessThan(BOX.x);
    const all = contentBoxes(scene, (id) => scene.get(id)?.pose, { paints: () => true });
    expect(all.ownBoxOf(asNodeId('g'), true)).toEqual(BOX);
  });

  it('answers the children of a turned container upright in world, not in its frame', () => {
    const scene = sceneWith([
      { id: 'g', kind: 'group', data: {}, pose: { ...BOX, rotation: Math.PI / 4 } },
      { id: 'a', data: { shape: 'rect' }, pose: at(10, 10), parent: 'g' },
      { id: 'b', data: { shape: 'rect' }, pose: at(30, 10, Math.PI / 4), parent: 'g' },
    ]);
    const half = 10 / Math.SQRT2;
    const got = contentBoxes(scene, (id) => scene.get(id)?.pose).childrenBoxOf(asNodeId('g'))!;
    expect(got.x).toBeCloseTo(10, 6);
    expect(got.x + got.width).toBeCloseTo(35 + half, 6);
    expect(got.y).toBeCloseTo(15 - half, 6);
    expect(got.y + got.height).toBeCloseTo(15 + half, 6);
  });
});

it('measures a computed path stroke through the frame that puts it on screen', () => {
  const pose = { ...BOX, rotation: Math.PI / 2 };
  const scene = sceneWith([{ id: 'a', pose: BOX, data: {} }]);
  const edge = scene.add({
    kind: 'mark', layer: 'main', pose, data: { stroke: stroke({ width: { px: 10 } }) },
    dependsOn: [asNodeId('a')],
    derivePath: () => polylineFromPoints([{ x: 0, y: 50 }, { x: 100, y: 50 }]),
  });
  const box = drawnBoundsOf(drawnBoundsScene(scene), edge, pose, { scale: { x: 2, y: 1 } });
  expect(box.height).toBeCloseTo(5);
});

it('includes the default label in content boxes while keeping the selection box on the geometry', async () => {
  registerFontOutlines('sans-serif', {}, new ArrayBuffer(4), {
    parser: () => ({ unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => '' }),
  });
  try {
    await loadFontOutlines('sans-serif');
    const scene = sceneWith([
      { id: 'g', kind: 'group', data: {}, pose: BOX },
      { id: 'a', parent: 'g', data: { label: 'A label wider than its mark' }, pose: { ...BOX, width: 5, height: 5 } },
    ]);
    const drawn = drawnBoundsScene(scene);
    const a = asNodeId('a');
    const boxes = contentBoxes(drawn, (id) => scene.get(id)?.pose);
    expect(drawnBoundsOf(drawn, a, scene.get(a)?.pose).width).toBe(5);
    expect(boxes.boxOf(a)!.width).toBeGreaterThan(5);
    expect(boxes.ownBoxOf(a, true)).toEqual(boxes.boxOf(a));
    expect(boxes.childrenBoxOf(asNodeId('g'))).toEqual(boxes.boxOf(a));
  } finally {
    unregisterFontOutlines('sans-serif');
  }
});
