/** Placing a text or an image where its element's transforms draw it. */
import { invert, multiply } from '@weasel-js/geom';
import { poseMovedBy, poseOfBox } from '../geometry/placeBox';
import { placeBoxNode } from '../geometry/placeBoxNode';
import { matrixPastSingular } from '../smil/smilShapes';
import type { Matrix, SvgImageNode, SvgTextNode } from '../types';

/**
 * Take `node`, read off `el` in its own coordinates, through `whole`, every transform it is drawn under. Where that has no
 * inverse SVG draws nothing: `node` is collapsed with its `unbaked` pose kept where an animation starts from there, and
 * otherwise `hidden`, with a warning.
 */
export function placeRead(node: SvgTextNode | SvgImageNode, el: Element, whole: Matrix, onWarn: (m: string) => void): void {
  if (placeBoxNode(node, whole)) return;
  const past = matrixPastSingular(el);
  const back = past && invert(past);
  if (back && placeBoxNode(node, past)) {
    node.unbaked = poseOfBox(node);
    Object.assign(node, poseMovedBy(node.unbaked, multiply(whole, back)));
    return;
  }
  onWarn(`<${node.kind}> sits under a singular transform, which draws nothing`);
  node.hidden = true;
}
