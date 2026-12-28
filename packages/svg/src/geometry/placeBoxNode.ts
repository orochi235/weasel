/** Carrying a whole text or image node through a matrix: its box, and the lengths and paints inside it. */
import type { Matrix, SvgImageNode, SvgTextNode } from '../types';
import { scaleRuns, scaleStroke, scaleTextStyle } from './metricScale';
import { fillThroughMatrix, holdsStill } from './paintThroughMatrix';
import { placeNode } from './placeBox';
import { mapTextPaints } from './textPaints';
import { isIdentity, multiply } from './transform';

/** Take `node` through `m`, or leave it as it is and answer `false` where `m` has no inverse, under which SVG draws nothing. */
export const placeBoxNode = (node: SvgTextNode | SvgImageNode, m: Matrix): boolean =>
  (node.kind === 'text' ? placeTextNode(node, m) : placeNode(node, m, true) !== null);

/** Take a text node built in its element's own coordinates through `m`,
 *  along with the lengths and user-space paints inside its box. `false`, with nothing changed, where `m` has no inverse. */
function placeTextNode(node: SvgTextNode, m: Matrix): boolean {
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;
  const scale = placeNode(node, m, false);
  if (scale === null) return false;
  // Where the box's own contents went: the rotation rides `node.rotation`.
  const inBox: Matrix = [
    scale, 0, 0, scale,
    node.x + node.width / 2 - scale * cx, node.y + node.height / 2 - scale * cy,
  ];
  if (isIdentity(inBox)) return true;
  if (Math.abs(scale - 1) > 1e-9) {
    node.style = scaleTextStyle(node.style, scale);
    if (node.runs) node.runs = scaleRuns(node.runs, scale);
    if (node.stroke) node.stroke = scaleStroke(node.stroke, scale);
  }
  Object.assign(node, mapTextPaints(node, (p) => (node.held && holdsStill(p) ? p : fillThroughMatrix(p, inBox))));
  if (node.held) node.held = multiply(inBox, node.held);
  return true;
}
