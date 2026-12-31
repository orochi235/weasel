// Checked by the typecheck, never run: `hasChildren` narrows to present, never to a list a caller may write.
import { hasChildren } from './treeShape';
import type { NodeId } from '@weasel-js/routing';
import type { Node, RectPose } from '../types';

declare const node: Node<unknown, 'main', RectPose>;
declare const mutable: { children?: NodeId[] };

if (hasChildren(node)) {
  const first: NodeId | undefined = node.children[0];
  // @ts-expect-error a scene node's children are readonly
  node.children.reverse();
  void first;
}

if (hasChildren(mutable)) mutable.children.reverse();
