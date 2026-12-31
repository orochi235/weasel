/**
 * A derived node's path, resolved through an adapter with no scene in scope.
 *
 * A derivation reads its dependencies' nodes and where they are drawn, and
 * every adapter already answers both by id. Nothing pushes an invalidation
 * here, so freshness is the memo's own re-check of what the adapter answers.
 */
import { createPart } from '@weasel-js/registry';
import type { Path } from '@weasel-js/geom';
import { pathAsPainted } from 'core/scene/derived/depFrame';
import { derivedFramePose } from './derivedPath';
import { resolveDerivedPath, type PathDerivingNode } from 'core/scene/derived/derivedPath';
import { createNodeMemoScope, type NodeMemoScope } from 'core/scene/nodeState/nodeMemo';
import type { DerivedDep, Node } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';

/** What deriving reads of an adapter. */
export interface DerivingAdapter<TPose> {
  getNode(id: string): unknown;
  getPose(id: string): TPose;
  /** Where the node is drawn, when the adapter composes poses. */
  getWorldPose?(id: string): TPose;
  getChildren(parentId: string | null): readonly string[];
}

const scopes = createPart((_adapter: object): NodeMemoScope => createNodeMemoScope());

/**
 * The path the node `id` computes from its dependencies, or `null` when it
 * derives none. Memoized against `adapter`, so every reader of one adapter
 * shares a route.
 */
export function adapterDerivedPathOf<TPose>(
  adapter: DerivingAdapter<TPose>,
): (id: string) => Path | null {
  const slot = scopes(adapter);
  const poseOf = (id: string): TPose =>
    (typeof adapter.getWorldPose === 'function' ? adapter.getWorldPose(id) : adapter.getPose(id));
  const childrenOf = (id: NodeId): readonly NodeId[] =>
    adapter.getChildren(id) as readonly NodeId[];
  const depOf = (id: NodeId): DerivedDep<TPose> | undefined => {
    const node = adapter.getNode(id);
    if (node === undefined || node === null) return undefined;
    return {
      node: node as Node<unknown, string, TPose>,
      pose: poseOf(id),
      get path(): Path | null {
        const path = pathOf(id);
        return path && pathAsPainted(path, this.pose, derivedFramePose(this.pose, adapter.getPose(id)));
      },
      get children(): readonly (DerivedDep<TPose> | undefined)[] { return childrenOf(id).map(depOf); },
    };
  };
  const pathOf = (id: string): Path | null => {
    const node = adapter.getNode(id) as PathDerivingNode<TPose> | undefined | null;
    if (!node || node.dependsOn === undefined || node.derivePath === undefined) return null;
    return resolveDerivedPath(node, depOf, childrenOf, slot, adapter);
  };
  return pathOf;
}
