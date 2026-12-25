/** The `'scene'` and `'live'` fits measure each node as the painter draws it. */
import { describe, expect, it } from 'vitest';
import {
  AUTO_POSE_DESCRIPTOR, IDENTITY_POSE_COMPOSITION, booleanGroupFields, createScene, type PoseDescriptor, type RectPose, type Scene,
} from '@weasel-js/core';
import { polygonFromPoints, type Path } from '@weasel-js/geom';
import { computeFitView } from './minimapMath';

type Pose = RectPose & { rotation?: number };
const descriptor = AUTO_POSE_DESCRIPTOR as PoseDescriptor<Pose>;
const rect = (x: number, y: number, width: number, height: number): Path => ({ kind: 'rect', x, y, width, height });

function fits(scene: Scene<Record<string, unknown>, 'main', Pose>, dims = { width: 200, height: 200 }) {
  const fit = (f: unknown) => computeFitView(scene, dims, f as never, descriptor);
  return { scene: fit('scene'), live: fit('live'), world: (x: number, y: number, w: number, h: number) => fit({ kind: 'world', rect: { x, y, width: w, height: h } }) };
}

describe('a document fit of a boolean result', () => {
  function intersect() {
    const scene = createScene<Record<string, unknown>, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({
      ...booleanGroupFields<Pose>(), layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: { boolean: 'intersect' },
    });
    const operands = ([[0, 0, 1000], [990, 990, 20]] as const).map(([x, y, size]) => scene.add({
      kind: 'mark', layer: 'main', parent: group, pose: { x, y, width: size, height: size }, data: { path: rect(x, y, size, size) },
    }));
    return { scene, small: operands[1]! };
  }

  it('is unchanged by a path override on an operand', () => {
    const { scene, small } = intersect();
    const before = fits(scene).scene;
    scene.overrides.set(small, { path: rect(0, 0, 1000, 1000), pose: { x: 0, y: 0, width: 1000, height: 1000 } });
    scene.overrides.commit();
    expect(fits(scene).scene).toEqual(before);
  });

  it('is unchanged by a data override on an operand', () => {
    const { scene, small } = intersect();
    const before = fits(scene).scene;
    scene.overrides.set(small, { data: (stored) => ({ ...stored, path: rect(0, 0, 1000, 1000) }) });
    scene.overrides.commit();
    expect(fits(scene).scene).toEqual(before);
  });
});

describe('a live fit', () => {
  it('counts the box a group is shown painting through a data override', () => {
    const scene = createScene<Record<string, unknown>, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 1000, height: 1000 }, data: {} });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const f = fits(scene);
    expect(f.live).toEqual(f.world(0, 0, 10, 10));
    scene.overrides.set(group, { data: (stored) => ({ ...stored, background: { paint: { kind: 'solid', color: '#336699' } } }) });
    scene.overrides.commit();
    expect(fits(scene).live).toEqual(f.world(0, 0, 1000, 1000));
  });

  it('frames the outline a path override shows on a node that derives nothing', () => {
    const scene = createScene<Record<string, unknown>, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
    const plain = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 10 }, data: { path: rect(0, 0, 100, 10) } });
    scene.overrides.set(plain, { path: polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 1000 }]) });
    scene.overrides.commit();
    const f = fits(scene);
    expect(f.live).toEqual(f.world(0, 0, 100, 1000));
    expect(f.scene).toEqual(f.world(0, 0, 100, 10));
  });
});

describe('a fit of a turned derived path', () => {
  const across = (): Path => rect(0, 0, 100, 10);

  it('turns the path by its mark\'s pose in a flat scene', () => {
    const scene = createScene<Record<string, unknown>, 'main', Pose>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 48, y: 0, width: 4, height: 4 }, data: {} });
    scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 10, rotation: Math.PI / 2 }, data: {},
      dependsOn: [a], derivePath: across,
    });
    const f = fits(scene, { width: 200, height: 100 });
    // Turned a quarter about its box's center (50, 5): 10 wide, 100 tall.
    expect(f.scene).toEqual(f.world(45, -45, 10, 100));
    expect(f.live).toEqual(f.world(45, -45, 10, 100));
  });

  it('turns the path by its own turn alone inside a turned container, as painting draws it', () => {
    // A derived path is laid out in world, its containers' turns already in it: only the mark's own turn applies.
    const scene = createScene<Record<string, unknown>, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 139, y: 0, width: 2, height: 2 }, data: {} });
    const box = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 2 }, data: {} });
    scene.add({
      kind: 'mark', layer: 'main', parent: box, pose: { x: 0, y: 0, width: 100, height: 10, rotation: Math.PI / 2 }, data: {},
      dependsOn: [a], derivePath: across,
    });
    const f = fits(scene, { width: 100, height: 200 });
    // The mark is painted centered on (95, 50), its own quarter turn about there carrying the strip's center (50, 5)
    // to (140, 5), upright 10 wide and 100 tall.
    expect(f.scene).toEqual(f.world(135, -45, 10, 100));
  });
});
