import { describe, it, expect } from 'vitest';
import { scenePoseFrame, worldPoseOf } from './poseFrame';
import type { NodeId } from '@weasel-js/routing';
import { IDENTITY_POSE_COMPOSITION, type PoseComposition } from 'core/scene/posing/composePose';
import {
  makeFrameFixture,
  expectSamePose,
  FRAME_FIXTURE_IDS,
  FRAME_FIXTURE_WORLD,
  FRAME_FIXTURE_LOCAL,
} from 'core/scene/posing/frameFixture';
import type { RectPose } from 'core/scene/types';

function fixtureFrame() {
  const scene = makeFrameFixture();
  return {
    scene,
    frame: scenePoseFrame(scene),
  };
}

describe('scenePoseFrame', () => {
  it('composes a child of a turned container to its hand-derived world pose', () => {
    const { frame } = fixtureFrame();
    expectSamePose(frame.world(FRAME_FIXTURE_IDS.upright) as RectPose, FRAME_FIXTURE_WORLD.a);
    expectSamePose(frame.world(FRAME_FIXTURE_IDS.turned) as RectPose, FRAME_FIXTURE_WORLD.b);
  });

  it('rebases a world pose back to the stored local one', () => {
    const { frame } = fixtureFrame();
    for (const id of [FRAME_FIXTURE_IDS.upright, FRAME_FIXTURE_IDS.turned] as const) {
      const back = frame.local(id, frame.world(id)) as RectPose;
      expectSamePose(back, FRAME_FIXTURE_LOCAL[id] as RectPose);
    }
  });

  it('reads an in-flight override, not the stored pose', () => {
    const { scene, frame } = fixtureFrame();
    scene.overrides.set(FRAME_FIXTURE_IDS.upright, { pose: { x: 0, y: 0, width: 20, height: 10 } });
    scene.overrides.commit();
    const world = frame.world(FRAME_FIXTURE_IDS.upright) as RectPose;
    // Local (0,0) 20x10 has its center at (10,5), which is (-40,-45) from the
    // group's; a quarter turn sends that to (45,-40).
    expectSamePose(world, { x: 85, y: 5, width: 20, height: 10, rotation: Math.PI / 2 });
  });

  it('is the identity in both directions under the identity composition', () => {
    const scene = makeFrameFixture(IDENTITY_POSE_COMPOSITION as PoseComposition<RectPose>);
    const frame = scenePoseFrame(scene);
    for (const id of [FRAME_FIXTURE_IDS.upright, FRAME_FIXTURE_IDS.turned] as const) {
      expect(frame.world(id)).toEqual(FRAME_FIXTURE_LOCAL[id]);
      expect(frame.local(id, FRAME_FIXTURE_LOCAL[id])).toEqual(FRAME_FIXTURE_LOCAL[id]);
    }
  });
});

describe('worldPoseOf', () => {
  it('folds a child of a turned container to its world pose, typed as the scene\'s pose', () => {
    const scene = makeFrameFixture();
    const world: RectPose | undefined = worldPoseOf(scene, FRAME_FIXTURE_IDS.turned);
    expectSamePose(world!, FRAME_FIXTURE_WORLD.b);
  });

  it('reads an in-flight override when shown, and the stored pose for the document', () => {
    const scene = makeFrameFixture();
    scene.overrides.set(FRAME_FIXTURE_IDS.upright, { pose: { x: 0, y: 0, width: 20, height: 10 } });
    scene.overrides.commit();
    expectSamePose(worldPoseOf(scene, FRAME_FIXTURE_IDS.upright)!, { x: 85, y: 5, width: 20, height: 10, rotation: Math.PI / 2 });
    expectSamePose(worldPoseOf(scene, FRAME_FIXTURE_IDS.upright, 'document')!, FRAME_FIXTURE_WORLD.a);
  });

  it('is undefined for a node not in the scene', () => {
    expect(worldPoseOf(makeFrameFixture(), 'missing' as NodeId)).toBeUndefined();
  });
});
