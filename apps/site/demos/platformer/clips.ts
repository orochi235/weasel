// apps/site/demos/platformer/clips.ts
import type { Clip, ClipKey, SkeletonPose } from '@weasel-js/animator';

/** What a clip calls the player's pose, for `sceneClipTargets` to resolve. */
export const PLAYER = 'rig:player';
/** What a clip calls its weight: the cross-fade, which the binder reads off the animation state. */
export const FADE = 'fade';

/** A clip of the player: one track of poses, in milliseconds. */
export type PlayerClip = Clip & { duration: number };

const clip = (duration: number, keys: (ClipKey & { value: SkeletonPose })[]): PlayerClip => ({
  version: 1,
  duration,
  tracks: [{ kind: 'sampled', target: PLAYER, weight: FADE, keys }],
});

/** Arms and legs swung to one side; `s` flips the whole thing for the other half
 *  of the cycle, which is what makes one authored key serve both footfalls. */
const stride = (s: 1 | -1): SkeletonPose => ({
  hip: { y: 0 },
  torso: { rotation: -0.08 * s },
  thighL: { rotation: 0.5 * s },
  shinL: { rotation: s > 0 ? 0.15 : 0.7 },
  thighR: { rotation: -0.5 * s },
  shinR: { rotation: s > 0 ? 0.7 : 0.15 },
  armL: { rotation: -0.6 * s },
  foreL: { rotation: -0.3 },
  armR: { rotation: 0.6 * s },
  foreR: { rotation: 0.3 },
});

/** Halfway between two contacts, everything mid-swing: the leg coming forward bent
 *  at the knee, the other nearly straight under the body. `s` is the stride it leaves. */
const passing = (s: 1 | -1): SkeletonPose => ({
  hip: { y: -2 },
  torso: { rotation: 0 },
  thighL: { rotation: 0 },
  shinL: { rotation: s > 0 ? 1.1 : 0.1 },
  thighR: { rotation: 0 },
  shinR: { rotation: s > 0 ? 0.1 : 1.1 },
  armL: { rotation: 0 },
  foreL: { rotation: -0.3 },
  armR: { rotation: 0 },
  foreR: { rotation: 0.3 },
});

const NEUTRAL: SkeletonPose = {
  hip: { y: 0 },
  torso: { rotation: 0 },
  thighL: { rotation: 0.08 },
  shinL: { rotation: -0.03 },
  thighR: { rotation: -0.08 },
  shinR: { rotation: 0.03 },
  armL: { rotation: 0 },
  foreL: { rotation: 0 },
  armR: { rotation: 0 },
  foreR: { rotation: 0 },
};

/**
 * One full run cycle is two footfalls. The mirrored keys at 0 and half-duration
 * are the contacts; the passing poses between them carry the body's rise.
 * The easings slow the limbs at a contact and carry them through a passing pose.
 */
export const RUN = clip(500, [
  { t: 0, value: stride(1) },
  { t: 125, value: passing(1), easing: 'easeInSine' },
  { t: 250, value: stride(-1), easing: 'easeOutSine' },
  { t: 375, value: passing(-1), easing: 'easeInSine' },
  { t: 500, value: stride(1), easing: 'easeOutSine' },
]);

export const IDLE = clip(1600, [
  { t: 0, value: NEUTRAL },
  {
    t: 800,
    value: { ...NEUTRAL, hip: { y: 1 }, torso: { rotation: 0.04 }, armL: { rotation: 0.08 }, armR: { rotation: -0.08 } },
    easing: 'easeInOutSine',
  },
  { t: 1600, value: NEUTRAL, easing: 'easeInOutSine' },
]);

/** Zero vertical speed: where the jump clip ends and the fall clip begins. */
const APEX: SkeletonPose = {
  ...NEUTRAL,
  hip: { y: -2 },
  armL: { rotation: -0.9 },
  armR: { rotation: 0.9 },
  thighL: { rotation: -0.3 },
  thighR: { rotation: 0.2 },
  shinR: { rotation: 0.4 },
};

/** Seeked by vertical velocity rather than played: t = 0 is the launch, t =
 *  duration is the apex. */
export const JUMP = clip(300, [
  { t: 0, value: { ...NEUTRAL, hip: { y: 2 }, thighL: { rotation: 0.7 }, shinL: { rotation: -0.9 }, thighR: { rotation: 0.5 }, shinR: { rotation: -0.6 } } },
  { t: 300, value: APEX, easing: 'easeInOutSine' },
]);

/** Also seeked: t = 0 at the apex, t = duration at terminal velocity. */
export const FALL = clip(300, [
  { t: 0, value: APEX },
  { t: 300, value: { ...NEUTRAL, armL: { rotation: -1.6 }, armR: { rotation: 1.6 }, thighL: { rotation: 0.4 }, shinL: { rotation: -0.5 }, thighR: { rotation: -0.2 } }, easing: 'easeInOutSine' },
]);

export const HURT = clip(400, [
  { t: 0, value: { ...NEUTRAL, torso: { rotation: 0.5 }, armL: { rotation: -1.4 }, armR: { rotation: 1.4 }, hip: { y: -3 } } },
  { t: 400, value: NEUTRAL, easing: 'easeInOutSine' },
]);

/**
 * Catching the pole between the legs. The first key is the impact: knees
 * clamped, torso folded, arms flung overhead onto the pole. It settles into a
 * hunched grip that holds for the whole slide, since the clip is clamped at its
 * end rather than looped.
 */
export const POLE = clip(700, [
  {
    t: 0,
    value: {
      hip: { y: 3 },
      torso: { rotation: 0.62 },
      armL: { rotation: -2.5 },
      foreL: { rotation: -0.5 },
      armR: { rotation: 2.5 },
      foreR: { rotation: 0.5 },
      thighL: { rotation: 0.95 },
      shinL: { rotation: -1.5 },
      thighR: { rotation: -0.95 },
      shinR: { rotation: 1.5 },
    },
  },
  {
    t: 260,
    value: {
      hip: { y: 1 },
      torso: { rotation: 0.34 },
      armL: { rotation: -2.8 },
      foreL: { rotation: -0.2 },
      armR: { rotation: 2.8 },
      foreR: { rotation: 0.2 },
      thighL: { rotation: 0.55 },
      shinL: { rotation: -1.1 },
      thighR: { rotation: -0.55 },
      shinR: { rotation: 1.1 },
    },
    easing: 'easeInOutSine',
  },
  {
    t: 700,
    value: {
      hip: { y: 0 },
      torso: { rotation: 0.22 },
      armL: { rotation: -2.9 },
      foreL: { rotation: -0.1 },
      armR: { rotation: 2.9 },
      foreR: { rotation: 0.1 },
      thighL: { rotation: 0.35 },
      shinL: { rotation: -0.8 },
      thighR: { rotation: -0.35 },
      shinR: { rotation: 0.8 },
    },
    easing: 'easeInOutSine',
  },
]);

export const CLIPS = { idle: IDLE, run: RUN, jump: JUMP, fall: FALL, hurt: HURT, pole: POLE } as const;
export type ClipName = keyof typeof CLIPS;
