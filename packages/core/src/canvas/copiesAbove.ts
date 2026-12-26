/**
 * The copies a container draws of its children. Where they go: the clips above the container, then the copy, then the
 * container's own clip (`ownClipOf`), then the children. The container's own paint is never copied, unless a rung that
 * skips children draws it in their place (`DRAWS_STAND_IN`). The painter computes clip and copies from the pose it draws the container
 * at, and picks from the stored one.
 *
 * A copy is an `Affine`: it places paint in the scene's plane, which a 3D host has none of.
 */
import { mat3, multiply, type Affine } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { CopiesFromPoseFn, Node, NodeId, Scene } from 'core/scene/types';
import type { PlaneMap } from 'core/viewport/parallax';
import { copyCarrier } from './planeClips';

/** What a node's copies are read from. */
export interface CopyBearing<TPose> { copiesFromPose?: CopiesFromPoseFn<TPose> }

const NONE: readonly Affine[] = [];

/** The copies `node` draws of its children, painted at `pose`; empty for none. */
export function ownCopiesOf<TPose>(node: CopyBearing<TPose>, pose: TPose): readonly Affine[] {
  return typeof node.copiesFromPose === 'function' ? node.copiesFromPose(pose, node as never) ?? NONE : NONE;
}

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
    const copies = ownCopiesOf(node as CopyBearing<TPose>, poseOf(node));
    if (copies.length > 0) levels.push({ container: id, layer: node.layer, copies });
  }
  return levels;
}

/** Every transform `levels` draw what is under them all by, the identity left out. `carry` takes a copy from the world of
 *  the layer it was made in to the one the answer is read in; absent, they are one world. */
export function composedCopies(
  levels: readonly CopyLevel[],
  carry: (copy: Affine, layer: string) => Affine = (copy) => copy,
): Affine[] {
  let all: Affine[] = [[1, 0, 0, 1, 0, 0]];
  for (const { layer, copies } of levels) {
    // A copy at an outer level carries everything inside it, inner copies included.
    all = all.flatMap((m) => [m, ...copies.map((c) => multiply(m, carry(c, layer)))]);
  }
  return all.slice(1);
}

/**
 * Every transform content placed in `container` is drawn under besides as
 * authored: the `copiesFromPose` of the container and of each container above
 * it, composed outermost first, the identity left out. Empty for the top of
 * the tree, or when nothing there draws copies. `poseOf` is the pose a
 * container is painted at, which is what its copies are computed from.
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
): Affine[] {
  const carry = copyCarrier(planeOf);
  return composedCopies(copyLevels(scene, container, poseOf), (copy, layer) => carry(copy, layer, undefined));
}

/** `content` once under each of `copies`, as a container draws its copies of what it holds. */
export function contentUnderCopies(copies: readonly Affine[], content: DrawCommand[]): DrawCommand[] {
  return copies.map((m) => ({ kind: 'group', transform: mat3.fromAffine(m), children: content }));
}
