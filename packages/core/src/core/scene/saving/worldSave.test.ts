import { describe, expect, it } from 'vitest';
import { createScene, loadScene } from '../scene';
import { RIGID_POSE_COMPOSITION } from '../posing/composePose';
import { localizeInScene, worldPosesOf } from './worldSave';
import type { RectPose, SceneRegistry, SerializedScene } from '../types';
import type { NodeId } from '@weasel-js/routing';

const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const follow = (_n: unknown, deps: readonly ({ pose: RectPose } | undefined)[]): RectPose | null => deps[0]?.pose ?? null;
const registry: SceneRegistry<RectPose, object, 'main'> = { derivePose: { follow: follow as never } };
const at = (id: string) => id as NodeId;

/** A frame authored at x = 10 that derives x = 30 from `a`, its child saved at world x = 50, and inside it a frame
 *  deriving x = 70 from `b`, its child saved at world x = 90. */
function legacy(version: 1 | 2): SerializedScene<object, 'main', RectPose> {
  const group = version === 1 ? 'container' : 'group';
  const mark = version === 1 ? 'leaf' : 'mark';
  return {
    version,
    systemLayers: [{ id: 'main' }],
    nodes: [
      { id: 'a', kind: mark, layer: 'main', pose: box(30), data: {} },
      { id: 'b', kind: mark, layer: 'main', pose: box(70), data: {} },
      { id: 'p', kind: group, layer: 'main', pose: box(10), data: {}, dependsOn: ['a'], derivePoseKey: 'follow' },
      { id: 'k', kind: mark, parent: 'p', layer: 'main', pose: box(50), data: {} },
      { id: 'q', kind: group, parent: 'p', layer: 'main', pose: box(0), data: {}, dependsOn: ['b'], derivePoseKey: 'follow' },
      { id: 'j', kind: mark, parent: 'q', layer: 'main', pose: box(90), data: {} },
    ],
  } as never;
}

describe('a version 1 or 2 save under a frame that derives its pose', () => {
  it.each([1, 2] as const)('keeps each child where version %i saved it in world', (version) => {
    const scene = loadScene<object, 'main', RectPose>(legacy(version), { registry });
    expect(scene.get(at('k'))!.pose.x).toBeCloseTo(20);
    expect(scene.get(at('j'))!.pose.x).toBeCloseTo(20);
    const world = worldPosesOf(scene.renderOrderNodes(), RIGID_POSE_COMPOSITION) as Map<string, RectPose>;
    expect(world.get('k')!.x).toBeCloseTo(50);
    expect(world.get('j')!.x).toBeCloseTo(90);
  });
});

describe('localizeInScene', () => {
  it('stores a node put under a derived container against the pose the container draws at', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: box(30), data: {} });
    const p = scene.add({ kind: 'group', layer: 'main', pose: box(10), data: {}, dependsOn: [a], derivePose: follow as never });
    const [n] = localizeInScene(scene, [{ id: 'n', parent: p, pose: box(50) }]);
    expect(n!.pose.x).toBeCloseTo(20);
  });
});
