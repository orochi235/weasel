import { expect, it } from 'vitest';
import type { Animator } from '@weasel-js/animator';
import type { PoseDescriptor, RectPose } from '@weasel-js/core';
import type { D3BindOptions } from './types';

type CustomPose = { radius: number };
type Keyed = { key: (datum: string) => string };
type Animated = Keyed & { animator: Animator };

it('requires animation geometry for non-rect poses', () => {
  const rect: Animated extends D3BindOptions<string, RectPose> ? true : false = true;
  const custom: Animated extends D3BindOptions<string, CustomPose> ? true : false = false;
  const described: (Animated & { poseDescriptor: PoseDescriptor<CustomPose> }) extends
    D3BindOptions<string, CustomPose> ? true : false = true;
  const staticBinding: Keyed extends D3BindOptions<string, CustomPose> ? true : false = true;
  const optionalAnimator: (Keyed & { animator?: Animator; poseDescriptor: PoseDescriptor<CustomPose> }) extends
    D3BindOptions<string, CustomPose> ? true : false = true;
  expect([rect, custom, described, staticBinding, optionalAnimator]).toEqual([true, false, true, true, true]);
});
