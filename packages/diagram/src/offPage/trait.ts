/**
 * Off-page markers as data: what a connector cut at the page gap holds, and
 * what each of its two tags holds. The pass that writes both is `install`.
 */

/** A connector whose ends sit on different pages: its reference letter, and
 *  the pages its `from` and `to` ends are on. */
export interface OffPageSplit {
  ref: string;
  from: string;
  to: string;
}

/** Which end of which connector a tag names the far page for. */
export interface OffPageTag {
  edge: string;
  end: 'from' | 'to';
}

/** The id of the tag at end `end` of connector `edgeId`. */
export const offPageTagId = (edgeId: string, end: 'from' | 'to'): string => `${edgeId}/offpage-${end}`;

/** The off-page tag trait on a node's data (`data.diagram.offPageTag`), or `null`. */
export function offPageTagOf(node: { data: unknown }): OffPageTag | null {
  const data = node.data;
  if (data === null || typeof data !== 'object') return null;
  const trait = (data as { diagram?: { offPageTag?: unknown } }).diagram;
  const tag = trait !== null && typeof trait === 'object' ? trait.offPageTag : undefined;
  if (tag === null || typeof tag !== 'object') return null;
  const { edge, end } = tag as Partial<OffPageTag>;
  return typeof edge === 'string' && (end === 'from' || end === 'to') ? { edge, end } : null;
}

/** The connector and end tag `node` serves: its trait's end, and its first dependency, which a copy re-points
 *  while the trait's `edge` keeps naming the original. `null` for a node that is no tag, or depends on nothing. */
export function offPageTagOwner(node: { data: unknown; dependsOn?: readonly string[] | 'children' }): OffPageTag | null {
  const tag = offPageTagOf(node);
  const edge = Array.isArray(node.dependsOn) ? node.dependsOn[0] : undefined;
  return tag === null || typeof edge !== 'string' ? null : { edge, end: tag.end };
}
