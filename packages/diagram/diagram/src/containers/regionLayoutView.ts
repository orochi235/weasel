import { strategyView, type PoseComposition, type RectPose } from '@weasel-js/core';
import { boxOf } from '../uprightBuild';

export function regionLayoutView(pose: RectPose, composition: PoseComposition<RectPose>) {
  return strategyView(pose, composition, boxOf, (p, _from, to) => ({ ...p, x: to.x, y: to.y }));
}
