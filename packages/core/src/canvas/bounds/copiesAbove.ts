/**
 * The copies a container draws of its children. Where they go: the clips above the container, then the copy, then the
 * container's own clip (`ownClipOf`), then the children. The container's own paint is never copied, unless a rung that
 * skips children draws it in their place (`DRAWS_STAND_IN`). The painter computes clip and copies from the pose it draws the container
 * at, and picks from the stored one.
 *
 * A copy is an `Affine`: it places paint in the scene's plane, which a 3D host has none of.
 */
import { mat3, type Affine } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { Node, NodeId, Scene } from 'core/scene/types';
import type { PlaneMap } from 'core/viewport/parallax';
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import { copyCarrier } from '../picking/planeClips';

import { ownCopiesOf, type CopyBearing } from 'core/scene/nodeFields/ownCopies';

export { ownCopiesOf, type CopyBearing } from 'core/scene/nodeFields/ownCopies';

/** The copies one container draws, with the layer whose world they are made in. */
export interface CopyLevel {
  readonly container: NodeId;
  readonly layer: string;
  readonly copies: readonly Affine[];
}

/** `container` and each container above it that draws copies, outermost first. `poseOf` is the pose a container is
 *  painted at, which is what its copies are computed from. */
export function copyLevels<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  container: NodeId | null,
  poseOf: (node: Node<TData, TLayer, TPose>) => TPose,
): CopyLevel[] {
  if (container === null || scene.get(container) === undefined) return [];
  const levels: CopyLevel[] = [];
  for (const id of [container, ...scene.ancestorsOf(container)].reverse()) {
    const node = scene.get(id);
    if (!node?.copiesFromPose) continue;
    const copies = ownCopiesOf(nodeAsShown(scene.overrides, node) as CopyBearing<TPose>, poseOf(node));
    if (copies.length > 0) levels.push({ container: id, layer: node.layer, copies });
  }
  return levels;
}

/**
 * The copy levels that draw content placed in `container`, outermost first. Each level lists only
 * its additional placements. `poseOf` answers each container's painted pose.
 *
 * A container makes its copies in its own layer's plane. `planeOf` maps the
 * world the answer is read in into a layer's (an `inPlane` action's
 * `view.planeOf`), so each copy is carried from its container's plane into
 * that world; absent, every layer shares one world.
 */
export function copiesWithin<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  container: NodeId | null,
  poseOf: (node: Node<TData, TLayer, TPose>) => TPose,
  planeOf: ((layer: string) => PlaneMap | null) | null = null,
): Affine[][] {
  const carry = copyCarrier(planeOf);
  return copyLevels(scene, container, poseOf).map(({ layer, copies }) => copies.map((copy) => carry(copy, layer, undefined)));
}

/** `content` once under each of `copies`, as a container draws its copies of what it holds. */
export function contentUnderCopies(copies: readonly Affine[], content: DrawCommand[]): DrawCommand[] {
  return copies.map((m) => ({ kind: 'group', transform: mat3.fromAffine(m), children: content }));
}

/** Layer copy groups share each inner level's drawn content. */
export function contentAtCopyLevels(content: DrawCommand[], levels: readonly (readonly Affine[])[]): DrawCommand[] {
  let inside = content;
  for (let i = levels.length - 1; i >= 0; i--) {
    const original: DrawCommand[] = inside === content ? content : [{ kind: 'group', children: inside }];
    inside = [...original, ...contentUnderCopies(levels[i]!, inside)];
  }
  return inside;
}
