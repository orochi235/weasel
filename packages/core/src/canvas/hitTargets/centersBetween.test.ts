import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { translate, pathFromD, type Path } from '@weasel-js/geom';
import { createScene } from 'core/scene/scene';
import { scenePickSource } from '../picking/scenePickSource';
import { registerNodeShape } from '../shapeTrait/NodeShape';
import { centersAmong, centersBetween } from './centersBetween';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { PlaneMap } from 'core/viewport/parallax';

type Pose = { x: number; y: number; width: number; height: number; rotation?: number };
const nodes: Record<string, { id: string; layer: string; pose: Pose }> = {
  a: { id: 'a', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 } },
  b: { id: 'b', layer: 'main', pose: { x: 100, y: 0, width: 10, height: 10 } },
  // Stored at x 200 in the sky, which the camera sees at x 50: between a and b.
  s: { id: 's', layer: 'sky', pose: { x: 195, y: 0, width: 10, height: 10 } },
};
const adapter = {
  getPose: (id: string) => nodes[id].pose,
  getNode: (id: string) => nodes[id],
  getChildren: (parent: string | null) => (parent === null ? ['a', 's', 'b'] : []),
};
// Sky = 4 * camera on x.
const SKY: PlaneMap = { scale: { x: 4, y: 1 }, offset: { x: 0, y: 0 } };
const planeOf = (layer: string) => (layer === 'sky' ? SKY : null);
const d = AUTO_POSE_DESCRIPTOR as PoseDescriptor<Pose>;

describe('centersBetween over a parallax plane', () => {
  it('ranges over a node on a plane where it is painted', () => {
    expect(centersBetween(adapter, d, { planeOf })('a', 'b')).toEqual(['a', 's', 'b']);
  });

  it('reaches a range end on a plane', () => {
    expect(centersBetween(adapter, d, { planeOf })('a', 's')).toEqual(['a', 's']);
  });
});

it('passes over a node whose path draws nothing, posed or derived', () => {
  const empty: Path = { kind: 'polygon', commands: new Uint8Array(), coords: new Float32Array(), fillRule: 'nonzero' };
  const at = (x: number) => ({ x, y: -5, width: 10, height: 10 });
  const mark = { kind: 'mark', layer: 'main', data: {} };
  const scene = createScene<unknown, string, unknown>({
    composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'main' }],
    initial: [
      { ...mark, id: 'a', pose: at(-50) }, { ...mark, id: 'posed', pose: empty },
      { ...mark, id: 'derived', pose: at(900), dependsOn: ['a'], derivePath: () => empty }, { ...mark, id: 'b', pose: at(50) },
    ] as never,
  });
  const range = centersAmong(() => scenePickSource(scene), AUTO_POSE_DESCRIPTOR as PoseDescriptor<unknown>);
  expect(range('a', 'b')).toEqual(['a', 'b']);
});

function rangeScene() {
  return createScene<unknown, 'main', Pose>({
    systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION as never,
  });
}
const at = (x: number, y = 0): Pose => ({ x, y, width: 10, height: 10 });
const mark = { kind: 'mark', layer: 'main', data: {} } as const;
const group = { kind: 'group', layer: 'main', data: {}, pickable: false } as const;

it('cannot anchor a range at an endpoint rejected by a clip', () => {
  const scene = rangeScene();
  const g = scene.add({ ...group, pose: at(0), clipFromPose: () => ({ kind: 'rect', ...at(0) }) });
  const hidden = scene.add({ ...mark, parent: g, pose: at(100) });
  const visible = scene.add({ ...mark, pose: at(50) });
  expect(centersAmong(() => scenePickSource(scene), d)(hidden, visible)).toEqual([]);
});

it('uses the computed path after the node turns it', () => {
  const scene = rangeScene();
  const a = scene.add({ ...mark, pose: at(-20) });
  scene.add({ ...mark, pose: at(50) });
  const edge = scene.add({
    ...mark, pose: { x: 0, y: 0, width: 0, height: 0, rotation: Math.PI / 2 },
    dependsOn: [a], derivePath: () => ({ kind: 'rect', ...at(100) }),
  });
  expect(centersAmong(() => scenePickSource(scene), d)(a, edge)).toEqual([a, edge]);
});

it('ranges from a copy when the authored instance is fully clipped', () => {
  const scene = rangeScene();
  const g = scene.add({ ...group, pose: at(0), clipFromPose: () => ({ kind: 'rect', ...at(0) }) });
  const c = scene.add({ ...group, parent: g, pose: at(0), copiesFromPose: () => [translate(-100, 0)] });
  const child = scene.add({ ...mark, parent: c, pose: at(100) });
  const between = scene.add({ ...mark, pose: at(50) });
  const end = scene.add({ ...mark, pose: at(60) });
  expect(centersAmong(() => scenePickSource(scene), d)(child, end)).toEqual([child, between, end]);
});

it('passes over a shape whose box reaches the clip but whose fill does not', () => {
  const scene = rangeScene();
  const g = scene.add({ ...group, pose: at(0), clipFromPose: () => ({ kind: 'rect', ...at(90, 90) }) });
  const a = scene.add({ ...mark, pose: at(0) });
  scene.add({
    ...mark, parent: g, pose: { x: 0, y: 0, width: 100, height: 100 },
    data: { path: pathFromD('M0 0 L100 0 L0 100 Z'), fill: { paint: { kind: 'solid', color: '#000' } } },
  });
  const b = scene.add({ ...mark, pose: at(100, 100) });
  expect(centersAmong(() => scenePickSource(scene), d)(a, b)).toEqual([a, b]);
});

it('measures the endpoint from its own paint when the source supplies an overlay', () => {
  const scene = rangeScene();
  const g = scene.add({ ...group, pose: at(0), clipFromPose: () => ({ kind: 'rect', ...at(0) }) });
  const a = scene.add({ ...mark, parent: g, pose: at(0) });
  const b = scene.add({ ...mark, pose: at(50) });
  const c = scene.add({ ...mark, pose: at(25) });
  const source = scenePickSource(scene);
  source.overOf = (node) => node.id === a ? [{ kind: 'rect', ...at(100) }] : null;
  expect(centersAmong(() => source, d)(a, b)).toEqual([a, b, c]);
});

it('sizes outline clips at the zoom of the asking view', () => {
  const dispose = registerNodeShape({
    id: 'test:range-pixel-outline',
    matches: (node) => (node.data as { pixelOutline?: boolean })?.pixelOutline === true,
    paint: () => [],
    silhouette: (_node, _pose, ctx) => ({ kind: 'rect', ...at(0), width: 100 / (ctx?.scale ?? 1) }),
  }, { priority: 'high' });
  try {
    const scene = rangeScene();
    const g = scene.add({ ...mark, pose: at(0), pickable: false, clip: 'outline', data: { pixelOutline: true } });
    const a = scene.add({ ...mark, parent: g, pose: at(0) });
    const b = scene.add({ ...mark, parent: g, pose: at(20) });
    const hidden = scene.add({ ...mark, parent: g, pose: at(30) });
    const range = centersAmong(() => scenePickSource(scene), d, 4);
    expect(range(a, b)).toEqual([a, b]);
    expect(range(a, hidden)).toEqual([]);
  } finally {
    dispose();
  }
});

it.each([
  { authoredX: 0, copies: [translate(10, 0), translate(30, 0)], includesMiddle: true },
  { authoredX: 100, copies: [translate(-100, 0), translate(-70, 0)], includesMiddle: false },
])('uses the authored instance if visible and otherwise the topmost copy ($authoredX)', ({ authoredX, copies, includesMiddle }) => {
  const scene = rangeScene();
  const g = scene.add({ ...group, pose: at(0), clipFromPose: () => ({ kind: 'rect', x: 0, y: 0, width: 40, height: 10 }) });
  const c = scene.add({ ...group, parent: g, pose: at(0), copiesFromPose: () => copies });
  const child = scene.add({ ...mark, parent: c, pose: at(authoredX) });
  const middle = scene.add({ ...mark, pose: at(15) });
  const end = scene.add({ ...mark, pose: at(45) });
  expect(centersAmong(() => scenePickSource(scene), d)(child, end)).toEqual(includesMiddle ? [child, middle, end] : [child, end]);
});
