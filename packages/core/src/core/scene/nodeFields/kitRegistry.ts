/**
 * The `SceneRegistry` entries the kit owns.
 *
 * A registry-keyed function has to be resolvable by key in whatever scene
 * loads a snapshot, so a function the *kit* attaches to a node cannot live in
 * the consumer's registry alone — a document saved with a grouped container
 * would come back with a dead key. `createScene` merges these under the
 * consumer's, which stays the winner on a key collision.
 */
import { unionAabb } from '../../geometry/unionBounds';
import type { RectPose, SceneRegistry } from '../types';
import { derivePoseStandIn, UNNAMED_DERIVE_POSE } from './nodeFnFields';
import { CLIP_NOTHING, clipNothing } from './clipNothing';
import { BOOLEAN_OF_CHILDREN, booleanOfChildren } from '../derived/booleanOfChildren';
import { PAGE_RUN, PAGE_RUN_LAYOUT } from '../../pages/pageRunLayout';
import { PAGE_CLIP, pageClip } from '../../pages/pageClip';

/** Registry key for {@link unionOfChildren}. */
export const UNION_OF_CHILDREN = 'kit:unionOfChildren';

/**
 * A container's pose as the envelope of what it holds — `unionAabb`, so a
 * rotated member contributes the extent of its ink rather than its unrotated
 * box. Paired with `dependsOn: 'children'`, this is what makes a group's
 * bounds track its members. A rect container keeps its own extra pose fields,
 * with no rotation or transform on the resulting axis-aligned bounds.
 *
 * Returns `null` for an emptied container, which falls back to its authored
 * pose.
 *
 * Reads members as rect poses only: a scene whose poses are shaped otherwise
 * gets `null` here and its container keeps its authored pose. To make such a
 * container track its members, register `unionOfChildrenVia(itsDescriptor)`
 * under {@link UNION_OF_CHILDREN} — the consumer's entry wins the collision.
 */
export function unionOfChildren<TPose>(
  node: unknown,
  deps: readonly ({ pose: TPose } | undefined)[],
): TPose | null {
  const poses: RectPose[] = [];
  for (const d of deps) {
    if (d === undefined) continue;
    const rect = asRectPose(d.pose);
    if (rect === null) return null;
    poses.push(rect);
  }
  if (poses.length === 0) return null;
  const union = unionAabb(poses);
  if (union === null) return null;
  const pose = asRectPose((node as { pose?: unknown } | null | undefined)?.pose);
  if (pose === null) return union as unknown as TPose;
  const { rotation: _rotation, transform: _transform, ...fields } = pose;
  return { ...fields, ...union } as unknown as TPose;
}

/** `pose` as a rect, or `null` when it is some other shape entirely. */
export function asRectPose(pose: unknown): RectPose | null {
  if (pose === null || typeof pose !== 'object') return null;
  const p = pose as Partial<RectPose>;
  const rect = typeof p.x === 'number' && typeof p.y === 'number'
    && typeof p.width === 'number' && typeof p.height === 'number';
  return rect ? (pose as RectPose) : null;
}

const unnamedEnvelopePose = derivePoseStandIn();

/** Merge the kit's own entries under a consumer registry. */
export function withKitRegistry<TPose, TData = unknown, TLayer extends string = string>(
  registry: SceneRegistry<TPose, TData, TLayer>,
): SceneRegistry<TPose, TData, TLayer> {
  return {
    ...registry,
    clipFromPose: {
      [CLIP_NOTHING]: clipNothing,
      [PAGE_CLIP]: pageClip as NonNullable<SceneRegistry<TPose, TData, TLayer>['clipFromPose']>[string],
      ...registry.clipFromPose,
    },
    derivePath: {
      [BOOLEAN_OF_CHILDREN]: booleanOfChildren as NonNullable<
        SceneRegistry<TPose, TData, TLayer>['derivePath']
      >[string],
      ...registry.derivePath,
    },
    derivePose: {
      [UNION_OF_CHILDREN]: unionOfChildren as NonNullable<
        SceneRegistry<TPose, TData, TLayer>['derivePose']
      >[string],
      ...registry.derivePose,
      [UNNAMED_DERIVE_POSE]: unnamedEnvelopePose,
    },
    layout: {
      [PAGE_RUN]: PAGE_RUN_LAYOUT as unknown as NonNullable<SceneRegistry<TPose, TData, TLayer>['layout']>[string],
      ...registry.layout,
    },
  };
}
