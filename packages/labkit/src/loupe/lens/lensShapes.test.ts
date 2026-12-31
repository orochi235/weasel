import { sceneToAdapter } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { beforeEach, describe, expect, it } from 'vitest';
import { addLensOps, createLensScene, lensesOf, setAimOps } from './lensScene';
import { lensShapes } from './lensShapes';
import type { LensScene } from './lensTypes';

let scene: LensScene<string>;
const apply = (ops: Op[]) => sceneToAdapter(scene).applyOps(ops, 'test');
const pose = { x: 0, y: 0, width: 10, height: 10 };

function reticleSilhouette(): unknown {
  const entry = lensShapes({ rim: '#000', reticle: '#000' }, scene).find(
    (e) => e.id === 'labkit:lens-reticle',
  );
  const reticle = lensesOf(scene)[0]?.reticle;
  const node = reticle && scene.get(reticle);
  if (!entry || !node || !entry.matches(node as never)) return 'unmatched';
  return entry.silhouette?.(node as never, pose as never);
}

beforeEach(() => {
  scene = createLensScene<string>();
  apply(addLensOps(scene, 'a', { body: { x: 300, y: 200 }, reticle: { x: 100, y: 100 } }));
});

describe('lensShapes', () => {
  it('picks a pinned reticle by its silhouette', () => {
    expect(reticleSilhouette()).toBeTruthy();
  });

  it('never picks a Follow reticle, so a press on the body it sits over takes the body', () => {
    apply(setAimOps(scene, 'a', 'follow'));
    expect(reticleSilhouette()).toBeNull();
  });
});
