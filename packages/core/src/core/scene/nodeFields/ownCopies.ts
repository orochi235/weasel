import type { Affine } from '@weasel-js/geom';
import type { CopiesFromPoseFn } from '../types';

/** What {@link ownCopiesOf} reads of a node. */
export interface CopyBearing<TPose> { copiesFromPose?: CopiesFromPoseFn<TPose> }

const NONE: readonly Affine[] = [];

/** The copies a node draws of its children at this pose. */
export function ownCopiesOf<TPose>(node: CopyBearing<TPose>, pose: TPose): readonly Affine[] {
  return typeof node.copiesFromPose === 'function' ? node.copiesFromPose(pose, node as never) ?? NONE : NONE;
}
