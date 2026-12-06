/** What the outermost `<svg>` says about the document and does to the content it holds. */

import type { ParseResult, SvgNode } from './types';
import { ownValue } from './cascade';
import { resolveLength } from './lengths';
import { parseViewBoxAttr } from './viewBox';

/** The root's own effects on its parsed `nodes`: `hidden` marks each one, and its opacity
 *  applies to them as one, as a nested `<svg>`'s does. */
export function wrapRoot(root: Element, nodes: SvgNode[], hidden: boolean): SvgNode[] {
  if (nodes.length === 0) return nodes;
  if (hidden) for (const n of nodes) n.hidden = true;
  const opacity = ownValue(root, 'opacity');
  return opacity == null ? nodes : [{ kind: 'group', children: nodes, opacity }];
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
    if (c.tagName.toLowerCase() === 'title') {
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
