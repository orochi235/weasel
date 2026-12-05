/**
 * Reading the `DiagramNode` trait off a scene node.
 *
 * Two ways to attach it:
 *
 *   - **On the node.** `data.diagram` holds the trait.
 *   - **By kind.** A consumer declares once which data shapes take part, and
 *     every matching node gets the trait without being stamped — a predicate
 *     over `data`, first match wins.
 *
 * A reader is a plain function, so a consumer whose data lives somewhere else
 * passes their own.
 */
import type { DiagramNode } from './types';

/** The key on a node's `data` the default reader looks under. */
export const DIAGRAM_TRAIT_KEY = 'diagram';

/** All a reader looks at. Deliberately not `SceneNode`: naming `TPose` there
 *  would put it in a contravariant position for no gain, since nothing here
 *  reads a pose. */
export interface DiagramNodeLike {
  id: string;
  kind: 'mark' | 'group';
  data: unknown;
}

/** Answers "is this node a diagram participant, and on what terms" — `null`
 *  for a node that takes no part. */
export type DiagramNodeReader = (node: DiagramNodeLike) => DiagramNode | null;

/** One class of participant, declared once for every node whose data matches.
 *  Mirrors `NodeRoutingEntry`. */
export interface DiagramNodeEntry {
  /** Unique within a reader; the same vocabulary as `NodeRoutingEntry.name`. */
  name: string;
  matches: (data: unknown) => boolean;
  /** The trait every matching node carries. A function when it varies with the
   *  node's own data — a pipeline stage whose ports come from its rows. */
  trait: DiagramNode | ((data: unknown) => DiagramNode);
}

/** The trait on the node's own `data.diagram`, or `null`.
 *
 *  An edge's trait lives under the same key, so `from` and `to` are what tells
 *  the two apart. Without that test an edge reads as a participant declaring
 *  no ports, and collects the four defaults on the degenerate pose an edge
 *  carries. An edge label's `label` trait, an anchored node's `anchor` and an
 *  off-page tag's `offPageTag` are excluded the same way, and so is a pool's
 *  lane, which takes no connectors. */
export const dataKeyReader: DiagramNodeReader = (node) => {
  const own = ownTraitOf(node);
  return own === 'none' || own === 'excluded' ? null : own;
};

/** The node's own `data.diagram` read as {@link dataKeyReader} reads it:
 *  `'none'` where it has none, `'excluded'` where it is a trait that takes no
 *  ports (an edge's, a label's, a lane's...). */
function ownTraitOf(node: DiagramNodeLike): DiagramNode | 'none' | 'excluded' {
  const data = node.data;
  if (data === null || typeof data !== 'object') return 'none';
  const trait = (data as Record<string, unknown>)[DIAGRAM_TRAIT_KEY];
  if (trait === null || typeof trait !== 'object') return 'none';
  if ('from' in trait && 'to' in trait) return 'excluded';
  if ('label' in trait || 'anchor' in trait || 'mark' in trait || 'offPageTag' in trait) return 'excluded';
  // A sequence's root and the parts drawn from it take no connectors; the sequence edits them as data.
  if ('seq' in trait || 'sequence' in trait) return 'excluded';
  if ((trait as DiagramNode).container?.role === 'lane') return 'excluded';
  return trait as DiagramNode;
}

/**
 * A reader over declared kinds. A trait on the node's own data still wins, so
 * a single node can override whatever its kind says (`{ ports: [] }` opts it
 * out), and a node whose own trait takes no ports, an edge's, a label's or a
 * lane's, takes none from its kind either. Throws on a duplicate `name`.
 */
export function createDiagramNodes(entries: readonly DiagramNodeEntry[]): DiagramNodeReader {
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.name)) {
      throw new Error(`createDiagramNodes: duplicate entry name "${entry.name}"`);
    }
    seen.add(entry.name);
  }
  return (node) => {
    const own = ownTraitOf(node);
    if (own === 'excluded') return null;
    if (own !== 'none') return own;
    for (const entry of entries) {
      if (!entry.matches(node.data)) continue;
      return typeof entry.trait === 'function' ? entry.trait(node.data) : entry.trait;
    }
    return null;
  };
}

/** The trait `node` carries, through `read` (default: its own `data.diagram`). */
export function diagramNodeOf(
  node: DiagramNodeLike,
  read: DiagramNodeReader = dataKeyReader,
): DiagramNode | null {
  return read(node);
}

/** True when layout must leave this node where it is. */
export function isPinned(node: DiagramNodeLike, read?: DiagramNodeReader): boolean {
  return diagramNodeOf(node, read)?.pinned === true;
}
