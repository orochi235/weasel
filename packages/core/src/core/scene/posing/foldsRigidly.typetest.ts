// Checked by the typecheck, never run: which poses `useScene` lets go without a `composition`.
import type { PoseLinear } from '@weasel-js/geom';
import type { PoseComposition } from './composeFrame';
import type { FoldsRigidly, RectPose, UseSceneOptions } from '../types';

const yes: true[] = [
  true as FoldsRigidly<RectPose>,
  true as FoldsRigidly<{ x: number; y: number; width: number; height: number }>,
  true as FoldsRigidly<RectPose & { rotation: number }>,
  true as FoldsRigidly<RectPose & { label: string }>,
  true as FoldsRigidly<{ x: number; y: number; width: number; height: number; transform?: [number, number, number, number] }>,
];
const no: false[] = [
  false as FoldsRigidly<RectPose & { rotation: 0 }>,
  false as FoldsRigidly<RectPose & { transform?: undefined }>,
  false as FoldsRigidly<RectPose & { transform: PoseLinear }>,
  false as FoldsRigidly<{ cx: number; cy: number }>,
];

declare const rigid: PoseComposition<RectPose & { transform: PoseLinear }>;
const plain: UseSceneOptions<object, 'main'> = { systemLayers: [] };
// @ts-expect-error a pose with a required transform names its composition
const required: UseSceneOptions<object, 'main', RectPose & { transform: PoseLinear }> = { systemLayers: [] };
const named: UseSceneOptions<object, 'main', RectPose & { transform: PoseLinear }> = { systemLayers: [], composition: rigid };

void [yes, no, plain, required, named];
