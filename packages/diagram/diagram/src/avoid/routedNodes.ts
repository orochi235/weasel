/**
 * The nodes of a scene the avoid router reads, held between reads, so a
 * diagram in a large document costs its own size and not the document's.
 */
import type { AnyScene } from '@weasel-js/core';
import { createPart } from '@weasel-js/registry';
import { diagramContainerOf } from '../containers/trait';
import { diagramEdgeOf } from '../edgeTrait';
import { diagramLabelOf } from '../labelTrait';
import { dataKeyReader, diagramNodeOf, type DiagramNodeReader } from '../trait';

type SceneNode = ReturnType<AnyScene['renderOrderNodes']>[number];

interface Held {
  /** The scene's change token `ids` is true as of. */
  token: number;
  /** In render order. */
  ids: Set<string>;
}

/** What each reader holds of a scene. */
const heldOf = createPart((_scene: AnyScene) => new WeakMap<DiagramNodeReader, Held>());

/** Whether the router reads `node`: a connector, a label, a participant, or a lane. */
const isRouted = (node: SceneNode, read: DiagramNodeReader): boolean =>
  diagramEdgeOf(node) !== null || diagramLabelOf(node) !== null || diagramNodeOf(node as never, read) !== null
  || diagramContainerOf(node)?.role === 'lane';

function whole(scene: AnyScene, read: DiagramNodeReader, token: number): Held {
  const ids = new Set<string>();
  for (const node of scene.renderOrderNodes()) if (isRouted(node, read)) ids.add(node.id);
  return { token, ids };
}

/** Bring `held` to the scene's `touched` nodes. False when a node has to be placed among the others, which only the
 *  whole render order can say. */
function bringUpTo(held: Held, scene: AnyScene, read: DiagramNodeReader, touched: Iterable<string>, structural: boolean): boolean {
  for (const id of touched) {
    const node = scene.get(id as never);
    const was = held.ids.has(id);
    if (node === undefined || !isRouted(node, read)) {
      if (was) held.ids.delete(id);
    } else if (!was || structural) {
      return false;
    }
  }
  return true;
}

/**
 * The nodes of `scene` the router reads, in render order. `read` is asked
 * again only of a node the scene says changed, so its answer has to follow
 * from the node alone; pass the same function each time, as a new one reads
 * the whole scene.
 */
export function routedNodes(scene: AnyScene, read: DiagramNodeReader = dataKeyReader): SceneNode[] {
  const byReader = heldOf(scene);
  let held = byReader.get(read);
  const since = scene.changesSince(held?.token);
  if (held === undefined || since.ids === 'unknown' || !bringUpTo(held, scene, read, since.ids, since.structural)) {
    byReader.set(read, held = whole(scene, read, since.token));
  }
  held.token = since.token;
  return [...held.ids].map((id) => scene.get(id as never)!);
}
