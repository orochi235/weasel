import { describe, it, expect } from 'vitest';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { createScene } from 'core/scene/scene';
import { effectivePose } from 'core/scene/posing/effectivePose';
import { UNION_OF_CHILDREN } from 'core/scene/nodeFields/kitRegistry';
import { unionOfChildrenVia } from './unionOfChildren';
import {
  circle,
  CIRCLE_POSE_DESCRIPTOR,
  type CirclePose,
} from 'core/geometry/circlePose.fixture';

describe('unionOfChildrenVia', () => {
  it('unions circles through a descriptor', () => {
    const union = unionOfChildrenVia(CIRCLE_POSE_DESCRIPTOR);
    const scene = createScene<object, 'main', CirclePose>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'main' as const }],
      registry: { derivePose: { [UNION_OF_CHILDREN]: union } },
    });
    const g = scene.add({
      kind: 'group', layer: 'main', pose: circle(0, 0, 0), data: {},
      dependsOn: 'children', derivePose: union,
    });
    scene.add({ kind: 'mark', parent: g, layer: 'main', pose: circle(0, 0, 10), data: {} });
    scene.add({ kind: 'mark', parent: g, layer: 'main', pose: circle(40, 0, 10), data: {} });
    expect(effectivePose(scene, scene.get(g)!)).toEqual(circle(20, 0, 10));
  });

  it('reads each child through the descriptor its own node specializes', () => {
    // A ring's ink reaches 5 past its radius; plain circles have none.
    const ring = { ...CIRCLE_POSE_DESCRIPTOR, getBounds: (p: CirclePose) => CIRCLE_POSE_DESCRIPTOR.getBounds({ ...p, r: p.r + 5 }) };
    const union = unionOfChildrenVia<CirclePose>({
      ...CIRCLE_POSE_DESCRIPTOR,
      forNode: (n) => ((n as { data: { ring?: boolean } }).data.ring === true ? ring : CIRCLE_POSE_DESCRIPTOR),
    });
    const scene = createScene<{ ring?: boolean }, 'main', CirclePose>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'main' as const }],
      registry: { derivePose: { [UNION_OF_CHILDREN]: union } },
    });
    const g = scene.add({
      kind: 'group', layer: 'main', pose: circle(0, 0, 0), data: {},
      dependsOn: 'children', derivePose: union,
    });
    scene.add({ kind: 'mark', parent: g, layer: 'main', pose: circle(0, 0, 10), data: { ring: true } });
    expect(effectivePose(scene, scene.get(g)!)).toEqual(circle(0, 0, 15));
  });

  it('returns null for an emptied container', () => {
    const union = unionOfChildrenVia(CIRCLE_POSE_DESCRIPTOR);
    const scene = createScene<object, 'main', CirclePose>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' as const }] });
    const g = scene.add({ kind: 'group', layer: 'main', pose: circle(0, 0, 0), data: {} });
    expect(union(scene.get(g)!, [])).toBeNull();
  });
});
