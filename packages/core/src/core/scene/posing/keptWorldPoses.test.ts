import { describe, expect, it } from 'vitest';
import { documentOf } from '../saving/documentOf';
import { IDENTITY_POSE_COMPOSITION } from './composeFrame';
import { keptWorldPoses } from './keptWorldPoses';
import { worldPoseLookup } from './composePose';
import { createScene } from '../scene';
import { scenePoseAdapter } from '../store/scenePoseAdapter';
import type { RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';

const at = (x: number, y: number, rotation = 0): RectPose => ({ x, y, width: 30, height: 20, ...(rotation ? { rotation } : {}) });

describe('keptWorldPoses', () => {
  it.each(['composed', 'absolute'])('answers what folding each chain of the document does, in any order, %s', (how) => {
    const scene = createScene<null, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], ...(how === 'absolute' ? { composition: IDENTITY_POSE_COMPOSITION as never } : {}),
    });
    const ids: NodeId[] = [];
    const add = (kind: 'group' | 'mark', pose: RectPose, parent?: NodeId, more: object = {}) => {
      const id = scene.add({ kind, layer: 'main', pose, data: null, ...(parent ? { parent } : {}), ...more } as never);
      ids.push(id);
      return id;
    };
    const a = add('group', at(10, 5, 0.3));
    const b = add('group', at(3, 4, 1.1), a);
    const envelope = add('group', at(0, 0), b, { dependsOn: 'children', derivePose: () => at(1, 2) });
    add('mark', at(7, 7, 0.2), envelope);
    add('mark', at(1, 1), b);
    add('mark', at(2, 2));
    scene.overrides.set(b, { pose: at(500, 500) });
    const want = worldPoseLookup(scenePoseAdapter(documentOf(scene) as never), scene.composition.compose as (p: unknown, c: unknown) => unknown);
    for (const order of [ids, [...ids].reverse()]) {
      const got = keptWorldPoses(documentOf(scene));
      for (const id of [...order, ...order]) expect(got(id)).toEqual(want(id));
    }
    expect(keptWorldPoses(scene)('gone' as NodeId)).toBeUndefined();
  });
});
