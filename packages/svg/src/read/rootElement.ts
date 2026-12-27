/** What the outermost `<svg>` says about the document and does to the content it holds. */

import type { Matrix, ParseResult, SvgNode } from '../types';
import { ownOf } from '../cascade/own';
import { resolveLength } from '../properties/lengths';
import { parseViewBoxAttr } from './viewBox';
import { clipFor, type ClipTable } from '../references/readClips';
import { EMPTY_STYLE } from '../cascade/cascade';
import { shownByDisplay } from './hiddenElement';
import { isAnimatedElement } from '../smil/smilShapes';
import { tagOf } from './svgTag';
import { idOf } from './elementId';

/** The root's own effects on its parsed `nodes`: `hidden` marks each one, and its opacity
 *  and its clip, in its user space `ctm`, apply to them as one, as a `<g>`'s do; one group
 *  stands for a root a clip animates. */
export function wrapRoot(
  root: Element, nodes: SvgNode[], hidden: boolean, ctm: Matrix, clips: ClipTable, onWarn: (m: string) => void,
): SvgNode[] {
  if (nodes.length === 0) return nodes;
  const opacity = ownOf(root, 'root', 'opacity');
  const clip = clipFor(root, 'root', ctm, clips, onWarn);
  const animated = isAnimatedElement(root);
  const drawn: SvgNode[] = opacity == null && !clip && !animated ? nodes : [{ kind: 'group', children: nodes, ...(clip ? { clip } : {}), ...(opacity != null ? { opacity } : {}), ...(animated ? { id: idOf(root) } : {}) }];
  const placed = shownByDisplay(root, EMPTY_STYLE, drawn);
  if (hidden && placed === drawn) for (const n of drawn) n.hidden = true;
  return placed;
}

/** The root's `viewBox`, size, and first child `<title>`. */
export function rootFactsOf(root: Element, onWarn: (m: string) => void): Pick<ParseResult, 'viewBox' | 'width' | 'height' | 'title'> {
  const out: Pick<ParseResult, 'viewBox' | 'width' | 'height' | 'title'> = {};
  const viewBox = parseViewBoxAttr(root.getAttribute('viewBox'));
  if (viewBox) out.viewBox = viewBox;
  const width = rootLength(root, 'width', onWarn);
  if (width != null) out.width = width;
  const height = rootLength(root, 'height', onWarn);
  if (height != null) out.height = height;
  // First direct-child <title> wins. Per SVG spec only one is meaningful.
  for (let i = 0; i < root.children.length; i++) {
    const c = root.children[i];
    if (tagOf(c) === 'title') {
      out.title = c.textContent ?? '';
      break;
    }
  }
  return out;
}

/** Root `width` / `height` in user units, read as every other length is. A
 *  percentage has no viewport to resolve against, so its number is taken. */
function rootLength(root: Element, name: string, onWarn: (m: string) => void): number | undefined {
  const n = resolveLength(root.getAttribute(name), root, name, name === 'width' ? 'x' : 'y', NaN, onWarn);
  return Number.isFinite(n) ? n : undefined;
}
