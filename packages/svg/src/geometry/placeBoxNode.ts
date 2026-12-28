/** Carrying a whole text or image node through a matrix: its box, and the lengths and paints inside it. */
import { mapFillPaint } from '../paint/fillPaint';
import type { Matrix, SvgImageNode, SvgTextNode } from '../types';
import { scaleRuns, scaleStroke, scaleTextStyle } from './metricScale';
import { fillThroughMatrix } from './paintThroughMatrix';
import { placeNode } from './placeBox';
import { isIdentity } from './transform';
import { carryUserScale } from './userScale';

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
  if (node.fill) node.fill = mapFillPaint(node.fill, (p) => fillThroughMatrix(p, inBox));
  if (node.stroke?.paint) {
    node.stroke = carryUserScale(node.stroke, { ...node.stroke, paint: fillThroughMatrix(node.stroke.paint, inBox) });
  }
  if (node.runs) {
    node.runs = node.runs.map((r) => {
      if (!r.fill && !r.stroke?.paint) return r;
      const out = { ...r };
      if (r.fill) out.fill = mapFillPaint(r.fill, (p) => fillThroughMatrix(p, inBox));
      if (r.stroke?.paint) out.stroke = carryUserScale(r.stroke, { ...r.stroke, paint: fillThroughMatrix(r.stroke.paint, inBox) });
      return out;
    });
  }
  return true;
}
