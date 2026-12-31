import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION } from './composeFrame';
import { RIGID_POSE_COMPOSITION } from './composePose';
import { UNION_OF_CHILDREN } from '../nodeFields/kitRegistry';
import { createScene, loadScene, type LoadSceneOptions } from '../scene';
import type { RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** A pose the rigid default cannot fold: a 3D one, as kernel3d's `Pose3` is. */
type Solid = { position: { x: number; y: number; z: number }; rotation: number[]; scale: { x: number; y: number; z: number } };
const solid = (x: number): Solid => ({ position: { x, y: 0, z: 0 }, rotation: [0, 0, 0, 1], scale: { x: 1, y: 1, z: 1 } });

function saved(nested: boolean) {
  const g = 'g' as NodeId;
  return createScene<object, 'a', Solid>({
    composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'a' }],
    initial: [
      { id: g, kind: 'group', layer: 'a', pose: solid(1), data: {} },
      { id: 'c' as NodeId, kind: 'mark', layer: 'a', parent: nested ? g : null, pose: solid(2), data: {} },
    ],
  }).toJSON();
}

describe('loadScene without a composition', () => {
  it('refuses a nested pose the default composition cannot fold, and says to pass one', () => {
    expect(() => loadScene(saved(true))).toThrow(/node "c".*not a rect.*composition/s);
  });

  it('refuses the same nested pose with the rigid composition selected explicitly', () => {
    expect(() => loadScene(saved(true) as never, { composition: RIGID_POSE_COMPOSITION }))
      .toThrow(/node "c".*not a rect.*composition/s);
  });

  it('is refused by loadState into a scene on the default composition, which is left as it was', () => {
    const rect = createScene<object, 'a'>({ systemLayers: [{ id: 'a' }] });
    expect(() => rect.loadState(saved(true) as never)).toThrow(/not a rect/);
    expect(rect.renderOrderNodes()).toEqual([]);
  });

  it('loads it once told the composition', () => {
    const scene = loadScene(saved(true), { composition: IDENTITY_POSE_COMPOSITION });
    expect(scene.get('c' as NodeId)!.pose).toEqual(solid(2));
  });

  it('loads such poses at the top of the tree, where nothing composes them', () => {
    expect(loadScene(saved(false)).get('c' as NodeId)!.pose).toEqual(solid(2));
  });

  it('refuses a version 2 save whose nested pose the default composition reads as NaN', () => {
    const json = {
      version: 2,
      systemLayers: [{ id: 'a' }],
      nodes: [
        { id: 'g', kind: 'group', layer: 'a', parent: null, children: ['c'], pose: { x: 0, y: 0, width: 50, height: 50 }, data: {} },
        { id: 'c', kind: 'mark', layer: 'a', parent: 'g', pose: { cx: 5, cy: 5, width: 2, height: 2 }, data: {} },
      ],
    };
    expect(() => loadScene(json as never)).toThrow(/node "c".*not a rect/s);
    const rect = createScene<object, 'a'>({ systemLayers: [{ id: 'a' }] });
    expect(() => rect.loadState(json as never)).toThrow(/not a rect/);
  });

  it('loads a nested rect scene as before', () => {
    const g = 'g' as NodeId;
    const json = createScene<object, 'a'>({
      systemLayers: [{ id: 'a' }],
      initial: [
        { id: g, kind: 'group', layer: 'a', pose: { x: 10, y: 10, width: 5, height: 5 }, data: {} },
        { id: 'c' as NodeId, kind: 'mark', layer: 'a', parent: g, pose: { x: 1, y: 1, width: 2, height: 2 }, data: {} },
      ],
    }).toJSON();
    expect(loadScene(json).get('c' as NodeId)!.pose).toEqual({ x: 1, y: 1, width: 2, height: 2 });
  });
  it('loads non-rect poses held by an envelope group, whose frame no fold reads', () => {
    const dot = (cx: number) => ({ cx, cy: 0, r: 1 });
    const json = {
      version: 3,
      systemLayers: [{ id: 'a' }],
      nodes: [
        { id: 'g', kind: 'group', layer: 'a', parent: null, children: ['c', 'd'], pose: dot(0), data: {},
          dependsOn: 'children', derivePoseKey: UNION_OF_CHILDREN },
        { id: 'c', kind: 'mark', layer: 'a', parent: 'g', pose: dot(1), data: {} },
        { id: 'd', kind: 'mark', layer: 'a', parent: 'g', pose: dot(2), data: {} },
      ],
    };
    expect(loadScene(json as never).get('c' as NodeId)!.pose).toEqual(dot(1));
  });
});

describe('loadState', () => {
  it('localizes an old save under the scene\'s composition, whatever composition its options carry', () => {
    const json = {
      version: 2,
      systemLayers: [{ id: 'a' }],
      nodes: [
        { id: 'g', kind: 'group', layer: 'a', parent: null, children: ['c'], pose: { x: 10, y: 10, width: 50, height: 50 }, data: {} },
        { id: 'c', kind: 'mark', layer: 'a', parent: 'g', pose: { x: 11, y: 11, width: 2, height: 2 }, data: {} },
      ],
    };
    const shared: LoadSceneOptions<object, 'a', RectPose> = { composition: IDENTITY_POSE_COMPOSITION };
    const rect = createScene<object, 'a'>({ systemLayers: [{ id: 'a' }] });
    rect.loadState(json as never, shared);
    expect(rect.get('c' as NodeId)!.pose).toEqual({ x: 1, y: 1, width: 2, height: 2 });
  });
});

describe('loading a version 2 save with a null pose and no composition', () => {
  const json = {
    version: 2,
    systemLayers: [{ id: 'a' }],
    nodes: [
      { id: 'g', kind: 'group', layer: 'a', parent: null, children: ['c'], pose: null, data: {} },
      { id: 'c', kind: 'mark', layer: 'a', parent: 'g', pose: { x: 1, y: 1, width: 2, height: 2 }, data: {} },
    ],
  };

  it('says to pass the composition, as for version 3, from loadScene and from loadState', () => {
    expect(() => loadScene(json as never)).toThrow(/node "g".*not a rect.*composition/s);
    const rect = createScene<object, 'a'>({ systemLayers: [{ id: 'a' }] });
    expect(() => rect.loadState(json as never)).toThrow(/node "g".*not a rect/s);
  });
});
