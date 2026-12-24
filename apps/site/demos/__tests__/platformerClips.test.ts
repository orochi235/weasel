// apps/site/demos/__tests__/platformerClips.test.ts
import { describe, it, expect } from 'vitest';
import { bindClip, createTarget, skeletonAxes, resolveSkeleton, sampleTrack, toClip } from '@weasel-js/animator';
import type { Clip, SkeletonPose, SampledTrack } from '@weasel-js/animator';
import { BONE_LENGTH, JOINT_ORDER, PLAYER_SKELETON } from '../platformer/skeleton';
import { CLIPS, FADE, PLAYER } from '../platformer/clips';

const target = createTarget<SkeletonPose>({ get: () => ({}), set: () => {}, axes: skeletonAxes(PLAYER_SKELETON) });
const bound = (clip: Clip) => bindClip(clip, {
  target: (name) => (name === PLAYER ? target : undefined),
  weight: (name) => (name === FADE ? () => 1 : undefined),
});
const samplePose = (clip: Clip, t: number): SkeletonPose => sampleTrack(bound(clip).tracks[0] as SampledTrack<SkeletonPose>, t)!;

describe('PLAYER_SKELETON', () => {
  it('has eleven joints in topological order', () => {
    expect(PLAYER_SKELETON.joints).toHaveLength(11);
    const seen = new Set<string>();
    for (const j of PLAYER_SKELETON.joints) {
      if (j.parent !== null) expect(seen.has(j.parent)).toBe(true);
      seen.add(j.name);
    }
    expect(seen.size).toBe(11);
  });

  it('resolves without throwing and gives every joint a matrix', () => {
    const joints = resolveSkeleton(PLAYER_SKELETON, {});
    expect(joints.size).toBe(11);
    for (const name of JOINT_ORDER) expect(joints.get(name)).toHaveLength(9);
  });

  it('gives every drawable bone a length', () => {
    for (const name of JOINT_ORDER) expect(BONE_LENGTH[name]).toBeGreaterThan(0);
  });
});

describe('a clip sampled on a pose target', () => {
  it('is data: every clip reads back from JSON as it was written', () => {
    for (const [name, clip] of Object.entries(CLIPS)) {
      const back = JSON.parse(JSON.stringify(clip)) as Clip;
      expect(back, name).toEqual(clip);
      expect(toClip(bound(back)), name).toEqual(clip);
    }
  });

  it('returns a pose at any t within every clip', () => {
    for (const [name, clip] of Object.entries(CLIPS)) {
      for (const u of [0, 0.13, 0.5, 0.87, 1]) {
        const pose = samplePose(clip, u * clip.duration);
        expect(Object.keys(pose).length, `${name} at u=${u}`).toBeGreaterThan(0);
      }
    }
  });

  it('answers every joint of the skeleton, the ones a key leaves out at their bind', () => {
    const pose = samplePose(CLIPS.run, 60);
    expect(Object.keys(pose)).toEqual(JOINT_ORDER);
    expect(pose.head).toEqual({ x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 });
  });

  it('clamps out-of-range t rather than returning undefined', () => {
    const run = CLIPS.run;
    expect(samplePose(run, -500)).toEqual(samplePose(run, 0));
    expect(samplePose(run, run.duration + 500)).toEqual(samplePose(run, run.duration));
  });

  it('makes the run cycle seamless — its last key matches its first', () => {
    const run = CLIPS.run;
    const start = samplePose(run, 0);
    const end = samplePose(run, run.duration);
    for (const joint of Object.keys(start)) {
      expect(end[joint]?.rotation ?? 0, `joint ${joint}`).toBeCloseTo(start[joint]?.rotation ?? 0, 6);
    }
  });

  it('starts the fall in the pose the jump ends in', () => {
    expect(samplePose(CLIPS.fall, 0)).toEqual(samplePose(CLIPS.jump, CLIPS.jump.duration));
  });

  it('swings the legs in opposition through the run cycle', () => {
    for (const t of [0, 60, 190, 250, 310, 440]) {
      const pose = samplePose(CLIPS.run, t);
      expect(Math.sign(pose.thighL!.rotation!), `t=${t}`).toBe(-Math.sign(pose.thighR!.rotation!));
    }
  });

  it('keeps the thighs and arms swinging through every quarter of the run cycle', () => {
    const quarter = CLIPS.run.duration / 4;
    const at = [0, 1, 2, 3, 4].map((i) => samplePose(CLIPS.run, i * quarter));
    for (const joint of ['thighL', 'thighR', 'armL', 'armR']) {
      for (let i = 0; i < 4; i++) {
        const swing = Math.abs(at[i + 1][joint]!.rotation! - at[i][joint]!.rotation!);
        expect(swing, `${joint} in quarter ${i}`).toBeGreaterThan(0.3);
      }
    }
  });
});
