import { expect, it } from 'vitest';
import {
  motionsFromRest, resolveSkeleton, sampleTrack, skinPath, type ClipSampledTrack, type JointTransform, type SkeletonPose,
} from '@weasel-js/animator';
import { worldCoords } from '@weasel-js/geom';
import { WALK_CYCLE } from './useWalkCycle';
import { GROUND, ID, LEG_PATH, SKINS, WALKER, WALK_BOUNDS, createWalkerScene } from './walker';

/** The clip's track named `target`, as the file holds it. */
const trackOf = (target: string) => WALK_CYCLE.tracks.find(
  (track): track is ClipSampledTrack => track.kind === 'sampled' && track.target === target,
)!;
const RIG = trackOf('rig:walker');
/** The clip's length, which the walk cycle always gives. */
const DURATION = WALK_CYCLE.duration!;

/** One field of the rig's pose at `t` ms, sampled from the file's own keys and easings. */
const fieldAt = (joint: string, field: keyof JointTransform, t: number): number => sampleTrack<number>({
  kind: 'sampled',
  keys: RIG.keys.map((key) => ({
    t: key.t, value: (key.value as SkeletonPose)[joint]?.[field] ?? 0, easing: key.easing,
  })),
}, t)!;

/** The rig's pose at `t` ms: every field any key names. */
function poseAt(t: number): SkeletonPose {
  const pose: Record<string, Partial<JointTransform>> = {};
  for (const key of RIG.keys) {
    for (const [joint, fields] of Object.entries(key.value as SkeletonPose)) {
      for (const field of Object.keys(fields ?? {}) as (keyof JointTransform)[]) {
        (pose[joint] ??= {})[field] = fieldAt(joint, field, t);
      }
    }
  }
  return pose;
}

/** Every point of both legs at `t` ms, bent by their skins. */
function legPointsAt(t: number): { x: number; y: number }[] {
  const motions = motionsFromRest(WALKER, resolveSkeleton(WALKER, poseAt(t)));
  return [ID.backLeg, ID.frontLeg].flatMap((id) => {
    const coords = worldCoords(skinPath(LEG_PATH, SKINS[id]!, motions));
    return Array.from({ length: coords.length / 2 }, (_, i) => ({ x: coords[2 * i]!, y: coords[2 * i + 1]! }));
  });
}

it('keeps every point of both legs at or above the ground through the whole cycle, between keys as well as on them', () => {
  for (let t = 0; t <= DURATION; t += 5) {
    const lowest = Math.max(...legPointsAt(t).map((p) => p.y));
    expect(lowest, `at ${t} ms`).toBeLessThanOrEqual(GROUND);
  }
});

it('keeps the legs inside the bounds a view of the walk fits', () => {
  for (let t = 0; t <= DURATION; t += 25) {
    for (const p of legPointsAt(t)) {
      expect(p.x).toBeGreaterThanOrEqual(WALK_BOUNDS.x);
      expect(p.x).toBeLessThanOrEqual(WALK_BOUNDS.x + WALK_BOUNDS.width);
      expect(p.y).toBeGreaterThanOrEqual(WALK_BOUNDS.y);
    }
  }
});

it('ends where it begins, and starts the shadow at its node\'s pose', () => {
  for (const track of WALK_CYCLE.tracks) {
    if (track.kind !== 'sampled') continue;
    expect(track.keys.at(-1)!.value).toEqual(track.keys[0]!.value);
  }
  const shadow = createWalkerScene().get(ID.shadow)!.pose;
  expect(trackOf('pose:shadow').keys[0]!.value).toEqual({
    x: shadow.x, y: shadow.y, width: shadow.width, height: shadow.height,
  });
});
