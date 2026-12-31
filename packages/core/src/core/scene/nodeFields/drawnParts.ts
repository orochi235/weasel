/**
 * What of a node is drawn: the rules every reader of a scene applies, whichever way it traverses. Painting, ghosts,
 * bounds, picking and export differ in their walk and share these.
 *
 * They read flags and layers alone. No pose, box or path appears here, so they hold for a 3D scene as they are.
 */

/** What of a node reaches a view, as bits: `DRAWS_SELF`, `DRAWS_CHILDREN`, `DRAWS_STAND_IN`. A number, so a walk over
 *  every node allocates nothing. */
export type DrawnParts = number;
/** Nothing of the node is drawn, and nothing under it. */
export const DRAWS_NOTHING = 0;
/** The node's own paint is drawn. */
export const DRAWS_SELF = 1;
/** What is under the node is drawn, as authored and in each copy the node draws. */
export const DRAWS_CHILDREN = 2;
/** With {@link DRAWS_SELF}: the node's paint stands in for its children, so it is drawn in each copy too. */
export const DRAWS_STAND_IN = 4;

/** The node fields {@link drawnParts} reads. */
export interface PartsNode {
  readonly hidden?: boolean;
  /** It draws itself in place of its children, as a boolean group does. */
  readonly consumesChildren?: boolean;
}

/**
 * `node`'s parts by its own flags and whether its layer draws, its ancestors not asked. For a walk going down, which
 * prunes where this is {@link DRAWS_NOTHING} and descends only with {@link DRAWS_CHILDREN}; `nodeGates(scene).parts`
 * answers for one node with its ancestors counted.
 *
 * A node's own `hidden` takes its subtree with it. A layer that does not draw takes only the nodes on it: their
 * children on other layers still draw. For a node on no layer, pass `true`.
 */
export function drawnParts(node: PartsNode, layerDraws: boolean): DrawnParts {
  if (node.hidden === true) return DRAWS_NOTHING;
  const below = node.consumesChildren === true ? DRAWS_NOTHING : DRAWS_CHILDREN;
  return layerDraws ? DRAWS_SELF | below : below;
}

/** `parts` once a level-of-detail rung is chosen; a `null` pick, a node with one rung, changes nothing. Choose a rung only where
 *  `parts & DRAWS_SELF`: a node that does not draw itself stands in for nothing. */
export function partsAtRung(
  parts: DrawnParts, pick: { readonly rung: string; readonly skip: boolean } | null,
): DrawnParts {
  if (pick === null) return parts;
  if (pick.rung === 'none') return DRAWS_NOTHING;
  if (!pick.skip) return parts;
  return (parts & DRAWS_CHILDREN) !== 0 ? DRAWS_SELF | DRAWS_STAND_IN : parts;
}
