import { describe, expect, it } from 'vitest';
import { type AnyScene, asNodeId, deriveParallaxView, type ParallaxOptions, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { MEASURE_ACTION_IDS } from './actionIds';
import { measureEndsOf } from './measurement';
import { createMeasureLayer } from './measureLayer';
import { setup } from './testing/rig';

type Pt = { x: number; y: number };

const CAMERA: View = { x: 100, y: 40, scale: { x: 4, y: 4 } };
const DIMS = { width: 800, height: 600, dpr: 1 };
/** Two screen points a measurement is drawn between. */
const A = { x: 80, y: 60 };
const B = { x: 240, y: 180 };

const toScreen = (v: View, p: Pt): Pt => ({ x: (p.x - v.x) * v.scale.x, y: (p.y - v.y) * v.scale.y });
const toWorld = (v: View, s: Pt): Pt => ({ x: s.x / v.scale.x + v.x, y: s.y / v.scale.y + v.y });
const near = (got: Pt, want: Pt) => {
  expect(got.x).toBeCloseTo(want.x, 6);
  expect(got.y).toBeCloseTo(want.y, 6);
};

/** A canvas whose notes layer has `parallax`, addressed in screen pixels as a pointer is. */
function onPlane(parallax: ParallaxOptions | undefined) {
  const rig = setup({ view: CAMERA, ...(parallax ? { parallax } : {}) });
  const scene = rig.scene as unknown as AnyScene;
  const layer = createMeasureLayer(scene, rig.ms);
  const plane = parallax ? deriveParallaxView(CAMERA, parallax) : CAMERA;
  const world = (s: Pt) => toWorld(CAMERA, s);
  const draw = () => layer.draw(undefined, CAMERA, DIMS) as DrawCommand[];
  /** The centers of the handles drawn. */
  const handles = () => draw().flatMap((c) => {
    if (c.kind !== 'path' || !c.fill) return [];
    const r = c.path as { x: number; y: number; width: number; height: number };
    return [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }];
  });
  const hit = (s: Pt) => {
    const p = world(s);
    return layer.hitTest!(p.x, p.y, undefined, CAMERA, DIMS, () => true)?.initialScratch as { id: NodeId; part: string } | undefined;
  };
  /** Where the scene painter draws `id`'s ends: through its layer's plane. */
  const drawn = (id: NodeId) => {
    const ends = measureEndsOf(scene.get(id))!;
    return { start: toScreen(plane, ends.start), end: toScreen(plane, ends.end) };
  };
  return { rig, scene, plane, world, draw, handles, hit, drawn };
}

describe.each([
  ['no parallax', undefined],
  ['a panned plane', { pan: 0.5 }],
  ['a panned and zoomed plane', { pan: 0.5, zoom: 0.5, anchor: { x: 10, y: -20 } }],
] as const)('measuring on a layer with %s', (_name, parallax) => {
  it('draws, commits, and takes a press where the pointer was', () => {
    const { rig, world, handles, hit, drawn, plane } = onPlane(parallax);
    const g = rig.press(MEASURE_ACTION_IDS.measure, world(A));
    g.move(world(B));
    const draft = rig.ms.draft.get()!;
    near(toScreen(plane, draft.start), A);
    near(toScreen(plane, draft.end), B);
    g.end(world(B));

    const id = rig.ids()[0]!;
    near(drawn(id).start, A);
    near(drawn(id).end, B);
    const [start, end] = handles();
    near(start!, A);
    near(end!, B);
    expect(hit({ x: A.x + 5, y: A.y })).toEqual({ id, part: 'start' });
    expect(hit({ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 })).toEqual({ id, part: 'line' });
    expect(hit({ x: A.x - 7, y: A.y })).toBeUndefined();
  });

  it('drags an end with the pointer, and picks the line under a click', () => {
    const { rig, world, hit, drawn } = onPlane(parallax);
    rig.measure(world(A), world(B));
    const id = rig.ids()[0]!;
    rig.drag(MEASURE_ACTION_IDS.drag, world(B), world({ x: 300, y: 90 }), { affordance: { kind: 'layer:weasel-measure', payload: hit(B) } });
    near(drawn(id).end, { x: 300, y: 90 });
    near(drawn(id).start, A);
    rig.ms.picked.set(null);
    rig.run(MEASURE_ACTION_IDS.pickAt, { press: world({ x: (A.x + 300) / 2, y: (A.y + 90) / 2 }) });
    expect(rig.ms.picked.get()).toBe(id);
  });

  it('moves the selection by what the line spans on screen', () => {
    const { rig, world } = onPlane(parallax);
    const before = toScreen(CAMERA, rig.pose(rig.box));
    rig.measure(world(A), world(B));
    rig.run(MEASURE_ACTION_IDS.moveBy);
    const after = toScreen(CAMERA, rig.pose(rig.box));
    near({ x: after.x - before.x, y: after.y - before.y }, { x: B.x - A.x, y: B.y - A.y });
  });
});

describe('measuring on a plane whose axes scale apart', () => {
  it('turns the selection by the angle the line shows on screen', () => {
    const { rig, world } = onPlane({ pan: 1, zoom: { x: 1, y: 0 } });
    rig.measure(world(A), world({ x: A.x + 100, y: A.y + 100 }));
    rig.run(MEASURE_ACTION_IDS.rotateBy);
    expect(rig.pose(rig.box).rotation).toBeCloseTo(Math.PI / 4, 9);
  });

  it('lands an end in the unit frame drawn under it', () => {
    const { rig, scene, world } = onPlane({ pan: 0 });
    const w = world(A);
    const frame = asNodeId('frame');
    scene.add({
      id: frame, kind: 'group', layer: 'main', parent: null, data: {},
      pose: { x: w.x - 5, y: w.y - 5, width: 100, height: 100 } satisfies RectPose, units: { system: { base: 'in', units: { in: 1 } } },
    } as never);
    rig.measure(world(A), world(B));
    expect(measureEndsOf(scene.get(rig.ids()[0]!))?.frames).toEqual({ start: frame, end: frame });
  });
});
