import type { GlMat3 } from '@weasel-js/geom';

/** A joint's local transform. Deliberately NOT the scene's generic `TPose`:
 *  `TPose` is consumer-defined and may be a bare AABB with no rotation term,
 *  which a joint chain cannot compose through. */
export interface JointTransform {
  x: number;
  y: number;
  /** Radians. */
  rotation: number;
  scaleX: number;
  scaleY: number;
}

/** One joint of a `Skeleton`. */
export interface Joint {
  name: string;
  /** Parent joint name, or null for a root. */
  parent: string | null;
  /** Transform at rest, in the parent's frame, or in the skeleton's `frame` for a root. */
  bind: JointTransform;
}

/** Joints in topological order: every joint appears after its parent. */
export interface Skeleton {
  joints: Joint[];
  /** The frame the root joints are in, resolved ahead of each: where a skeleton kept in a node's data is placed.
   *  A matrix, since a joint's rotation and scales cannot hold the skew a stretched, turned node draws with.
   *  Absent, roots are in the skeleton's own space. */
  frame?: GlMat3;
}

/** Local deltas from the bind pose, keyed by joint name. Absent joints and
 *  absent fields mean "no change from bind". */
export type SkeletonPose = Record<string, Partial<JointTransform>>;

/** The transform that changes nothing: origin, no rotation, unit scale. */
export const IDENTITY_JOINT: JointTransform = {
  x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1,
};
