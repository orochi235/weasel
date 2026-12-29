/** What an animation on a node's id still moves where the node is written as a group of elements. */
import { writesStrokeGroup } from '../text/alignedTextStroke';
import { drawsStrokeApart, pathDrawn, pathFormOf, strokesAsWritten } from '../write/pathForm';
import type { SeatedPathNode } from '../stroke/seatedHeads';
import { multiply } from '@weasel-js/geom';
import { IDENTITY_MATRIX, type Matrix, type SvgGroupNode, type SvgNode } from '../types';

/** What still moves a node written as a group whose elements state their own paint, and the node's description in warnings. */
export interface GroupReach { through: ReadonlySet<string>; as: string }

const WHOLE = ['opacity', 'visibility', 'display'];
const ALIGNED_TEXT: GroupReach = { through: new Set(WHOLE), as: 'text with an inner or outer stroke' };
/** Its fill is on the group (`namedStrokeGroupXml`). */
const STROKE_APART: GroupReach = {
  through: new Set([...WHOLE, 'fill', 'fill-opacity', 'fill-rule']), as: 'a path whose stroke is drawn by elements of its own',
};
const OUTLINED_TEXT: GroupReach = { through: new Set(WHOLE), as: 'text written as outlines' };
const IN_PARTS: GroupReach = { through: new Set(WHOLE), as: 'a path written as more than one element' };
/** The part it fills states no fill, so one on the group reaches it. */
const FILLED_FROM_ABOVE: GroupReach = { ...IN_PARTS, through: new Set([...WHOLE, 'fill', 'fill-opacity']) };

/** Every path element `nodes` are written as, those of a framed or a split path included. */
const pathsWritten = (nodes: readonly SvgNode[]): SeatedPathNode[] => nodes.flatMap((n) => {
  const drawn = n.kind === 'path' ? pathDrawn(n) : n;
  return drawn.kind === 'path' ? [drawn] : drawn.kind === 'group' ? pathsWritten(drawn.children) : [];
});

/** What reaches `group`, a text's outlines: its fill where every element that fills takes it from the group, and the
 *  fill's opacity where no element drawing a stroke as a shape would take that too. */
function outlinedReachOf(group: SvgGroupNode, parent: Matrix): GroupReach {
  const paths = pathsWritten(strokesAsWritten([group], undefined, parent));
  if (!group.fill || !paths.every((p) => p.inherits?.fill || p.fill.kind === 'none')) return OUTLINED_TEXT;
  const own = paths.some(drawsStrokeApart) ? ['fill'] : ['fill', 'fill-opacity'];
  return { ...OUTLINED_TEXT, through: new Set([...WHOLE, ...own]) };
}

function groupReachOf(node: SvgNode, texts: ReadonlySet<string>, parent: Matrix): GroupReach | undefined {
  if (node.kind === 'group') return texts.has(node.id!) ? outlinedReachOf(node, parent) : undefined;
  if (node.kind === 'text') return writesStrokeGroup(node) ? ALIGNED_TEXT : undefined;
  if (node.kind !== 'path') return undefined;
  const form = pathFormOf(node, parent);
  if (form === 'parts') return node.inherits?.fill ? FILLED_FROM_ABOVE : IN_PARTS;
  return form === 'stroke-group' ? STROKE_APART : undefined;
}

/** What reaches each text and path in `nodes` written as a group of elements, by id. `texts` are the ids text nodes
 *  had before `withTextMode` wrote some of them as outlines, which are groups in `nodes`. */
export function groupReachesIn(
  nodes: readonly SvgNode[], texts: ReadonlySet<string>, out = new Map<string, GroupReach>(), parent: Matrix = IDENTITY_MATRIX,
): Map<string, GroupReach> {
  for (const node of nodes) {
    const reach = node.id !== undefined ? groupReachOf(node, texts, parent) : undefined;
    if (reach) out.set(node.id!, reach);
    if (node.kind === 'group') groupReachesIn(node.children, texts, out, node.transform ? multiply(parent, node.transform) : parent);
  }
  return out;
}
