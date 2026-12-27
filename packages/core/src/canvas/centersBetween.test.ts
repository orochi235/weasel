import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/composePose';
import type { Path } from '@weasel-js/geom';
import { createScene } from 'core/scene/scene';
import { scenePickSource } from './scenePickSource';
import { centersAmong, centersBetween } from './centersBetween';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { PlaneMap } from 'core/viewport/parallax';

type Pose = { x: number; y: number; width: number; height: number };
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
