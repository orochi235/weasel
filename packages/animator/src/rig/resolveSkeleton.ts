import { getOwn } from '@weasel-js/registry';
import { mat3, type GlMat3 } from '@weasel-js/geom';
import type { JointTransform, SkeletonPose, Skeleton } from './types';

/** bind + delta, field by field. Scale is multiplicative, the rest additive. */
export function compose(bind: JointTransform, delta: Partial<JointTransform> | undefined): JointTransform {
  if (!delta) return bind;
  return {
    x: bind.x + (delta.x ?? 0),
    y: bind.y + (delta.y ?? 0),
    rotation: bind.rotation + (delta.rotation ?? 0),
    scaleX: bind.scaleX * (delta.scaleX ?? 1),
    scaleY: bind.scaleY * (delta.scaleY ?? 1),
  };
}

/** TRS as a GlMat3: translate * rotate * scale, applied to a column vector. */
export function toMat3(t: JointTransform): GlMat3 {
  const c = Math.cos(t.rotation);
  const s = Math.sin(t.rotation);
  const m = new Float64Array(9);
  m[0] = c * t.scaleX;  m[1] = s * t.scaleX;  m[2] = 0;
  m[3] = -s * t.scaleY; m[4] = c * t.scaleY;  m[5] = 0;
  m[6] = t.x;           m[7] = t.y;           m[8] = 1;
  return m;
}

/**
 * Resolve every joint's world transform by walking the skeleton once and
 * composing each joint onto its already-resolved parent, and each root onto
 * `skeleton.frame` where there is one.
 *
 * `skeleton.joints` must be in topological order — a joint whose parent has not
 * been resolved yet throws rather than silently resolving against identity,
 * because that failure is otherwise invisible until a limb renders in the wrong
 * place.
 */
export function resolveSkeleton(skeleton: Skeleton, pose: SkeletonPose): Map<string, GlMat3> {
  const out = new Map<string, GlMat3>();
  for (const joint of skeleton.joints) {
    const local = toMat3(compose(joint.bind, getOwn(pose, joint.name)));
    if (joint.parent == null) {
      out.set(joint.name, skeleton.frame ? mat3.multiply(skeleton.frame, local) : local);
      continue;
    }
    const parent = out.get(joint.parent);
    if (!parent) {
      throw new Error(
        `resolveSkeleton: joint "${joint.name}" names parent "${joint.parent}", which has not ` +
        'been resolved. Skeleton.joints must be in topological order.',
      );
    }
    out.set(joint.name, mat3.multiply(parent, local));
  }
  return out;
}
