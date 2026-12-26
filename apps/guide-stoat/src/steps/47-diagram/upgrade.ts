import { DIAGRAM_EDGE } from '@weasel-js/diagram';
import { ROUTER } from './diagram';
import { isLargeBoxId } from './large';

/** The key Chapter 46 saved a link's path and pose functions under, which this chapter's registry does not hold. */
const EARLIER_LINK_KEY = 'stoat:link';

/** What of a saved node the upgrade reads and writes. */
interface SavedNode {
  readonly id: string;
  readonly data: unknown;
  readonly derivePathKey?: string;
  readonly derivePoseKey?: string;
}

const roleOf = (data: unknown) => (data as { role?: unknown } | null | undefined)?.role;

/** A node saved by an earlier chapter in the form this chapter reads, or the node itself when it is already. */
function upgraded<N extends SavedNode>(node: N): N {
  const data = node.data as { role?: unknown; stroke?: unknown; diagram?: unknown } | undefined;
  // A link becomes a connector between the same boxes, under the same parent: the diagram package's routing function
  // in place of the link's two, and a trait with no ports named, so each end takes the port facing the route.
  if (roleOf(data) === 'link' || node.derivePathKey === EARLIER_LINK_KEY) {
    const { derivePoseKey: _pose, ...rest } = node;
    return {
      ...rest,
      derivePathKey: DIAGRAM_EDGE,
      data: { diagram: { from: {}, to: {}, router: ROUTER }, stroke: data?.stroke },
    } as unknown as N;
  }
  // A box drawn before this chapter becomes a participant, with the package's four ports, as a box drawn here is. The
  // large document's boxes are drawn with no trait, and stay so.
  if (roleOf(data) === 'box' && data!.diagram === undefined && !isLargeBoxId(node.id)) {
    return { ...node, data: { ...data, diagram: {} } };
  }
  return node;
}

/** Whether a saved node is in a form from before this chapter: a link, or a box with no diagram trait. */
const isEarlier = (node: SavedNode) => upgraded(node) !== node;

/**
 * A saved scene with each node from before this chapter in this chapter's form: a Chapter 46 link a connector, and a
 * box with no diagram trait a participant, but for the large document's boxes. Run after `withTextLabels`, on the
 * decoded snapshot, before it loads. A scene it changes no longer matches the fingerprint of the history saved beside
 * it, so that history is reported mismatched.
 */
export function withDiagramParts<TSaved extends { readonly nodes: readonly SavedNode[] }>(saved: TSaved): TSaved {
  if (!saved.nodes.some(isEarlier)) return saved;
  return { ...saved, nodes: saved.nodes.map(upgraded) } as TSaved;
}
